const { getMediaAvailability } = require('../../../overseerrRequester');
const { verifyAccessToken } = require('../../../src/server/verifyAccessToken');

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const authorization = req.headers.authorization ?? '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token || !(await verifyAccessToken(token))) {
      return res.status(401).json({ error: 'Sign in to view media availability.' });
    }

    const { mediaType, tmdbId } = req.query;
    const numericMediaId = Number(tmdbId);
    if (!['tv', 'movie'].includes(mediaType) || !Number.isSafeInteger(numericMediaId) || numericMediaId <= 0) {
      return res.status(400).json({ error: 'A valid TV or movie TMDb ID is required.' });
    }

    const availability = await getMediaAvailability(mediaType, numericMediaId);
    return res.status(200).json(availability);
  } catch (error) {
    console.error('Seerr availability lookup failed.', error);
    return res.status(502).json({ error: 'Seerr availability could not be retrieved.' });
  }
}