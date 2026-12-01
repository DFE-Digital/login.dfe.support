const sanitization = require("login.dfe.express-helpers/sanitization");

const fieldToNotSanitize = [
  "email-subject",
  "email-contents",
  "criteria",
  "email",
  "firstName",
  "lastName",
  "reason",
  "homeUrl",
  "postPasswordResetUrl",
  "redirect_uris",
  "post_logout_redirect_uris",
];

const sanitizer = (key, value) => {
  if (
    fieldToNotSanitize.some(
      (field) => field.toLowerCase() === key.toLowerCase(),
    )
  ) {
    return value;
  }
  return sanitization.defaultSanitizer(key, value);
};

module.exports = sanitization({ sanitizer });
