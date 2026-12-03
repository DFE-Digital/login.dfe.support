jest.mock("./../../../src/infrastructure/config", () =>
  require("./../../utils").configMockFactory(),
);
jest.mock("./../../../src/infrastructure/logger", () =>
  require("./../../utils").loggerMockFactory(),
);
jest.mock("login.dfe.api-client/invitations");
jest.mock("login.dfe.api-client/users");
jest.mock("login.dfe.policy-engine");
jest.mock("../../../src/app/services/utils", () => {
  return {
    getAllServices: jest.fn(),
  };
});
jest.mock("./../../../src/app/users/utils");

const { getRequestMock, getResponseMock } = require("./../../utils");
const PolicyEngine = require("login.dfe.policy-engine");
const {
  getUserOrganisationsWithServicesRaw,
} = require("login.dfe.api-client/users");
const {
  getInvitationOrganisationsRaw,
} = require("login.dfe.api-client/invitations");
const { getAllServices } = require("../../../src/app/services/utils");
const {
  getAllServicesForUserInOrg,
} = require("./../../../src/app/users/utils");

const policyEngine = {
  getPolicyApplicationResultsForUser: jest.fn(),
  validate: jest.fn(),
};
const res = getResponseMock();

describe("when displaying the associate service view", () => {
  let req;
  let getAssociateServices;

  beforeEach(() => {
    req = getRequestMock({
      params: {
        uid: "user1",
        orgId: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
      },
      session: {
        user: {
          email: "test@test.com",
          firstName: "test",
          lastName: "name",
        },
      },
    });
    res.mockResetAll();

    policyEngine.getPolicyApplicationResultsForUser
      .mockReset()
      .mockReturnValue([
        {
          id: "service1",
          policiesAppliedForUser: [],
          rolesAvailableToUser: [],
          serviceAvailableToUser: true,
        },
      ]);
    PolicyEngine.mockReset().mockImplementation(() => policyEngine);

    getAllServices.mockReset();
    getAllServices.mockReturnValue({
      services: [
        {
          id: "service1",
          dateActivated: "10/10/2018",
          name: "service name",
          status: "active",
          isExternalService: true,
          isHiddenForSupport: false,
        },
      ],
    });
    getAllServicesForUserInOrg.mockReset();
    getAllServicesForUserInOrg.mockReturnValue([
      {
        id: "service2",
        dateActivated: "10/10/2018",
        name: "service name",
        status: "active",
        isExternalService: true,
      },
    ]);

    getUserOrganisationsWithServicesRaw.mockReset();
    getUserOrganisationsWithServicesRaw.mockReturnValue([
      {
        organisation: {
          id: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
          name: "Great Big School",
        },
      },
      {
        organisation: {
          id: "fe68a9f4-a995-4d74-aa4b-e39e0e88c15d",
          name: "Little Tiny School",
        },
      },
    ]);
    getInvitationOrganisationsRaw.mockReset();
    getInvitationOrganisationsRaw.mockReturnValue([
      {
        organisation: {
          id: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
          name: "Great Big School",
        },
      },
      {
        organisation: {
          id: "fe68a9f4-a995-4d74-aa4b-e39e0e88c15d",
          name: "Little Tiny School",
        },
      },
    ]);
    getAssociateServices =
      require("./../../../src/app/users/associateServices").get;
  });

  it("then it should return the associate services view", async () => {
    await getAssociateServices(req, res);

    expect(res.render.mock.calls.length).toBe(1);
    expect(res.render.mock.calls[0][0]).toBe("users/views/associateServices");
  });

  it("then it should include csrf token", async () => {
    await getAssociateServices(req, res);

    expect(res.render.mock.calls[0][1]).toMatchObject({
      csrfToken: "token",
    });
  });

  it("then it should include the organisation details for a user if request for user", async () => {
    await getAssociateServices(req, res);
    expect(getUserOrganisationsWithServicesRaw.mock.calls).toHaveLength(1);
    expect(getUserOrganisationsWithServicesRaw).toHaveBeenCalledWith({
      userId: "user1",
    });
    expect(res.render.mock.calls[0][1]).toMatchObject({
      organisationDetails: {
        organisation: {
          id: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
          name: "Great Big School",
        },
      },
    });
  });

  it("then it should include the organisation details for a invite if request for invite", async () => {
    req.params.uid = "inv-invitation1";
    await getAssociateServices(req, res);
    expect(getInvitationOrganisationsRaw.mock.calls).toHaveLength(1);
    expect(getInvitationOrganisationsRaw).toHaveBeenCalledWith({
      invitationId: "invitation1",
    });
    expect(res.render.mock.calls[0][1]).toMatchObject({
      organisationDetails: {
        organisation: {
          id: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
          name: "Great Big School",
        },
      },
    });
  });

  it("then it should include the services", async () => {
    await getAssociateServices(req, res);

    expect(res.render.mock.calls[0][1]).toMatchObject({
      services: [
        {
          id: "service1",
          dateActivated: "10/10/2018",
          name: "service name",
          status: "active",
        },
      ],
    });
  });

  it("then it should exclude services that are not available based on policies", async () => {
    getAllServices.mockReturnValue({
      services: [
        {
          id: "service1",
          name: "service one",
          isExternalService: true,
          isHiddenForSupport: false,
        },
        {
          id: "service2",
          name: "service two",
          isExternalService: true,
          isHiddenForSupport: false,
        },
      ],
    });
    getAllServicesForUserInOrg.mockReturnValue([]);
    policyEngine.getPolicyApplicationResultsForUser.mockImplementation(
      (userId, organisationId, serviceIds) =>
        serviceIds.map((id) => ({
          id,
          policiesAppliedForUser: [],
          rolesAvailableToUser: [],
          serviceAvailableToUser: id === "service2",
        })),
    );

    await getAssociateServices(req, res);

    expect(
      policyEngine.getPolicyApplicationResultsForUser,
    ).toHaveBeenCalledTimes(1);
    expect(
      policyEngine.getPolicyApplicationResultsForUser,
    ).toHaveBeenCalledWith(
      "user1",
      "88a1ed39-5a98-43da-b66e-78e564ea72b0",
      ["service1", "service2"],
      req.id,
    );
    expect(res.render.mock.calls[0][1]).toMatchObject({
      services: [
        {
          id: "service2",
          name: "service two",
          isExternalService: true,
          isHiddenForSupport: false,
        },
      ],
    });
  });

  it("then it should include checkrecordteacher when no roles are available", async () => {
    getUserOrganisationsWithServicesRaw.mockReturnValueOnce([
      {
        organisation: {
          id: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
          category: { id: "054" },
        },
      },
    ]);
    getAllServices.mockReturnValue({
      services: [
        {
          id: "checkrecordteacher",
          isExternalService: true,
          relyingParty: { client_id: "checkrecordteacher" },
        },
      ],
    });
    getAllServicesForUserInOrg.mockReturnValue([]);
    policyEngine.getPolicyApplicationResultsForUser.mockReturnValue([
      {
        id: "checkrecordteacher",
        serviceAvailableToUser: true,
        rolesAvailableToUser: [],
      },
    ]);

    await getAssociateServices(req, res);

    expect(res.render.mock.calls[0][1].services).toHaveLength(1);
    expect(res.render.mock.calls[0][1].services[0].id).toBe(
      "checkrecordteacher",
    );
  });

  it("then it should include checkrecordteacher when roles are available", async () => {
    getUserOrganisationsWithServicesRaw.mockReturnValueOnce([
      {
        organisation: {
          id: "88a1ed39-5a98-43da-b66e-78e564ea72b0",
          category: { id: "054" },
        },
      },
    ]);
    getAllServices.mockReturnValue({
      services: [
        {
          id: "checkrecordteacher",
          isExternalService: true,
          relyingParty: { client_id: "checkrecordteacher" },
        },
      ],
    });
    getAllServicesForUserInOrg.mockReturnValue([]);
    policyEngine.getPolicyApplicationResultsForUser.mockReturnValue([
      {
        id: "checkrecordteacher",
        serviceAvailableToUser: true,
        rolesAvailableToUser: [{ id: "role1", name: "Role 1" }],
      },
    ]);

    await getAssociateServices(req, res);

    expect(res.render.mock.calls[0][1].services).toHaveLength(1);
    expect(res.render.mock.calls[0][1].services[0].id).toBe(
      "checkrecordteacher",
    );
  });

  it("then it should exclude services with isHiddenForSupport: true", async () => {
    getAllServices.mockReturnValue({
      services: [
        {
          id: "service1",
          name: "service one",
          isExternalService: true,
          isHiddenForSupport: false,
        },
        {
          id: "hidden-service",
          name: "hidden service",
          isExternalService: true,
          isHiddenForSupport: true,
        },
      ],
    });
    getAllServicesForUserInOrg.mockReturnValue([]);
    policyEngine.getPolicyApplicationResultsForUser.mockImplementation(
      (userId, organisationId, serviceIds) =>
        serviceIds.map((id) => ({
          id,
          policiesAppliedForUser: [],
          rolesAvailableToUser: [],
          serviceAvailableToUser: true,
        })),
    );

    await getAssociateServices(req, res);

    const renderedServices = res.render.mock.calls[0][1].services;
    expect(renderedServices.map((s) => s.id)).not.toContain("hidden-service");
    expect(renderedServices.map((s) => s.id)).toContain("service1");
  });
});
