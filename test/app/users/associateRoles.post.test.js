jest.mock("./../../../src/infrastructure/config", () =>
  require("./../../utils").configMockFactory(),
);
jest.mock("./../../../src/infrastructure/logger", () =>
  require("./../../utils").loggerMockFactory(),
);
jest.mock("./../../../src/infrastructure/policyEngine", () => ({
  getPolicyApplicationResultsForUser: jest.fn(),
  validate: jest.fn(),
}));
jest.mock("login.dfe.api-client/services", () => ({
  getServiceRaw: jest.fn(),
}));
jest.mock("login.dfe.api-client/users", () => ({
  getUserServiceRaw: jest.fn(),
  getUserOrganisationsWithServicesRaw: jest.fn(),
}));
jest.mock("login.dfe.api-client/invitations", () => ({
  getInvitationOrganisationsRaw: jest.fn(),
  getInvitationServiceRaw: jest.fn(),
}));

const { getRequestMock, getResponseMock } = require("./../../utils");
const { getServiceRaw } = require("login.dfe.api-client/services");
const {
  getUserOrganisationsWithServicesRaw,
} = require("login.dfe.api-client/users");
const policyEngine = require("./../../../src/infrastructure/policyEngine");
const sanitizeHtml = require("sanitize-html");
const res = getResponseMock();

describe("when selecting the roles for a service", () => {
  let req;
  let postAssociateRoles;

  beforeEach(() => {
    getServiceRaw
      .mockReset()
      .mockResolvedValue({ relyingParty: { client_id: "someService" } });
    getUserOrganisationsWithServicesRaw.mockReset().mockResolvedValue([
      {
        organisation: {
          id: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
          category: { id: "001" },
        },
      },
    ]);
    policyEngine.validate.mockReset().mockResolvedValue([]);
    policyEngine.getPolicyApplicationResultsForUser
      .mockReset()
      .mockResolvedValue([{ rolesAvailableToUser: [] }]);

    req = getRequestMock({
      params: {
        uid: "user1",
        orgId: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
        sid: "service1",
      },
      session: {
        user: {
          email: "test@test.com",
          firstName: "test",
          lastName: "name",
          services: [
            {
              serviceId: "service1",
              roles: [{ 0: "somerole" }],
            },
          ],
        },
      },
    });
    res.mockResetAll();

    postAssociateRoles =
      require("./../../../src/app/users/associateRoles").post;
  });

  it("then it should redirect to confirm add service page if no more services", async () => {
    await postAssociateRoles(req, res);

    expect(res.redirect.mock.calls).toHaveLength(1);
    expect(res.redirect.mock.calls[0][0]).toBe(
      `/users/${req.params.uid}/organisations/${req.params.orgId}/confirm`,
    );
  });

  it("then it should allow checkrecordteacher for a category 054 organisation", async () => {
    const { getServiceRaw } = require("login.dfe.api-client/services");
    const {
      getUserOrganisationsWithServicesRaw,
    } = require("login.dfe.api-client/users");
    getServiceRaw.mockResolvedValue({
      relyingParty: { client_id: "checkrecordteacher" },
    });
    getUserOrganisationsWithServicesRaw.mockResolvedValue([
      {
        organisation: {
          id: req.params.orgId,
          category: { id: "054" },
        },
      },
    ]);

    await postAssociateRoles(req, res);

    expect(res.redirect).toHaveBeenCalledWith(
      `/users/${req.params.uid}/organisations/${req.params.orgId}/confirm`,
    );
  });

  it("then it should redirect to the next service if one exists", async () => {
    req.session.user.services = [
      {
        serviceId: "service1",
        roles: [{ 0: "somedifferentrole" }],
      },
      {
        serviceId: "service2",
        roles: [{ 0: "somedifferentrole" }],
      },
    ];
    await postAssociateRoles(req, res);

    expect(res.redirect.mock.calls).toHaveLength(1);
    expect(res.redirect.mock.calls[0][0]).toBe("service2");
  });

  it("then it should redirect to user details if no user in session", async () => {
    req.session.user = null;
    await postAssociateRoles(req, res);

    expect(res.redirect.mock.calls).toHaveLength(1);
    expect(res.redirect.mock.calls[0][0]).toBe(
      `/users/${req.params.uid}/organisations`,
    );
  });

  it.each(['"><script>alert(1)</script>', "<img src=x onerror=alert(1)>"])(
    "then it should sanitize the service confirmation message on validation failure: %s",
    async (message) => {
      const serviceDetails = {
        relyingParty: {
          client_id: "someService",
          params: { serviceConfirmMessage: message },
        },
      };
      getServiceRaw.mockResolvedValue(serviceDetails);
      req.body.role = "selected-role";
      policyEngine.validate.mockResolvedValue([{ message: "Invalid role" }]);

      await postAssociateRoles(req, res);

      expect(res.render).toHaveBeenCalledWith(
        "users/views/associateRoles",
        expect.objectContaining({
          sanitizedServiceConfirmMessage: sanitizeHtml(message),
        }),
      );
      expect(
        res.render.mock.calls[0][1].sanitizedServiceConfirmMessage,
      ).not.toContain("alert(1)");
      expect(
        res.render.mock.calls[0][1].sanitizedServiceConfirmMessage,
      ).not.toContain("onerror=");
    },
  );
});
