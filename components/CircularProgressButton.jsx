import { useEffect, useMemo, useState } from 'react';
import { alpha, Box, CircularProgress, IconButton, Typography } from '@material-ui/core';
import { amber, common, green, red } from '@material-ui/core/colors';

import {
  Add as AddIcon,
  CloudDone as AvailableIcon,
  CloudOff as CancelIcon,
  CloudDownloadOutlined as DownloadIcon,
} from '@material-ui/icons';

function CancelRequestButton({ spinning, onCancel, downloadProgress, downloadEta }) {
  const [hovered, setHovered] = useState(false);
  let cancelColor = alpha(common.white, 0.9);

  if (downloadProgress !== null && typeof downloadProgress !== 'undefined') { cancelColor = alpha(common.white, 0.9); }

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
    || total <= 0) {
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

function getStatusRingColors({ loading, statusError, isComplete, unavailable, showCount, total, initialColor }) {
  if (loading) {
    return { ring: alpha(common.white, 0.55), track: alpha(common.white, 0.16) };
  }
  if (statusError) {
    return { ring: alpha(red[600], 0.72), track: alpha(red[600], 0.25) };
  }
  if (isComplete) {
    return { ring: alpha(green[500], 0.72), track: alpha(green[500], 0.25) };
  }
  if (unavailable) {
    return { ring: alpha(amber[600], 0.75), track: alpha(amber[600], 0.25) };
  }
  if (showCount && total <= 0) {
    return { ring: alpha(common.white, 0.30), track: alpha(common.white, 0.22) };
  }

  return { ring: initialColor, track: alpha(common.white, 0.25) };
}

function RequestHoverButton({ spinning, hoverIcon, showAddOnHover, onRequest }) {
  if (!hoverIcon && !showAddOnHover) { return null; }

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
      {hoverIcon || <AddIcon />}
    </IconButton>
  );
}

function ProgressCenter({
  loading,
  showCount,
  isComplete,
  isPending,
  disabled,
  statusError,
  hovered,
  spinning,
  current,
  total,
  statusColor,
  downloadProgress,
  downloadEta,
  onCancel,
  hoverIcon,
  showAddOnHover,
  onRequest
}) {
  if (loading) {
    return (
      <IconButton disabled aria-label="Checking download status">
        <DownloadIcon style={{ color: alpha(common.white, 0.35), transform: 'translateY(-0.5px)' }} />
      </IconButton>
    );
  }
  if (!showCount && isComplete) {
    return (
      <IconButton disabled aria-label="Available">
        <AvailableIcon style={{ color: alpha(green[400], 0.95) }} />
      </IconButton>
    );
  }
  if (!showCount && isPending) {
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
  if (!showCount) {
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
  if (showCount && (isComplete || disabled || !hovered)) {
    return (
      <TvEpisodeCount current={current} total={total} />
    );
  }
  if (hovered && showCount && !isComplete && !disabled) {
    return (
      <RequestHoverButton
        spinning={spinning}
        hoverIcon={hoverIcon}
        showAddOnHover={showAddOnHover}
        onRequest={onRequest}
      />
    );
  }

  return null;
}

const CircularProgressButton = ({
  current,
  total,
  onRequest,
  disabled = false,
  loading = false,
  statusError = false,
  statusColor,
  statusLabel,
  showCount = true,
  ringProgress = null,
  ringProgressIsPlaceholder = false,
  ringIndeterminate = false,
  downloadEta = null,
  onCancel,
  hoverIcon = null,
  showAddOnHover = true
}) => {
  const [hovered, setHovered] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const unavailable = disabled || statusError;

  useEffect(() => {
    if (unavailable) { setHovered(false); }
  }, [unavailable]);
  const progress = useMemo(() => {
    const availabilityValue = total > 0 ? Math.round((current / total) * 100) : 0;
    const isComplete = availabilityValue === 100
      || (ringProgress >= 100 && !ringProgressIsPlaceholder);
    let value = ringProgress;

    if (ringProgress === null) {
      value = current ? availabilityValue : -100;
    }

    const color = getRingColor(showCount, current, ringProgress, ringProgressIsPlaceholder, total);

    return {
      value,
      isComplete,
      color
    };
  }, [current, ringProgress, ringProgressIsPlaceholder, total]);
  const statusColors = getStatusRingColors({
    loading,
    statusError,
    isComplete: progress.isComplete,
    unavailable,
    showCount,
    total,
    initialColor: statusColor || progress.color
  });
  const indicatorColor = statusColors.ring;
  const hasVisibleTrack = hasPartialProgress(showCount, current, total, ringProgress)
    && !loading
    && !statusError
    && !unavailable
    && !ringIndeterminate
    && !spinning;
  const trackColor = hasVisibleTrack ? statusColors.track : 'transparent';
  const isPending = unavailable && !progress.isComplete;
  const ringValue = ringProgress === null ? progress.value : ringProgress;

  const handleClick = async () => {
    if (unavailable) { return; }

    if (onRequest) {
      if (spinning) { return; }

      setSpinning(true);
      try {
        await onRequest();
      } catch (error) {
        console.error('Circular progress action failed.', error);
      } finally {
        setSpinning(false);
      }
      return;
    }

    setSpinning(true);
    setTimeout(() => setSpinning(false), 5000);
  };

  const handleCancel = async () => {
    if (!onCancel || spinning || unavailable) { return; }

    setSpinning(true);
    try {
      await onCancel();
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
        pointerEvents: unavailable ? 'none' : 'auto',
        borderRadius: '50%',
        boxShadow: `inset 0 0 0 2px ${trackColor}`
      }}
      onMouseEnter={() => { if (!loading && !unavailable) { setHovered(true); } }}
      onMouseLeave={() => setHovered(false)}
      title={statusLabel}
      aria-label={statusLabel || 'Media progress'}
    >
      <CircularProgress
        size={50}
        style={{ color: indicatorColor }}
        color="inherit"
        variant={spinning || loading || ringIndeterminate ? 'indeterminate' : 'determinate'}
        value={ringValue}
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
          loading={loading}
          showCount={showCount}
          isComplete={progress.isComplete}
          isPending={isPending && !statusError}
          disabled={unavailable}
          statusError={statusError}
          hovered={hovered}
          spinning={spinning}
          current={current}
          total={total}
          statusColor={statusColor}
          downloadProgress={ringProgress}
          downloadEta={downloadEta}
          onCancel={handleCancel}
          hoverIcon={hoverIcon}
          showAddOnHover={showAddOnHover}
          onRequest={handleClick}
        />
      </Box>
    </Box>
  );
};

export default CircularProgressButton;