const {
  getSingleServiceForUser,
  addOrChangeManageConsoleServiceTitle,
  checkIfRolesChanged,
  getInternalRoleStatus,
  postInternalManageRole,
} = require("./../../../src/app/users/getManageConsoleRoles");
const logger = require("./../../../src/infrastructure/logger");
const { getRequestMock, getResponseMock } = require("./../../utils");

jest.mock("./../../../src/infrastructure/config", () =>
  require("./../../utils").configMockFactory({
    support: {
      type: "api",
      service: {
        url: "http://support.test",
      },
    },
    access: {
      identifiers: {
        departmentForEducation: "departmentForEducation1",
        manageService: "manageService1",
      },
    },
  }),
);

jest.mock("./../../../src/infrastructure/utils", () => ({
  sendResult: jest.fn(),
}));

jest.mock("./../../../src/infrastructure/logger", () =>
  require("./../../utils").loggerMockFactory(),
);

jest.mock("./../../../src/app/users/utils", () => ({
  getUserDetailsById: jest.fn(),
}));
jest.mock("login.dfe.api-client/invitations");
jest.mock("login.dfe.policy-engine");
jest.mock("login.dfe.api-client/users");
jest.mock("login.dfe.api-client/services", () => ({
  getServiceRaw: jest.fn(),
  getServiceRolesRaw: jest.fn(),
}));
const {
  getServiceRaw,
  getServiceRolesRaw,
} = require("login.dfe.api-client/services");
const {
  getUserRaw,
  getUserServiceRaw,
  getUserOrganisationsRaw,
  addOrganisationToUser,
  addServiceToUser,
  updateUserServiceRoles,
} = require("login.dfe.api-client/users");

describe("when manage a users manage console roles", () => {
  describe("when displaying manage console role assignment options", () => {
    it("should assign roles as an empty array when getInvitationServiceRaw returns 'undefined'", async () => {
      const {
        getInvitationServiceRaw,
      } = require("login.dfe.api-client/invitations");
      getServiceRaw.mockResolvedValue({ name: "Test Service" });
      getInvitationServiceRaw.mockResolvedValue(undefined);
      const result = await getSingleServiceForUser(
        "inv-user-id",
        "org-id",
        "service-id",
        "correlation-id",
      );
      expect(result).toEqual({
        id: "service-id",
        roles: [],
        name: "Test Service",
      });
    });

    it("should assign roles as an empty array when getUserServiceRaw returns 'null'", async () => {
      const { getUserServiceRaw } = require("login.dfe.api-client/users");
      getServiceRaw.mockResolvedValue({ name: "Test Service" });
      getUserServiceRaw.mockResolvedValue(null);
      const result = await getSingleServiceForUser(
        "user-id",
        "org-id",
        "service-id",
        "correlation-id",
      );
      expect(result).toEqual({
        id: "service-id",
        roles: [],
        name: "Test Service",
      });
    });

    it("should return service details for a user", async () => {
      const { getUserServiceRaw } = require("login.dfe.api-client/users");

      getServiceRaw.mockResolvedValue({ name: "Test Service" });
      getUserServiceRaw.mockResolvedValue({
        serviceId: "service-id",
        roles: ["role1"],
      });

      const result = await getSingleServiceForUser(
        "user-id",
        "org-id",
        "service-id",
      );

      expect(result).toEqual({
        id: "service-id",
        roles: ["role1"],
        name: "Test Service",
      });
    });

    it("should return service details for an invitation user", async () => {
      const {
        getInvitationServiceRaw,
      } = require("login.dfe.api-client/invitations");

      getServiceRaw.mockResolvedValue({ name: "Test Service" });
      getInvitationServiceRaw.mockResolvedValue({
        serviceId: "service-id",
        roles: ["role1"],
      });

      const result = await getSingleServiceForUser(
        "inv-user-id",
        "org-id",
        "service-id",
      );

      expect(result).toEqual({
        id: "service-id",
        roles: ["role1"],
        name: "Test Service",
      });
    });
  });

  describe("when setting the title within the support console for the manage console roles opperation", () => {
    it("should return true if user has a manage console role", () => {
      const userManageRoles = { roles: [{ id: "role1" }, { id: "role2" }] };
      const manageConsoleRoleIds = ["role1", "role3"];

      const result = addOrChangeManageConsoleServiceTitle(
        userManageRoles,
        manageConsoleRoleIds,
      );

      expect(result).toBe(true);
    });

    it("should return false if user does not have a manage console role", () => {
      const userManageRoles = { roles: [{ id: "role1" }, { id: "role2" }] };
      const manageConsoleRoleIds = ["role3", "role4"];

      const result = addOrChangeManageConsoleServiceTitle(
        userManageRoles,
        manageConsoleRoleIds,
      );

      expect(result).toBe(false);
    });
  });

  describe("when checking if role assignment has been changed", () => {
    it("should return false if roles have not changed", () => {
      const rolesSelectedBeforeSession = ["role1", "role2"];
      const newRolesSelected = ["role1", "role2"];

      const result = checkIfRolesChanged(
        rolesSelectedBeforeSession,
        newRolesSelected,
      );

      expect(result).toBe(false);
    });

    it("should return true if roles have changed", () => {
      const rolesSelectedBeforeSession = ["role1", "role2"];
      const newRolesSelected = ["role1", "role3"];

      const result = checkIfRolesChanged(
        rolesSelectedBeforeSession,
        newRolesSelected,
      );

      expect(result).toBe(true);
    });
  });
});

describe("when working with the internal service configuration manager role", () => {
  const internalRole = {
    id: "internal-role-id",
    code: "internalServiceConfigurationManager",
    name: "Manage - Internal Service Configuration Manager",
  };
  const otherManageRole = {
    id: "other-role-id",
    code: "testService1_serviceconfig",
    name: "test service 1 - Service Configuration",
  };
  let actorManageService;
  let targetManageService;

  beforeEach(() => {
    jest.clearAllMocks();
    actorManageService = { roles: [internalRole] };
    targetManageService = { roles: [otherManageRole] };
    getServiceRolesRaw.mockResolvedValue([otherManageRole, internalRole]);
    getUserServiceRaw.mockImplementation(async ({ userId }) =>
      userId === "actor-1" ? actorManageService : targetManageService,
    );
    getUserOrganisationsRaw.mockResolvedValue([
      { organisation: { id: "DEPARTMENTFOREDUCATION1" } },
    ]);
  });

  describe("getInternalRoleStatus", () => {
    it("lets a holder change another user's role and reports that the user does not hold it", async () => {
      const status = await getInternalRoleStatus("actor-1", "target-1");

      expect(status).toEqual({
        role: internalRole,
        isHeldByUser: false,
        canChange: true,
        targetManageService,
      });
      expect(getServiceRolesRaw).toHaveBeenCalledWith({
        serviceId: "manageService1",
      });
      expect(getUserServiceRaw).toHaveBeenCalledWith({
        userId: "target-1",
        serviceId: "manageService1",
        organisationId: "departmentForEducation1",
      });
    });

    it("reports the role as held when the user has it", async () => {
      targetManageService = { roles: [otherManageRole, internalRole] };

      const status = await getInternalRoleStatus("actor-1", "target-1");

      expect(status.isHeldByUser).toBe(true);
    });

    it("does not let a support user without the role change it", async () => {
      actorManageService = { roles: [otherManageRole] };

      const status = await getInternalRoleStatus("actor-1", "target-1");

      expect(status.canChange).toBe(false);
    });

    it("does not let a support user without Manage access change it", async () => {
      actorManageService = null;

      const status = await getInternalRoleStatus("actor-1", "target-1");

      expect(status.canChange).toBe(false);
    });

    it("lets a holder change their own role", async () => {
      const status = await getInternalRoleStatus("actor-1", "actor-1");

      expect(status).toMatchObject({ isHeldByUser: true, canChange: true });
    });

    it("returns no role when the Manage service does not have it", async () => {
      getServiceRolesRaw.mockResolvedValue([otherManageRole]);

      const status = await getInternalRoleStatus("actor-1", "target-1");

      expect(status).toEqual({
        role: undefined,
        isHeldByUser: false,
        canChange: false,
        targetManageService: null,
      });
      expect(getUserServiceRaw).not.toHaveBeenCalled();
    });

    it("returns no role for an invitation without calling the APIs", async () => {
      const status = await getInternalRoleStatus("actor-1", "inv-abc");

      expect(status.role).toBeUndefined();
      expect(status.canChange).toBe(false);
      expect(getServiceRolesRaw).not.toHaveBeenCalled();
      expect(getUserServiceRaw).not.toHaveBeenCalled();
    });
  });

  describe("postInternalManageRole", () => {
    let req;
    let res;

    const expectNoWrites = () => {
      expect(updateUserServiceRoles).not.toHaveBeenCalled();
      expect(addServiceToUser).not.toHaveBeenCalled();
      expect(addOrganisationToUser).not.toHaveBeenCalled();
      expect(logger.audit).not.toHaveBeenCalled();
    };

    beforeEach(() => {
      req = getRequestMock({
        user: { sub: "actor-1", email: "actor@unit.test" },
        params: { uid: "target-1" },
        body: { action: "grant" },
      });
      res = getResponseMock();
      getUserRaw.mockResolvedValue({
        sub: "target-1",
        email: "target@unit.test",
      });
    });

    it("returns 401 and changes nothing when the support user does not hold the role", async () => {
      actorManageService = { roles: [otherManageRole] };

      await postInternalManageRole(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.render).toHaveBeenCalledWith("errors/views/notAuthorised");
      expectNoWrites();
    });

    it("returns 401 and changes nothing for an invitation", async () => {
      req.params.uid = "inv-abc";

      await postInternalManageRole(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expectNoWrites();
    });

    it("adds the role to a user who already has Manage, keeping their other Manage roles", async () => {
      await postInternalManageRole(req, res);

      expect(updateUserServiceRoles).toHaveBeenCalledWith({
        userId: "target-1",
        serviceId: "manageService1",
        organisationId: "departmentForEducation1",
        serviceRoleIds: ["other-role-id", "internal-role-id"],
      });
      expect(addOrganisationToUser).not.toHaveBeenCalled();
      expect(addServiceToUser).not.toHaveBeenCalled();
      expect(logger.audit).toHaveBeenCalledWith(
        "actor@unit.test granted the Manage - Internal Service Configuration Manager role to target@unit.test",
        {
          type: "support",
          subType: "user-service-updated",
          userId: "actor-1",
          userEmail: "actor@unit.test",
          organisationId: "departmentForEducation1",
          serviceId: "manageService1",
          editedUser: "target-1",
          editedFields: [
            {
              name: "internalServiceConfigurationManager",
              oldValue: false,
              newValue: true,
            },
          ],
        },
      );
      expect(res.flash).toHaveBeenCalledWith("info", [
        "Roles updated",
        "Manage - Internal Service Configuration Manager has been granted",
      ]);
      expect(res.redirect).toHaveBeenCalledWith(
        "/users/target-1/manage-console-services",
      );
    });

    it("removes only this role, keeping the user's other Manage roles", async () => {
      targetManageService = { roles: [otherManageRole, internalRole] };
      req.body.action = "remove";

      await postInternalManageRole(req, res);

      expect(updateUserServiceRoles).toHaveBeenCalledWith({
        userId: "target-1",
        serviceId: "manageService1",
        organisationId: "departmentForEducation1",
        serviceRoleIds: ["other-role-id"],
      });
      expect(logger.audit).toHaveBeenCalledWith(
        "actor@unit.test removed the Manage - Internal Service Configuration Manager role from target@unit.test",
        expect.objectContaining({
          subType: "user-service-updated",
          editedFields: [
            {
              name: "internalServiceConfigurationManager",
              oldValue: true,
              newValue: false,
            },
          ],
        }),
      );
      expect(res.flash).toHaveBeenCalledWith("info", [
        "Roles updated",
        "Manage - Internal Service Configuration Manager has been removed",
      ]);
    });

    it("lets a holder remove the role from themselves", async () => {
      req.params.uid = "actor-1";
      req.body.action = "remove";

      await postInternalManageRole(req, res);

      expect(updateUserServiceRoles).toHaveBeenCalledWith({
        userId: "actor-1",
        serviceId: "manageService1",
        organisationId: "departmentForEducation1",
        serviceRoleIds: [],
      });
    });

    it("adds Manage with only this role, without re-linking DfE, for a user already in DfE", async () => {
      targetManageService = null;

      await postInternalManageRole(req, res);

      expect(getUserOrganisationsRaw).toHaveBeenCalledWith({
        userId: "target-1",
      });
      expect(addOrganisationToUser).not.toHaveBeenCalled();
      expect(addServiceToUser).toHaveBeenCalledWith({
        userId: "target-1",
        serviceId: "manageService1",
        organisationId: "departmentForEducation1",
        serviceRoleIds: ["internal-role-id"],
      });
      expect(updateUserServiceRoles).not.toHaveBeenCalled();
    });

    it("links a user who is not in DfE to DfE as an end user before adding Manage", async () => {
      targetManageService = null;
      getUserOrganisationsRaw.mockResolvedValue([
        { organisation: { id: "another-org" } },
      ]);

      await postInternalManageRole(req, res);

      expect(addOrganisationToUser).toHaveBeenCalledWith({
        organisationId: "departmentForEducation1",
        userId: "target-1",
        roleId: 0,
      });
      expect(addServiceToUser).toHaveBeenCalledWith({
        userId: "target-1",
        serviceId: "manageService1",
        organisationId: "departmentForEducation1",
        serviceRoleIds: ["internal-role-id"],
      });
      expect(addOrganisationToUser.mock.invocationCallOrder[0]).toBeLessThan(
        addServiceToUser.mock.invocationCallOrder[0],
      );
    });

    it("redirects without changes when granting a role the user already holds", async () => {
      targetManageService = { roles: [internalRole] };

      await postInternalManageRole(req, res);

      expectNoWrites();
      expect(res.redirect).toHaveBeenCalledWith(
        "/users/target-1/manage-console-services",
      );
    });

    it("redirects without changes when removing a role the user does not hold", async () => {
      req.body.action = "remove";

      await postInternalManageRole(req, res);

      expectNoWrites();
      expect(res.redirect).toHaveBeenCalledWith(
        "/users/target-1/manage-console-services",
      );
    });

    it("redirects without changes for an unknown action", async () => {
      req.body.action = "delete-everything";

      await postInternalManageRole(req, res);

      expectNoWrites();
      expect(res.redirect).toHaveBeenCalledWith(
        "/users/target-1/manage-console-services",
      );
    });
  });
});
