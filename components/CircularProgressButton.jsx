import React, { useEffect, useState } from 'react';
import { alpha, Box, CircularProgress, IconButton, Typography } from '@material-ui/core';
import { amber, common, green, red } from '@material-ui/core/colors';

import { SeerrStatus, ShowType } from '../src/model';
import useSeerrAvailability from '../hooks/useSeerrAvailability';
import { seerrApiClient } from '../src/client';

import {
  Add as AddIcon,
  CloudDone as AvailableIcon,
  CloudOff as CancelIcon,
  CloudDownloadOutlined as DownloadIcon,
} from '@material-ui/icons';

function CancelRequestButton({ spinning, onCancel, downloadProgress, downloadEta }) {
  const [hovered, setHovered] = useState(false);
  const cancelColor = alpha(common.white, 0.9);

  return (
    <IconButton
      disabled={spinning}
      aria-label="Cancel Seerr request"
      title="Cancel request"
      style={{ color: hovered ? alpha(common.white, 0.95) : cancelColor }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(event) => {
        event.stopPropagation();
        onCancel();
      }}
    >
      {hovered && <CancelIcon />}
      {!hovered && downloadProgress !== null && typeof downloadProgress !== 'undefined' && downloadEta && (
        <Typography variant="caption" component="div" style={{ fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {downloadEta}
        </Typography>
      )}
      {!hovered && (downloadProgress === null || typeof downloadProgress === 'undefined' || !downloadEta) && <DownloadIcon />}
    </IconButton>
  );
}

function TvEpisodeCount({ current, total }) {

  if (current === null || typeof current === 'undefined'
    || total === null || typeof total === 'undefined'
    || Number.isNaN(current) || Number.isNaN(total)
    || current < 0 || total <= 0) {
    return (
      <Typography
        variant="caption"
        component="div"
        color="textSecondary"
        style={{ fontSize: 11, fontWeight: 600, lineHeight: 1, whiteSpace: 'nowrap' }}
      >
        – / –
      </Typography>
    );
  }

  return (
    <Box
      component="div"
      aria-label={`${current} of ${total} episodes`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap'
      }}
    >
      <Box component="span" style={{
        fontSize: 16,
        fontWeight: 700,
        lineHeight: '17px',
        color: '#ffffff'
      }}>
        {current}
      </Box>
      <Box component="span" style={{
        fontSize: 11,
        fontWeight: 600,
        lineHeight: '12px',
        color: 'rgba(255, 255, 255, 0.55)'
      }}>
        / {total}
      </Box>
    </Box>
  );
}

function getRingColor(showCount, current, ringProgress, ringProgressIsPlaceholder, total) {
  const availabilityValue = total > 0 ? Math.round((current / total) * 100) : 0;
  const isComplete = availabilityValue === 100
    || (ringProgress >= 100 && !ringProgressIsPlaceholder);

  if (isComplete) { return alpha(green[500], 0.72); }
  if (!showCount) { return 'transparent'; }

  return current ? alpha(common.white, 0.82) : alpha(common.white, 0.32);
}

function hasPartialProgress(showCount, current, total, ringProgress) {
  if (showCount) { return total > 0 && current > 0 && current < total; }

  return typeof ringProgress === 'number' && ringProgress > 0 && ringProgress < 100;
}

function getStatusRingColors({ seerrStatus, showCount, total, initialColor }) {
  if (seerrStatus === SeerrStatus.LOADING) {
    return { ring: alpha(common.white, 0.55), track: alpha(common.white, 0.16) };
  }
  if (seerrStatus === SeerrStatus.ERROR) {
    return { ring: alpha(red[600], 0.72), track: alpha(red[600], 0.25) };
  }
  if (seerrStatus === SeerrStatus.COMPLETE) {
    return { ring: alpha(green[500], 0.72), track: alpha(green[500], 0.25) };
  }
  if (seerrStatus === SeerrStatus.PENDING) {
    return { ring: alpha(amber[600], 0.75), track: alpha(amber[600], 0.25) };
  }
  if (showCount && total <= 0) {
    return { ring: alpha(common.white, 0.30), track: alpha(common.white, 0.22) };
  }

  return { ring: initialColor, track: alpha(common.white, 0.25) };
}

function getProgressState({ showCount, current, ringProgress, ringProgressIsPlaceholder, total }) {
  const availabilityValue = total > 0 ? Math.round((current / total) * 100) : 0;
  const isComplete = availabilityValue === 100
    || (ringProgress >= 100 && !ringProgressIsPlaceholder);
  let value = ringProgress;

  if (ringProgress === null) {
    value = current ? availabilityValue : -100;
  }

  return {
    value,
    isComplete,
    color: getRingColor(showCount, current, ringProgress, ringProgressIsPlaceholder, total)
  };
}

function RequestHoverButton({ spinning, showAddOnHover, onRequest }) {
  if (!showAddOnHover) { return null; }

  return (
    <IconButton
      color="primary"
      disabled={spinning}
      aria-label="Request media"
      onClick={(event) => {
        event.stopPropagation();
        onRequest();
      }}
    >
      <AddIcon />
    </IconButton>
  );
}

function ProgressCenter({
  centerState,
  current,
  total,
  downloadProgress,
  downloadEta,
  spinning,
  disabled,
  hovered,
  showAddOnHover,
  onCancel,
  onRequest
}) {
  if (centerState === SeerrStatus.LOADING) {
    return (
      <IconButton disabled aria-label="Checking download status">
        <DownloadIcon style={{ color: alpha(common.white, 0.35), transform: 'translateY(-0.5px)' }} />
      </IconButton>
    );
  }
  if (centerState === SeerrStatus.COMPLETE) {
    return (
      <IconButton disabled aria-label="Available">
        <AvailableIcon style={{ color: alpha(green[400], 0.95) }} />
      </IconButton>
    );
  }
  if (centerState === SeerrStatus.PENDING) {
    if (onCancel) {
      return (
        <CancelRequestButton
          spinning={spinning}
          onCancel={onCancel}
          downloadProgress={downloadProgress}
          downloadEta={downloadEta}
        />
      );
    }
    if (typeof downloadProgress === 'number' && downloadEta) {
      return (
        <IconButton disabled aria-label={`Estimated download time ${downloadEta}`}>
          <Typography
            variant="caption"
            component="div"
            style={{ fontSize: 10, fontWeight: 600, color: alpha(common.white, 0.92), whiteSpace: 'nowrap' }}
          >
            {downloadEta}
          </Typography>
        </IconButton>
      );
    }

    return (
      <IconButton disabled aria-label="Request pending download">
        <DownloadIcon style={{ color: alpha(amber[400], 0.9), transform: 'translateY(-0.5px)' }} />
      </IconButton>
    );
  }
  if (centerState === SeerrStatus.IDLE) {
    return (
      <IconButton
        disabled={disabled}
        aria-label="Request media"
        onClick={(event) => {
          event.stopPropagation();
          onRequest();
        }}
      >
        <DownloadIcon style={{ color: disabled ? alpha(common.white, 0.4) : alpha(common.white, 0.82), transform: 'translateY(-0.5px)' }} />
      </IconButton>
    );
  }
  if (centerState === SeerrStatus.PARTIAL_SERIES) {
    if (hovered) {
      return (
        <RequestHoverButton
          spinning={spinning}
          showAddOnHover={showAddOnHover}
          onRequest={onRequest}
        />
      );
    }

    return (
      <TvEpisodeCount current={current} total={total} />
    );
  }

  return null;
}

function getCancelRequest(show, seerr) {
  if (show.type !== ShowType.MOVIE || !seerr.requestPending || !seerr.requestId) { return null; }

  return async () => {
    await seerrApiClient.cancelRequest(show.type, show.tmdbId, seerr.requestId);
    seerr.setRequestStatus(null);
    await seerr.refresh();
  };
}

const CircularProgressButton = ({ show }) => {
  const seerr = useSeerrAvailability(show);
  const { availability, loading: availabilityLoading, statusError, requestPending,
    showFullPendingRing, ringIndeterminate, requestStatusLabel, statusColor } = seerr;
  const { current } = availability;
  const total = availability.total > 0 ? availability.total : null;
  const ringProgress = showFullPendingRing ? 100 : availability.downloadProgress;
  const ringProgressIsPlaceholder = showFullPendingRing;
  const downloadEta = show.type === ShowType.MOVIE ? availability.downloadEta : null;
  const cancelRequest = getCancelRequest(show, seerr);
  const seerrStatus = SeerrStatus.derive({
    loading: availabilityLoading,
    statusError,
    showType: show.type,
    requestPending,
    current,
    total,
    ringProgress,
    ringProgressIsPlaceholder
  });
  const [hovered, setHovered] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const blocked = seerrStatus === SeerrStatus.LOADING
    || seerrStatus === SeerrStatus.ERROR;
  const unavailable = blocked || seerrStatus === SeerrStatus.PENDING;

  useEffect(() => {
    if (blocked) { setHovered(false); }
  }, [blocked]);

  const progress = getProgressState({
    showCount: seerrStatus === SeerrStatus.PARTIAL_SERIES,
    current,
    ringProgress,
    ringProgressIsPlaceholder,
    total
  });
  const statusColors = getStatusRingColors({
    seerrStatus,
    showCount: seerrStatus === SeerrStatus.PARTIAL_SERIES,
    total,
    initialColor: statusColor || progress.color
  });
  const indicatorColor = statusColors.ring;
  const hasVisibleTrack = hasPartialProgress(
    seerrStatus === SeerrStatus.PARTIAL_SERIES,
    current,
    total,
    ringProgress
  )
    && seerrStatus !== SeerrStatus.LOADING
    && !unavailable
    && !ringIndeterminate
    && !spinning;
  const trackColor = hasVisibleTrack ? statusColors.track : 'transparent';

  const handleClick = async () => {
    if (unavailable || spinning) { return; }

    setSpinning(true);
    try {
      const request = await seerrApiClient.requestMedia(show.type, show.tmdbId);
      seerr.setRequestStatus(request.status);
      await seerr.refresh();
    } catch (error) {
      console.error('Circular progress action failed.', error);
    } finally {
      setSpinning(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelRequest || spinning || blocked) { return; }

    setSpinning(true);
    try {
      await cancelRequest();
    } catch (error) {
      console.error('Unable to cancel Seerr request.', error);
    } finally {
      setSpinning(false);
    }
  };

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'inline-flex',
        userSelect: 'none',
        pointerEvents: blocked ? 'none' : 'auto',
        borderRadius: '50%',
        boxShadow: `inset 0 0 0 2px ${trackColor}`
      }}
      onMouseEnter={() => {
        if (seerrStatus !== SeerrStatus.LOADING && !unavailable) { setHovered(true); }
      }}
      onMouseLeave={() => setHovered(false)}
      title={requestStatusLabel}
      aria-label={requestStatusLabel || 'Media progress'}
    >
      <CircularProgress
        size={50}
        style={{ color: indicatorColor }}
        color="inherit"
        variant={spinning || seerrStatus === SeerrStatus.LOADING || ringIndeterminate ? 'indeterminate' : 'determinate'}
        value={progress.value}
      />
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          bottom: 0,
          right: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ProgressCenter
          centerState={seerrStatus}
          current={current}
          total={total}
          downloadProgress={ringProgress}
          downloadEta={downloadEta}
          spinning={spinning}
          disabled={unavailable}
          hovered={hovered}
          showAddOnHover={show.type !== ShowType.MOVIE}
          onCancel={cancelRequest ? handleCancel : null}
          onRequest={handleClick}
        />
      </Box>
    </Box>
  );
};

export default CircularProgressButton;