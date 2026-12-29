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

function CancelRequestButton({ spinning, onCancel, downloadEta }) {
  const [isHovered, setIsHovered] = useState(false);
  const cancelColor = alpha(common.white, 0.9);
  const isEtaShown = !isHovered && Boolean(downloadEta);

  return (
    <IconButton
      disabled={spinning}
      aria-label="Cancel Seerr request"
      title="Cancel request"
      style={{ color: isHovered ? alpha(common.white, 0.95) : cancelColor }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={(event) => {
        event.stopPropagation();
        onCancel();
      }}
    >
      {isHovered && <CancelIcon />}
      {isEtaShown && (
        <Typography variant="caption" component="div" style={{ fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {downloadEta}
        </Typography>
      )}
      {!isHovered && !isEtaShown && <DownloadIcon />}
    </IconButton>
  );
}

function TvEpisodeCount({ current, total }) {
  if (!Number.isFinite(total) || total <= 0) {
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

function getRingColor(isEpisodeCountVisible, current, ringProgress, isRingProgressPlaceholder, total) {
  const availabilityValue = total > 0 ? Math.round((current / total) * 100) : 0;

  if (availabilityValue === 100
    || (ringProgress >= 100 && !isRingProgressPlaceholder)) {
    return alpha(green[500], 0.72);
  }

  if (!isEpisodeCountVisible) { return 'transparent'; }

  return current ? alpha(common.white, 0.82) : alpha(common.white, 0.32);
}

function hasPartialProgress(isEpisodeCountVisible, current, total, ringProgress) {
  if (isEpisodeCountVisible) { return total > 0 && current > 0 && current < total; }

  return typeof ringProgress === 'number' && ringProgress > 0 && ringProgress < 100;
}

function getStatusRingColors({ seerrStatus, isEpisodeCountVisible, total, initialColor }) {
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
  if (isEpisodeCountVisible && total <= 0) {
    return { ring: alpha(common.white, 0.30), track: alpha(common.white, 0.22) };
  }

  return { ring: initialColor, track: alpha(common.white, 0.25) };
}

function getProgressState({ isEpisodeCountVisible, current, ringProgress, isRingProgressPlaceholder, total }) {
  const availabilityValue = total > 0 ? Math.round((current / total) * 100) : 0;
  let value = ringProgress;

  if (ringProgress === null) {
    value = current ? availabilityValue : -100;
  }

  return {
    value,
    color: getRingColor(isEpisodeCountVisible, current, ringProgress, isRingProgressPlaceholder, total)
  };
}

function ProgressCenter({
  centerState,
  current,
  total,
  downloadEta,
  spinning,
  hovered,
  showType,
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
    return showType === ShowType.TV ? (
      <TvEpisodeCount current={current} total={total} />
    ) : (
      <IconButton disabled aria-label="Available">
        <AvailableIcon style={{ color: alpha(green[400], 0.95) }} />
      </IconButton>
    );
  }

  if (onCancel && (centerState === SeerrStatus.PENDING
    || (centerState === SeerrStatus.PARTIAL_SERIES && hovered))) {
    return (
      <CancelRequestButton
        spinning={spinning}
        onCancel={onCancel}
        downloadEta={downloadEta}
      />
    );
  }

  if (centerState === SeerrStatus.PENDING) {
    if (downloadEta) {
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
        aria-label="Request media"
        onClick={(event) => {
          event.stopPropagation();
          onRequest();
        }}
      >
        <DownloadIcon style={{ color: alpha(common.white, 0.82), transform: 'translateY(-0.5px)' }} />
      </IconButton>
    );
  }

  if (centerState === SeerrStatus.PARTIAL_SERIES) {
    if (hovered) {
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

    return (
      <TvEpisodeCount current={current} total={total} />
    );
  }

  return null;
}

function getCancelRequest(show, seerr) {
  if (!seerr.isRequestPending || !seerr.requestId) { return null; }

  return async () => {
    await seerrApiClient.cancelRequest(show.type, show.tmdbId, seerr.requestId);
    seerr.setRequestStatus(null);
    await seerr.refresh();
  };
}

const CircularProgressButton = ({ show }) => {
  const seerr = useSeerrAvailability(show);
  const { availability, isLoading, isStatusError, isRequestPending,
    isFullPendingRing, isRingIndeterminate, requestStatusLabel, statusColor } = seerr;
  const { current } = availability;
  const total = availability.total > 0 ? availability.total : null;
  const ringProgress = isFullPendingRing ? 100 : availability.downloadProgress;
  const isRingProgressPlaceholder = isFullPendingRing;
  const downloadEta = show.type === ShowType.MOVIE ? availability.downloadEta : null;
  const cancelRequest = getCancelRequest(show, seerr);
  const seerrStatus = SeerrStatus.derive({
    isLoading,
    isStatusError,
    showType: show.type,
    isRequestPending,
    current,
    total,
    ringProgress,
    isRingProgressPlaceholder
  });
  const [isHovered, setIsHovered] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const isLoadingOrError = seerrStatus === SeerrStatus.LOADING
    || seerrStatus === SeerrStatus.ERROR;
  const isRequestSubmissionDisabled = isLoadingOrError || isRequestPending;
  const isEpisodeCountVisible = show.type === ShowType.TV;

  useEffect(() => {
    if (isLoadingOrError) { setIsHovered(false); }
  }, [isLoadingOrError]);

  const progress = getProgressState({
    isEpisodeCountVisible,
    current,
    ringProgress,
    isRingProgressPlaceholder,
    total
  });

  const statusColors = getStatusRingColors({
    seerrStatus,
    isEpisodeCountVisible,
    total,
    initialColor: statusColor || progress.color
  });

  const indicatorColor = statusColors.ring;
  const isVisibleTrack = hasPartialProgress(
    isEpisodeCountVisible,
    current,
    total,
    ringProgress
  )
    && seerrStatus !== SeerrStatus.LOADING
    && !isRequestSubmissionDisabled
    && !isRingIndeterminate
    && !isSpinning;
  const trackColor = isVisibleTrack ? statusColors.track : 'transparent';

  const handleClick = async () => {
    if (isRequestSubmissionDisabled || isSpinning) { return; }

    setIsSpinning(true);
    try {
      const request = await seerrApiClient.requestMedia(show.type, show.tmdbId);
      seerr.setRequestStatus(request.status);
      await seerr.refresh();
    } catch (error) {
      console.error('Circular progress action failed.', error);
    } finally {
      setIsSpinning(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelRequest || isSpinning || isLoadingOrError) { return; }

    setIsSpinning(true);
    try {
      await cancelRequest();
    } catch (error) {
      console.error('Unable to cancel Seerr request.', error);
    } finally {
      setIsSpinning(false);
    }
  };

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'inline-flex',
        userSelect: 'none',
        pointerEvents: isLoadingOrError ? 'none' : 'auto',
        borderRadius: '50%',
        boxShadow: `inset 0 0 0 2px ${trackColor}`
      }}
      onMouseEnter={() => {
        if (!isLoadingOrError) { setIsHovered(true); }
      }}
      onMouseLeave={() => setIsHovered(false)}
      title={requestStatusLabel}
      aria-label={requestStatusLabel || 'Media progress'}
    >
      <CircularProgress
        size={50}
        style={{ color: indicatorColor }}
        color="inherit"
        variant={isSpinning || seerrStatus === SeerrStatus.LOADING || isRingIndeterminate ? 'indeterminate' : 'determinate'}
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
          downloadEta={downloadEta}
          spinning={isSpinning}
          hovered={isHovered}
          showType={show.type}
          onCancel={cancelRequest ? handleCancel : null}
          onRequest={handleClick}
        />
      </Box>
    </Box>
  );
};

export default CircularProgressButton;