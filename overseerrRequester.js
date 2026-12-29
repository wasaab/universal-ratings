const axios = require('axios');

const REQUEST_PROFILE_NAME = '4K HDR / DV (Basement)';
const ARR_SCAN_COOLDOWN_MS = 15 * 60 * 1000;
const lastArrScanAttemptAt = { 'radarr-scan': 0, 'sonarr-scan': 0 };

/**
 * Creates an authenticated Seerr API client using server-only environment variables.
 *
 * @returns {import('axios').AxiosInstance} an Axios client configured for Seerr
 * @throws {Error} if the Seerr URL or API key is not configured
 */
function createSeerrClient() {
  const serverUrl = process.env.SEERR_URL?.trim().replace(/\/+$/, '');
  const apiKey = process.env.SEERR_API_KEY;

  if (!serverUrl || !apiKey) {
    throw new Error('SEERR_URL and SEERR_API_KEY must be configured on the server.');
  }

  const apiUrl = serverUrl.endsWith('/api/v1') ? serverUrl : `${serverUrl}/api/v1`;

  return axios.create({
    baseURL: apiUrl,
    timeout: 15000,
    headers: {
      'X-Api-Key': apiKey,
      'Content-Type': 'application/json'
    }
  });
}

/**
 * Normalizes the server settings response to an array of configured servers.
 *
 * @param {Object|Object[]} settings - Seerr settings response
 * @param {string} service - the integration name ('sonarr' or 'radarr')
 * @returns {Object[]} configured servers
 */
function getServers(settings, service) {
  if (Array.isArray(settings)) { return settings; }
  if (Array.isArray(settings?.servers)) { return settings.servers; }
  if (Array.isArray(settings?.[service])) { return settings[service]; }

  return settings ? [settings] : [];
}

/**
 * Finds a configured server that has the requested quality profile.
 *
 * @param {import('axios').AxiosInstance} client - authenticated Seerr API client
 * @param {string} service - the integration name ('sonarr' or 'radarr')
 * @returns {Promise<{server: Object, serverId: number|string, profile: Object}>}
 *   the matching server and profile
 * @throws {Error} if no configured server has the requested profile
 */
async function findServerAndProfile(client, service) {
  const { data: settings } = await client.get(`/settings/${service}`);
  const servers = getServers(settings, service);
  const matches = await Promise.all(servers.map(async (server) => {
    const serverId = server.id ?? server.serverId;

    if (typeof serverId === 'undefined' || serverId === null) { return null; }

    try {
      const { data } = await client.get(`/service/${service}/${serverId}`);
      if (!Array.isArray(data?.profiles)) {
        return { error: true };
      }
      const { profiles } = data;
      const profile = profiles.find(({ name }) => name === REQUEST_PROFILE_NAME);

      return profile ? { server, serverId, profile } : null;
    } catch {
      // Check the remaining servers, but distinguish lookup failures from missing profiles.
      return { error: true };
    }
  }));

  const matchesWithProfile = matches.filter((match) => match?.profile);
  const match = matchesWithProfile.find(({ server }) => server.isDefault) ?? matchesWithProfile[0];

  if (!match) {
    if (matches.some((result) => result?.error)) {
      throw new Error(`Unable to retrieve ${service} quality profiles from Seerr.`);
    }
    throw new Error(`No ${service} server has the "${REQUEST_PROFILE_NAME}" profile.`);
  }

  return match;
}

/**
 * Submits a TV or movie request to Seerr using the matching Sonarr/Radarr profile.
 *
 * @param {'tv'|'movie'} mediaType - the type of media to request
 * @param {number|string} mediaId - the media's TMDb ID
 * @returns {Promise<Object>} Seerr's created request response
 * @throws {Error} if the configured service or request profile cannot be found
 */
async function requestMedia(mediaType, mediaId) {
  const service = mediaType === 'tv' ? 'sonarr' : 'radarr';
  const client = createSeerrClient();
  const { server, serverId, profile } = await findServerAndProfile(client, service);
  const profileId = profile.id ?? profile.profileId;

  if (typeof profileId === 'undefined' || profileId === null) {
    throw new Error(`The ${service} profile "${REQUEST_PROFILE_NAME}" has no ID.`);
  }

  const requestPayload = {
    mediaType,
    mediaId,
    serverId,
    profileId,
    is4k: Boolean(server.is4k)
  };

  if (mediaType === 'tv') {
    requestPayload.seasons = 'all';
  }

  const { data } = await client.post('/request', requestPayload);

  return data;
}

function isMovieAvailable(mediaInfo) {
  return mediaInfo.status === 5 || mediaInfo.status4k === 5;
}

function normalizeEpisodeCount(value) {
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function getTvEpisodeCounts(seasons, tmdbSeasons, is4k) {
  const normalizedSeasons = seasons.filter(({ seasonNumber }) => seasonNumber > 0);
  const normalizedTmdbSeasons = tmdbSeasons.filter((season) => (
    (season.seasonNumber ?? season.season_number) > 0
  ));

  const total = normalizedTmdbSeasons.reduce((count, season) => (
    count + normalizeEpisodeCount(
      season.episodeCount ?? season.episode_count
    )
  ), 0);

  const current = normalizedSeasons.reduce((count, season) => {
    if ((is4k ? season.status4k : season.status) !== 5) { return count; }

    const tmdbSeason = normalizedTmdbSeasons.find((item) => (
      (item.seasonNumber ?? item.season_number) === season.seasonNumber
    ));

    return count + normalizeEpisodeCount(
      tmdbSeason?.episodeCount ?? tmdbSeason?.episode_count
    );
  }, 0);

  return { current: normalizeEpisodeCount(current), total: normalizeEpisodeCount(total) };
}

/**
 * Gets the current Seerr availability for a movie or TV show.
 *
 * @param {'tv'|'movie'} mediaType - the type of media to look up
 * @param {number|string} mediaId - the media's TMDb ID
 * @returns {Promise<{current: number, total: number, requestStatus: number|null, downloadProgress: number|null}>}
 *   downloaded episode counts, request state and active download percentage
 */
async function getMediaAvailability(mediaType, mediaId) {
  const client = createSeerrClient();
  const service = mediaType === 'tv' ? 'sonarr' : 'radarr';
  const { server } = await findServerAndProfile(client, service);
  const { data } = await client.get(`/${mediaType}/${mediaId}`);
  const mediaInfo = data.mediaInfo ?? {};
  const requests = (mediaInfo.requests ?? [])
    .filter(({ is4k }) => Boolean(is4k) === Boolean(server.is4k))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const requestStatus = requests[0]?.status ?? null;
  const requestId = requests[0]?.id ?? null;
  const requestCreatedAt = requests[0]?.createdAt ?? null;
  const downloadItems = server.is4k ? mediaInfo.downloadStatus4k : mediaInfo.downloadStatus;
  const downloadProgress = getDownloadProgress(downloadItems);
  const downloadEta = downloadProgress >= 100 ? null : getDownloadEta(downloadItems);

  if (mediaType === 'movie') {
    const isAvailable = isMovieAvailable(mediaInfo);

    return { current: Number(isAvailable), total: 1, requestStatus, requestId, requestCreatedAt, downloadProgress, downloadEta };
  }

  const { current, total } = getTvEpisodeCounts(
    mediaInfo.seasons ?? [],
    data.seasons ?? [],
    Boolean(server.is4k)
  );

  return { current, total, requestStatus, requestId, requestCreatedAt, downloadProgress, downloadEta };
}

/**
 * Cancels a pending Seerr request for the specified media and quality profile.
 *
 * @param {'tv'|'movie'} mediaType - the requested media type
 * @param {number|string} mediaId - the media's TMDb ID
 * @param {number|string} requestId - the Seerr request ID to cancel
 * @returns {Promise<Object>} Seerr's cancellation response
 * @throws {Error} if the request does not match this media/profile or is no longer pending
 */
async function cancelRequest(mediaType, mediaId, requestId) {
  const service = mediaType === 'tv' ? 'sonarr' : 'radarr';
  const client = createSeerrClient();
  const { data } = await client.get(`/${mediaType}/${mediaId}`);
  const request = (data.mediaInfo?.requests ?? []).find(({ id, status }) => (
    String(id) === String(requestId)
      && (status === 1 || status === 2)
  ));

  if (!request) {
    throw new Error('The active Seerr request was not found for this media.');
  }

  if (mediaType === 'movie') {
    const { data: serversResponse } = await client.get(`/settings/${service}`);
    const servers = getServers(serversResponse, service);
    const server = servers.find(({ id }) => String(id) === String(request.serverId));

    if (!server) {
      throw new Error('The Radarr server for this request is no longer configured.');
    }

    const downloadItems = request.is4k ? data.mediaInfo?.downloadStatus4k : data.mediaInfo?.downloadStatus;

    await cancelRadarrDownloads(server, downloadItems ?? []);
  }

  const { data: result } = await client.delete(`/request/${requestId}`);

  return result;
}

/**
 * Removes active movie downloads from Radarr's queue and download client without blocklisting them.
 *
 * @param {Object} server - the Radarr configuration associated with the Seerr request
 * @param {Object[]} downloadItems - Seerr's active download records for the movie
 * @returns {Promise<void>} resolves after matching active queue records have been cancelled
 */
async function cancelRadarrDownloads(server, downloadItems) {
  const downloadIds = [...new Set(downloadItems.map(({ downloadId }) => downloadId).filter(Boolean))];

  if (!downloadIds.length) { return; }

  const appReachableUrl = process.env.SEERR_RADARR_URL?.trim().replace(/\/+$/, '');
  let apiUrl;

  if (appReachableUrl) {
    apiUrl = appReachableUrl.endsWith('/api/v3') ? appReachableUrl : `${appReachableUrl}/api/v3`;
  } else {
    const protocol = server.useSsl ? 'https' : 'http';
    const basePath = (server.baseUrl ?? '').replace(/^\/+|\/+$/g, '');
    apiUrl = `${protocol}://${server.hostname}:${server.port}${basePath ? `/${basePath}` : ''}/api/v3`;
  }

  const radarr = axios.create({
    baseURL: apiUrl,
    timeout: 15000,
    headers: { 'X-Api-Key': server.apiKey }
  });
  const { data } = await radarr.get('/queue', {
    params: { page: 1, pageSize: 1000, includeMovie: true }
  });
  const matchedItems = (data.records ?? [])
    .filter(({ downloadId }) => downloadIds.includes(downloadId));

  if (matchedItems.length !== downloadIds.length) {
    throw new Error('Could not match every active download in Radarr. The Seerr request was kept; try cancelling again.');
  }

  await Promise.all(matchedItems.map(({ id }) => radarr.delete(`/queue/${id}`, {
    params: {
      removeFromClient: true,
      blocklist: false,
      skipRedownload: true,
      changeCategory: false
    }
  })));
}

/**
 * Starts the matching Seerr Radarr or Sonarr scan unless one is already running.
 *
 * @param {'tv'|'movie'} mediaType - the completed download's media type
 * @returns {Promise<{started: boolean, running: boolean}>} scan start state
 */
async function triggerArrScan(mediaType) {
  const jobId = mediaType === 'movie' ? 'radarr-scan' : 'sonarr-scan';
  const client = createSeerrClient();
  const { data: jobs } = await client.get('/settings/jobs');
  const job = jobs.find(({ id }) => id === jobId);

  if (!job) { throw new Error(`Seerr does not have the ${jobId} job.`); }

  if (job.running) { return { started: false, running: true, jobId }; }

  const now = Date.now();
  if (now - lastArrScanAttemptAt[jobId] < ARR_SCAN_COOLDOWN_MS) {
    return { started: false, running: false, cooldown: true, jobId };
  }

  await client.post(`/settings/jobs/${jobId}/run`);
  lastArrScanAttemptAt[jobId] = now;

  return { started: true, running: true, jobId };
}

/**
 * Calculates the byte-weighted percentage across active downloads.
 *
 * @param {Object[]} downloadItems - active Seerr download status items
 * @returns {number|null} download progress from 0 to 100, or null if no size data exists
 */
function getDownloadProgress(downloadItems = []) {
  const measurableItems = downloadItems.filter(({ size, sizeLeft }) => (
    Number.isFinite(size) && size > 0 && Number.isFinite(sizeLeft)
  ));
  if (!measurableItems.length) { return null; }

  const totalSize = measurableItems.reduce((sum, { size }) => sum + size, 0);
  const remainingSize = measurableItems.reduce((sum, { sizeLeft, size }) => (
    sum + Math.max(0, Math.min(size, sizeLeft))
  ), 0);

  return Math.round(((totalSize - remainingSize) / totalSize) * 100);
}

/**
 * Gets the latest estimated completion time across active downloads.
 *
 * @param {Object[]} downloadItems - active Seerr download status items
 * @returns {string|null} compact ETA (for example "45m" or "63h")
 */
function getDownloadEta(downloadItems = []) {
  const now = Date.now();
  const completionTimes = downloadItems
    .map(({ estimatedCompletionTime }) => new Date(estimatedCompletionTime).getTime())
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp > now);
  let secondsRemaining;

  if (completionTimes.length) {
    secondsRemaining = Math.ceil((Math.max(...completionTimes) - now) / 1000);
  } else {
    const timeLeftValues = downloadItems
      .map(({ timeLeft }) => parseTimeLeft(timeLeft))
      .filter((seconds) => Number.isFinite(seconds));
    if (!timeLeftValues.length) { return null; }
    secondsRemaining = Math.max(...timeLeftValues);
  }

  const minutes = Math.ceil(secondsRemaining / 60);
  if (minutes < 60) { return `${minutes}m`; }

  return `${Math.round(minutes / 60)}h`;
}

/**
 * Parses an Arr time-left value formatted as HH:mm:ss.
 *
 * @param {string} timeLeft - Arr time remaining
 * @returns {number} seconds remaining, or NaN if not parseable
 */
function parseTimeLeft(timeLeft) {
  if (typeof timeLeft !== 'string') { return NaN; }

  const parts = timeLeft.split(':').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) { return NaN; }

  return (parts[0] * 60 * 60) + (parts[1] * 60) + parts[2];
}

/** Server-side Seerr request and availability functions. */

module.exports = {
  cancelRequest,
  getMediaAvailability,
  getTvEpisodeCounts,
  isMovieAvailable,
  normalizeEpisodeCount,
  requestMedia,
  triggerArrScan
};