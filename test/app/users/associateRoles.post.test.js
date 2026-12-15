jest.mock("./../../../src/infrastructure/config", () =>
  require("./../../utils").configMockFactory(),
);
jest.mock("./../../../src/infrastructure/logger", () =>
  require("./../../utils").loggerMockFactory(),
);
jest.mock("login.dfe.policy-engine");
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
const res = getResponseMock();

describe("when selecting the roles for a service", () => {
  let req;
  let postAssociateRoles;

  beforeEach(() => {
    const { getServiceRaw } = require("login.dfe.api-client/services");
    const {
      getUserOrganisationsWithServicesRaw,
    } = require("login.dfe.api-client/users");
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
});
