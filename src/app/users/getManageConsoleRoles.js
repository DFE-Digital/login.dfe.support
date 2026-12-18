const config = require("../../infrastructure/config");
const logger = require("../../infrastructure/logger");
const { sendResult } = require("../../infrastructure/utils");
const { getUserDetailsById } = require("./utils");
const {
  getUserRaw,
  getUserServiceRaw,
  getUserOrganisationsRaw,
  addOrganisationToUser,
  addServiceToUser,
  updateUserServiceRoles,
} = require("login.dfe.api-client/users");
const { getInvitationServiceRaw } = require("login.dfe.api-client/invitations");
const {
  getServiceRolesRaw,
  getServiceRaw,
} = require("login.dfe.api-client/services");

const manageServiceId = config.access.identifiers.manageService;
const dfeId = config.access.identifiers.departmentForEducation;

const getSingleServiceForUser = async (userId, organisationId, serviceId) => {
  const userService = userId.startsWith("inv-")
    ? await getInvitationServiceRaw({
        invitationId: userId.substr(4),
        serviceId,
        organisationId,
      })
    : await getUserServiceRaw({ userId, serviceId, organisationId });
  const application = await getServiceRaw({ by: { serviceId } });

  return {
    id: serviceId,
    roles: userService?.roles ?? [],
    name: application.name,
  };
};

const addOrChangeManageConsoleServiceTitle = (
  userManageRoles,
  manageConsoleRoleIds,
) => {
  return userManageRoles.roles
    .map((role) => role.id)
    .some((roleId) => manageConsoleRoleIds.includes(roleId));
};

const checkIfRolesChanged = (rolesSelectedBeforeSession, newRolesSelected) => {
  return !(
    JSON.stringify(rolesSelectedBeforeSession.sort()) ===
    JSON.stringify(newRolesSelected.sort())
  );
};

const getManageConsoleRoles = async (req, res) => {
  const serviceSelectedByUser = await getServiceRaw({
    by: { serviceId: req.params.sid },
  });
  const user = await getUserDetailsById(req.params.uid, req);
  const userManageRoles = await getSingleServiceForUser(
    req.params.uid,
    dfeId,
    manageServiceId,
  );
  const manageConsoleRolesForAllServices = await getServiceRolesRaw({
    serviceId: manageServiceId,
  });
  const manageConsoleRolesForSelectedService =
    manageConsoleRolesForAllServices.filter(
      (service) => service.code.split("_")[0] === req.params.sid,
    );
  const manageConsoleRoleIds = manageConsoleRolesForSelectedService.map(
    (service) => service.id,
  );
  const addOrChangeService = addOrChangeManageConsoleServiceTitle(
    userManageRoles,
    manageConsoleRoleIds,
  );

  sendResult(req, res, "users/views/selectManageConsoleRoles", {
    csrfToken: req.csrfToken(),
    layout: "sharedViews/layout.ejs",
    addOrChangeService,
    user,
    serviceSelectedByUser,
    manageConsoleRolesForSelectedService,
    userManageRoles,
    backLink: true,
    currentPage: "users",
    cancelLink: `/users/${user.id}/organisations`,
  });
};

// Lets the holder change any service's name, description, roles, policies and
// policy conditions in Manage, so only existing holders may grant or remove it.
const INTERNAL_ROLE_CODE = "internalServiceConfigurationManager";

const noInternalRole = {
  role: undefined,
  isHeldByUser: false,
  canChange: false,
  targetManageService: null,
};

const hasRole = (userService, role) =>
  Boolean(userService?.roles?.some((userRole) => userRole.id === role.id));

const getInternalRoleStatus = async (actorUserId, targetUserId) => {
  if (targetUserId.startsWith("inv-")) {
    return noInternalRole;
  }

  const manageRoles =
    (await getServiceRolesRaw({ serviceId: manageServiceId })) ?? [];
  const role = manageRoles.find((r) => r.code === INTERNAL_ROLE_CODE);
  if (!role) {
    return noInternalRole;
  }

  const [actorManageService, targetManageService] = await Promise.all(
    [actorUserId, targetUserId].map((userId) =>
      getUserServiceRaw({
        userId,
        serviceId: manageServiceId,
        organisationId: dfeId,
      }),
    ),
  );

  return {
    role,
    isHeldByUser: hasRole(targetManageService, role),
    canChange: hasRole(actorManageService, role),
    targetManageService,
  };
};

const isLinkedToDfe = async (userId) => {
  const userOrganisations = (await getUserOrganisationsRaw({ userId })) ?? [];
  return userOrganisations.some(
    (userOrganisation) =>
      userOrganisation.organisation.id.toLowerCase() === dfeId.toLowerCase(),
  );
};

const postInternalManageRole = async (req, res) => {
  const { uid } = req.params;
  const { role, isHeldByUser, canChange, targetManageService } =
    await getInternalRoleStatus(req.user.sub, uid);

  if (!canChange) {
    return res.status(401).render("errors/views/notAuthorised");
  }

  const manageConsoleRolesUrl = `/users/${uid}/manage-console-services`;
  const isGrant = req.body.action === "grant" && !isHeldByUser;
  const isRemove = req.body.action === "remove" && isHeldByUser;
  if (!isGrant && !isRemove) {
    return res.redirect(manageConsoleRolesUrl);
  }

  if (targetManageService) {
    const currentRoleIds = targetManageService.roles.map((r) => r.id);
    await updateUserServiceRoles({
      userId: uid,
      serviceId: manageServiceId,
      organisationId: dfeId,
      serviceRoleIds: isGrant
        ? [...currentRoleIds, role.id]
        : currentRoleIds.filter((id) => id !== role.id),
    });
  } else {
    // addOrganisationToUser upserts the DfE link with the given role, so calling
    // it for an existing DfE approver would demote them to end user.
    if (!(await isLinkedToDfe(uid))) {
      await addOrganisationToUser({
        organisationId: dfeId,
        userId: uid,
        roleId: 0,
      });
    }
    await addServiceToUser({
      userId: uid,
      serviceId: manageServiceId,
      organisationId: dfeId,
      serviceRoleIds: [role.id],
    });
  }

  const outcome = isGrant ? "granted" : "removed";
  const targetEmail = (await getUserRaw({ by: { id: uid } }))?.email ?? uid;
  const auditMessage = isGrant
    ? `${req.user.email} granted the ${role.name} role to ${targetEmail}`
    : `${req.user.email} removed the ${role.name} role from ${targetEmail}`;
  // "user-service-updated" is already shown with its message on the audit page.
  logger.audit(auditMessage, {
    type: "support",
    subType: "user-service-updated",
    userId: req.user.sub,
    userEmail: req.user.email,
    organisationId: dfeId,
    serviceId: manageServiceId,
    editedUser: uid,
    editedFields: [
      { name: role.code, oldValue: isHeldByUser, newValue: isGrant },
    ],
  });

  res.flash("info", ["Roles updated", `${role.name} has been ${outcome}`]);
  return res.redirect(manageConsoleRolesUrl);
};

module.exports = {
  getManageConsoleRoles,
  getSingleServiceForUser,
  addOrChangeManageConsoleServiceTitle,
  checkIfRolesChanged,
  getInternalRoleStatus,
  postInternalManageRole,
};
