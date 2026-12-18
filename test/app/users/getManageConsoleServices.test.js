jest.mock("./../../../src/infrastructure/config", () =>
  require("../../utils").configMockFactory(),
);
jest.mock("./../../../src/infrastructure/utils", () => ({
  sendResult: jest.fn(),
}));
jest.mock("../../../src/app/services/utils", () => ({
  getAllServices: jest.fn(),
}));
jest.mock("./../../../src/app/users/utils", () => ({
  getUserDetailsById: jest.fn(),
}));
jest.mock("login.dfe.api-client/services", () => ({
  getPaginatedServicesRaw: jest.fn(),
}));
jest.mock("./../../../src/app/users/getManageConsoleRoles", () => ({
  getInternalRoleStatus: jest.fn(),
}));
const getManageConsoleServices = require("./../../../src/app/users/getManageConsoleServices");
const { sendResult } = require("./../../../src/infrastructure/utils");
const { getAllServices } = require("../../../src/app/services/utils");
const { getPaginatedServicesRaw } = require("login.dfe.api-client/services");
const { getUserDetailsById } = require("./../../../src/app/users/utils");
const {
  getInternalRoleStatus,
} = require("./../../../src/app/users/getManageConsoleRoles");

describe("When retrieving manage console services for a user", () => {
  let req;
  let res;

  beforeEach(() => {
    req = {
      method: "GET",
      query: "GET",
      id: "correlationId",
      csrfToken: () => "token",
      accepts: () => ["text/html"],
      user: {
        sub: "user1",
        email: "super.user@unit.test",
      },
      params: {
        uid: "user1",
      },
      session: {},
    };

    res = {
      render: jest.fn(),
    };

    getUserDetailsById.mockReset();
    getUserDetailsById.mockReturnValue({
      id: "user1",
    });

    const allServices = {
      services: [
        {
          id: "service1Id",
          name: "Service 1",
          description: "Service for testing purposes",
          isExternalService: true,
          isIdOnlyService: false,
          isHiddenService: false,
          relyingParty: {},
        },
        {
          id: "service2Id",
          name: "Service 2",
          description: "Service for testing purposes",
          isExternalService: true,
          isIdOnlyService: false,
          isHiddenService: false,
          relyingParty: {},
        },
        {
          id: "service3Id",
          name: "Service 3",
          description: "Service for testing purposes",
          isExternalService: true,
          isIdOnlyService: false,
          isHiddenService: false,
          relyingParty: {},
        },
      ],
    };

    getAllServices.mockReset();
    getAllServices.mockReturnValue(allServices);

    const pageOfServices = {
      services: [
        {
          id: "service1Id",
          name: "Service 1",
          description: "Service for testing purposes",
          isExternalService: true,
          isIdOnlyService: false,
          isHiddenService: false,
          relyingParty: {},
        },
        {
          id: "service2Id",
          name: "Service 2",
          description: "Service for testing purposes",
          isExternalService: true,
          isIdOnlyService: false,
          isHiddenService: false,
          relyingParty: {},
        },
        {
          id: "service3Id",
          name: "Service 3",
          description: "Service for testing purposes",
          isExternalService: true,
          isIdOnlyService: false,
          isHiddenService: false,
          relyingParty: {},
        },
      ],
    };

    getPaginatedServicesRaw.mockReset();
    getPaginatedServicesRaw.mockReturnValue(pageOfServices);

    getInternalRoleStatus.mockReset();
    getInternalRoleStatus.mockResolvedValue({
      role: { id: "internal-role-id", name: "Internal role" },
      isHeldByUser: true,
      canChange: false,
      targetManageService: null,
    });
  });

  it("should call getUserDetails", async () => {
    await getManageConsoleServices(req, res);

    expect(getUserDetailsById).toHaveBeenCalled();
    expect(getUserDetailsById.mock.calls[0]).toHaveLength(2);
    expect(sendResult.mock.calls[0][3].user).toMatchObject({
      id: "user1",
    });
  });

  it("should call getPaginatedServicesRaw", async () => {
    await getManageConsoleServices(req, res);

    expect(getPaginatedServicesRaw).toHaveBeenCalled();
    expect(getPaginatedServicesRaw).toHaveReturnedWith({
      services: [
        {
          description: "Service for testing purposes",
          id: "service1Id",
          isExternalService: true,
          isHiddenService: false,
          isIdOnlyService: false,
          name: "Service 1",
          relyingParty: {},
        },
        {
          description: "Service for testing purposes",
          id: "service2Id",
          isExternalService: true,
          isHiddenService: false,
          isIdOnlyService: false,
          name: "Service 2",
          relyingParty: {},
        },
        {
          description: "Service for testing purposes",
          id: "service3Id",
          isExternalService: true,
          isHiddenService: false,
          isIdOnlyService: false,
          name: "Service 3",
          relyingParty: {},
        },
      ],
    });

    const getPaginatedServicesRawResult = getPaginatedServicesRaw();
    expect(getPaginatedServicesRawResult.services[0].id).toBe("service1Id");
  });

  it("should set pageOfServices to {services: []} if a undefined is returned from getPaginatedServicesRaw call", async () => {
    getPaginatedServicesRaw.mockReturnValue(undefined);

    await getManageConsoleServices(req, res);

    expect(sendResult.mock.calls[0][3].pageOfServices).toMatchObject({
      services: [],
    });
  });

  it("should call sendResult", async () => {
    await getManageConsoleServices(req, res);

    expect(sendResult).toHaveBeenCalled();
    expect(sendResult.mock.calls[0][3].user).toMatchObject({
      id: "user1",
    });
    expect(
      sendResult.mock.calls[0][3].pageOfServices.services[0],
    ).toMatchObject({
      id: "service1Id",
      name: "Service 1",
      description: "Service for testing purposes",
      isExternalService: true,
      isIdOnlyService: false,
      isHiddenService: false,
      relyingParty: {},
    });
  });

  it("should pass the internal role status for the support user and the viewed user to the view", async () => {
    req.user.sub = "support-user-1";

    await getManageConsoleServices(req, res);

    expect(getInternalRoleStatus).toHaveBeenCalledWith(
      "support-user-1",
      "user1",
    );
    expect(sendResult.mock.calls[0][3].internalRole).toEqual({
      role: { id: "internal-role-id", name: "Internal role" },
      isHeldByUser: true,
      canChange: false,
      targetManageService: null,
    });
  });
});
