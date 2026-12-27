const crypto = require('crypto');
const axios = require('axios');
const amplifyConfig = require('../amplifyconfiguration.json');

const userPoolId = amplifyConfig.aws_user_pools_id;
const cognitoRegion = amplifyConfig.aws_cognito_region;
const clientId = amplifyConfig.aws_user_pools_web_client_id;
const issuer = `https://cognito-idp.${cognitoRegion}.amazonaws.com/${userPoolId}`;
const jwksUrl = `${issuer}/.well-known/jwks.json`;

let cachedJwks;
let jwksExpiresAt = 0;

/**
 * Gets and caches the Cognito user pool public signing keys.
 *
 * @returns {Promise<Object[]>} Cognito JSON Web Keys
 */
async function getJwks() {
  if (!cachedJwks || Date.now() >= jwksExpiresAt) {
    const { data } = await axios.get(jwksUrl, { timeout: 10000 });
    cachedJwks = data.keys;
    jwksExpiresAt = Date.now() + 60 * 60 * 1000;
  }

  return cachedJwks;
}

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
 * Verifies a Cognito access token signature and its expected claims.
 *
 * @param {string} token - the Cognito JWT access token
 * @returns {Promise<boolean>} whether the token is valid
 */
async function verifyAccessToken(token) {
  const [encodedHeader, encodedPayload, encodedSignature] = token.split('.');
  if (!encodedHeader || !encodedPayload || !encodedSignature) { return false; }

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(encodedHeader, 'base64').toString('utf8'));
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64').toString('utf8'));
  } catch {
    return false;
  }

  if (header.alg !== 'RS256' || payload.token_use !== 'access') { return false; }
  if (payload.iss !== issuer || payload.client_id !== clientId || !payload.sub) { return false; }
  if (!Number.isFinite(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) { return false; }

  const key = (await getJwks()).find(({ kid }) => kid === header.kid);
  if (!key) { return false; }

  try {
    const publicKey = crypto.createPublicKey({ key, format: 'jwk' });
    return crypto.verify(
      'RSA-SHA256',
      Buffer.from(`${encodedHeader}.${encodedPayload}`),
      publicKey,
      Buffer.from(encodedSignature, 'base64')
    );
  } catch {
    return false;
  }
}

module.exports = { getBearerAccessToken, verifyAccessToken };