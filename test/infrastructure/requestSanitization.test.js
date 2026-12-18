const requestSanitization = require("../../src/infrastructure/requestSanitization");

describe("request sanitization", () => {
  it("preserves service URL fields while sanitizing other values", () => {
    const homeUrl = 'https://example.test/path?query="quoted"&markup=<value>';
    const postPasswordResetUrl =
      'https://example.test/reset?query="quoted"&markup=<value>';
    const redirectUri =
      'https://example.test/callback?query="quoted"&markup=<value>';
    const logoutRedirectUri =
      'https://example.test/logout?query="quoted"&markup=<value>';
    const req = {
      body: {
        homeUrl,
        postPasswordResetUrl,
        redirect_uris: [redirectUri],
        post_logout_redirect_uris: [logoutRedirectUri],
        otherValue: "one&two",
      },
      query: {},
    };
    const next = jest.fn();

    requestSanitization(req, {}, next);

    expect(req.body).toEqual({
      homeUrl,
      postPasswordResetUrl,
      redirect_uris: [redirectUri],
      post_logout_redirect_uris: [logoutRedirectUri],
      otherValue: "one&amp;two",
    });
    expect(next).toHaveBeenCalledTimes(1);
  });
});
