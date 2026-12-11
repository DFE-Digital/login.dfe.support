const PolicyEngine = require("login.dfe.policy-engine");
const config = require("./../config");

module.exports = new PolicyEngine(config);
