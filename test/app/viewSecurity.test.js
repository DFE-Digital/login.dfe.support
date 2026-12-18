const path = require("path");
const ejs = require("ejs");
const sanitizeHtml = require("sanitize-html");

const serviceUrlsView = path.resolve(
  __dirname,
  "../../src/app/services/views/serviceUrlsAndResponseType.ejs",
);
const associateRolesView = path.resolve(
  __dirname,
  "../../src/app/users/views/associateRoles.ejs",
);

const renderView = (filename, locals) =>
  ejs.renderFile(filename, { ...locals, locals });

const getServiceUrlsLocals = (redirectUris = []) => ({
  csrfToken: "csrf-token",
  urls: { help: "/help" },
  validationMessages: {},
  homeUrl: "",
  postPasswordResetUrl: "",
  clientId: "client-id",
  service: { redirectUris, postLogoutRedirectUris: [] },
  responseTypesCode: false,
  responseTypesIdToken: false,
  refreshToken: false,
  clientSecret: "client-secret",
  tokenEndpointAuthenticationMethod: undefined,
  apiSecret: "api-secret",
  cancelLink: "/users",
});

const getAssociateRolesLocals = (sanitizedServiceConfirmMessage) => ({
  csrfToken: "csrf-token",
  serviceDetails: {
    id: "service-id",
    name: "Service name",
    relyingParty: { params: {} },
  },
  sanitizedServiceConfirmMessage,
  user: { isAddService: true },
  currentService: 1,
  totalNumberOfServices: 1,
  validationMessages: {},
  selectedRoles: { roles: [] },
  serviceRoles: [],
  name: "User name",
  organisationDetails: { organisation: { name: "Organisation name" } },
  cancelLink: "/cancel",
});

describe("service URL template", () => {
  it.each(['"><script>alert(1)</script>', "<img src=x onerror=alert(1)>"])(
    "escapes markup in URL attributes: %s",
    async (payload) => {
      const html = await renderView(
        serviceUrlsView,
        getServiceUrlsLocals([payload]),
      );

      expect(html).toContain(`value="${ejs.escapeXML(payload)}"`);
      expect(html).not.toContain(payload);
    },
  );

  it("renders URL special characters as a single escaped attribute value", async () => {
    const url = 'https://example.test/path?query="quoted"&markup=<value>';
    const html = await renderView(serviceUrlsView, getServiceUrlsLocals([url]));

    expect(html).toContain(`value="${ejs.escapeXML(url)}"`);
  });
});

describe("associate roles template", () => {
  it("preserves allowed HTML in the sanitized service confirmation message", async () => {
    const message =
      '<p>Read <strong>carefully</strong> and <a href="https://example.test">continue</a>.</p>';
    const sanitizedMessage = sanitizeHtml(message);
    const html = await renderView(
      associateRolesView,
      getAssociateRolesLocals(sanitizedMessage),
    );

    expect(html).toContain(sanitizedMessage);
    expect(html).toContain("<strong>carefully</strong>");
    expect(html).toContain('<a href="https://example.test">continue</a>');
  });

  it.each(['"><script>alert(1)</script>', "<img src=x onerror=alert(1)>"])(
    "renders the sanitized result for service message payload: %s",
    async (payload) => {
      const sanitizedMessage = sanitizeHtml(payload);
      const html = await renderView(
        associateRolesView,
        getAssociateRolesLocals(sanitizedMessage),
      );

      expect(html).not.toContain("<script");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("onerror=");
      expect(html).not.toContain("alert(1)");
    },
  );

  it("removes unsafe link schemes while retaining the link text", async () => {
    const sanitizedMessage = sanitizeHtml(
      '<p><a href="javascript:alert(1)">unsafe link</a></p>',
    );
    const html = await renderView(
      associateRolesView,
      getAssociateRolesLocals(sanitizedMessage),
    );

    expect(html).toContain("<a>unsafe link</a>");
    expect(html).not.toContain("javascript:");
  });
});
