import { useCallback, useEffect, useRef, useState } from 'react';
import { seerrApiClient } from '../src/client';
import { ShowType } from '../src/model';
import featureFlags from '../src/util/featureFlags';

function isRequestPending(requestStatus) {
  return requestStatus === 1 || requestStatus === 2;
}

function getRequestStatusLabel(requestStatus) {
  if (isRequestPending(requestStatus)) {
    return 'Request accepted. A new request is available if this one is denied.';
  }
  if (requestStatus === 3) { return 'Request denied. Click to request again.'; }

  return null;
}

function isMediaAvailable(availability) {
  return availability.total > 0 && availability.current >= availability.total;
}

function isDownloading(availability) {
  return typeof availability.downloadProgress === 'number' && availability.downloadProgress < 100;
}

function isDownloadComplete(availability) {
  return typeof availability.downloadProgress === 'number' && availability.downloadProgress >= 100;
}

function isAvailabilityEqual(left, right) {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);

  for (const key of keys) {
    if (!Object.is(left[key], right[key])) { return false; }
  }

  return true;
}

const PENDING_REQUEST_INDETERMINATE_MS = 5 * 60 * 1000;

function getAvailabilityLabel(availability) {
  if (isMediaAvailable(availability)) { return 'Available in your library.'; }
  if (isDownloadComplete(availability)) { return 'Download complete.'; }
  if (isDownloading(availability)) { return 'Download in progress.'; }

  return getRequestStatusLabel(availability.requestStatus);
}

/**
 * Fetches and refreshes Seerr availability while a show's details are open.
 *
 * @param {Object} show - the selected show
 * @returns {Object} availability, refresh and request status controls
 */
export default function useSeerrAvailability(show) {
  const [availability, setAvailability] = useState({ current: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState(false);
  const scanTriggeredForMedia = useRef(null);
  const setRequestStatus = useCallback((requestStatus) => {
    setAvailability((currentAvailability) => {
      const nextAvailability = {
        ...currentAvailability,
        requestStatus,
        ...(requestStatus === null ? { downloadProgress: null, downloadEta: null } : {})
      };

      return isAvailabilityEqual(currentAvailability, nextAvailability)
        ? currentAvailability
        : nextAvailability;
    });
  }, []);
  const refresh = useCallback(async () => {
    try {
      const currentAvailability = await seerrApiClient.getMediaAvailability(show.type, show.tmdbId);
      setStatusError(false);
      const mediaKey = `${show.type}:${show.tmdbId}`;
      if (featureFlags.autoArrScanOnDownloadComplete
        && currentAvailability.downloadProgress >= 100
        && scanTriggeredForMedia.current !== mediaKey) {
        scanTriggeredForMedia.current = mediaKey;
        seerrApiClient.triggerArrScan(show.type).catch((error) => {
          console.error('Unable to trigger Seerr Arr scan after download completion.', error);
        });
      } else if (currentAvailability.downloadProgress < 100) {
        scanTriggeredForMedia.current = null;
      }
      setAvailability((previousAvailability) => {
        const nextAvailability = {
          ...previousAvailability,
          ...currentAvailability,
          requestStatus: typeof currentAvailability.requestStatus === 'undefined'
            ? previousAvailability.requestStatus
            : currentAvailability.requestStatus,
          ...(currentAvailability.requestStatus === null ? { downloadProgress: null, downloadEta: null } : {})
        };

        return isAvailabilityEqual(previousAvailability, nextAvailability)
          ? previousAvailability
          : nextAvailability;
      });
    } catch (error) {
      setStatusError(true);
      console.error('Unable to retrieve Seerr media availability.', error);
    } finally {
      setLoading(false);
    }
  }, [show.type, show.tmdbId]);
  const requestPending = isRequestPending(availability.requestStatus);
  const isDownloadActive = isDownloading(availability);

  useEffect(() => {
    setLoading(true);
    setStatusError(false);
    setAvailability({
      current: 0,
      total: show.type === ShowType.TV ? show.seasonNum || 0 : 1
    });
    refresh();
  }, [refresh, show.seasonNum, show.type]);

  useEffect(() => {
    const intervalMs = isDownloadActive || requestPending ? 5000 : 30000;
    const intervalId = setInterval(refresh, intervalMs);

    return () => clearInterval(intervalId);
  }, [isDownloadActive, refresh, requestPending]);

  const requestCreatedAt = availability.requestCreatedAt
    ? new Date(availability.requestCreatedAt).getTime()
    : null;
  const requestIsRecent = requestCreatedAt !== null
    && Number.isFinite(requestCreatedAt)
    && Date.now() - requestCreatedAt < PENDING_REQUEST_INDETERMINATE_MS;
  const { downloadProgress } = availability;
  const downloadHasStarted = typeof downloadProgress === 'number' && downloadProgress > 0;
  const waitingForDownloadStart = requestPending
    && !downloadHasStarted
    && requestIsRecent;
  const showFullPendingRing = requestPending
    && !downloadHasStarted
    && !requestIsRecent;
  const ringIndeterminate = waitingForDownloadStart
    || (requestPending
      && downloadProgress === 0
      && Boolean(availability.downloadEta)
      && requestIsRecent);
  const hasRequest = availability.requestStatus !== null
    && typeof availability.requestStatus !== 'undefined';

  return {
    availability,
    loading,
    statusError,
    refresh,
    setRequestStatus,
    requestPending: isRequestPending(availability.requestStatus),
    waitingForDownloadStart,
    showFullPendingRing,
    ringIndeterminate,
    requestId: availability.requestId,
    requestStatusLabel: getAvailabilityLabel(availability),
    statusColor: hasRequest && (isRequestPending(availability.requestStatus) || isDownloading(availability))
      && !isMediaAvailable(availability)
      && !isDownloadComplete(availability)
      ? '#ffc107'
      : null
  };
}