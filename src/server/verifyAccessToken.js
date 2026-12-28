const { CognitoJwtVerifier } = require('aws-jwt-verify');
const amplifyConfig = require('../amplifyconfiguration.json');

const userPoolId = amplifyConfig.aws_user_pools_id;
const clientId = amplifyConfig.aws_user_pools_web_client_id;
const accessTokenVerifier = CognitoJwtVerifier.create({
  userPoolId,
  clientId,
  tokenUse: 'access'
});

/**
 * Extracts a bearer access token from a Next.js request.
 *
 * @param {Object} req - the Next.js request
 * @returns {string} the bearer token or an empty string
 */
function getBearerAccessToken(req) {
  const authorization = req.headers.authorization ?? '';

  return authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
}

/**
 * Verifies bearer access from a Next.js request.
 *
 * @param {Object} req - the Next.js request
 * @returns {Promise<boolean>} whether the bearer access token is valid
 */
async function verifyRequestAccess(req) {
  const token = getBearerAccessToken(req);

  if (!token) { return false; }

  return verifyAccessToken(token);
}

/**
 * Verifies a Cognito access token signature and its expected claims.
 *
 * @param {string} token - the Cognito JWT access token
 * @returns {Promise<boolean>} whether the token is valid
 */
async function verifyAccessToken(token) {
  try {
    await accessTokenVerifier.verify(token);
    return true;
  } catch {
    return false;
  }
}

module.exports = { getBearerAccessToken, verifyAccessToken, verifyRequestAccess };