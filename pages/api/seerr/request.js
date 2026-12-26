const { cancelRequest, requestMedia } = require('../../../overseerrRequester');
const { verifyAccessToken } = require('../../../src/server/verifyAccessToken');

export default async function handler(req, res) {
  if (!['DELETE', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'DELETE, POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const authorization = req.headers.authorization ?? '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token || !(await verifyAccessToken(token))) {
      return res.status(401).json({ error: 'Sign in to manage media requests.' });
    }

    const { mediaType, tmdbId, requestId } = req.body ?? {};
    const numericMediaId = Number(tmdbId);
    if (!['tv', 'movie'].includes(mediaType) || !Number.isSafeInteger(numericMediaId) || numericMediaId <= 0) {
      return res.status(400).json({ error: 'A valid TV or movie TMDb ID is required.' });
    }

    if (req.method === 'DELETE') {
      const numericRequestId = Number(requestId);
      if (!Number.isSafeInteger(numericRequestId) || numericRequestId <= 0) {
        return res.status(400).json({ error: 'A valid Seerr request ID is required.' });
      }

      const result = await cancelRequest(mediaType, numericMediaId, numericRequestId);
      return res.status(200).json({ id: numericRequestId, result });
    }

    const result = await requestMedia(mediaType, numericMediaId);
    return res.status(200).json({ id: result.id, status: result.status ?? 1 });
  } catch (error) {
    console.error('Seerr request endpoint failed.', error);
    if (error.message?.startsWith('No sonarr server') || error.message?.startsWith('No radarr server')) {
      return res.status(503).json({ error: error.message });
    }
    return res.status(502).json({ error: 'Seerr could not process the request.' });
  }
}