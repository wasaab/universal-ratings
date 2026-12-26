const { triggerArrScan } = require('../../../overseerrRequester');
const { verifyAccessToken } = require('../../../src/server/verifyAccessToken');
const featureFlags = require('../../../src/util/featureFlags').default;

export default async function handler(req, res) {
  if (!featureFlags.autoArrScanOnDownloadComplete) {
    return res.status(404).json({ error: 'Automatic Arr scans are disabled.' });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const authorization = req.headers.authorization ?? '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token || !(await verifyAccessToken(token))) {
      return res.status(401).json({ error: 'Sign in to scan the media server.' });
    }

    const { mediaType } = req.body ?? {};
    if (!['tv', 'movie'].includes(mediaType)) {
      return res.status(400).json({ error: 'A valid TV or movie media type is required.' });
    }

    const result = await triggerArrScan(mediaType);
    return res.status(202).json(result);
  } catch (error) {
    console.error('Unable to trigger Seerr Arr scan.', error);
    return res.status(502).json({ error: 'Seerr could not start the Arr scan.' });
  }
}