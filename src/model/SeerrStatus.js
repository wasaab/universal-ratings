export default class SeerrStatus {
  static LOADING = 'loading';
  static ERROR = 'error';
  static COMPLETE = 'complete';
  static PENDING = 'pending';
  static IDLE = 'idle';
  static PARTIAL_SERIES = 'partial-series';

  static derive({
    isLoading,
    isStatusError,
    showType,
    isRequestPending,
    current,
    total,
    ringProgress,
    isRingProgressPlaceholder
  }) {
    if (isLoading) { return SeerrStatus.LOADING; }

    if (isStatusError) { return SeerrStatus.ERROR; }

    if (showType === 'tv') {
      if (total > 0 && current >= total) { return SeerrStatus.COMPLETE; }

      if (total > 0 && current === 0 && isRequestPending) { return SeerrStatus.PENDING; }

      return SeerrStatus.PARTIAL_SERIES;
    }

    if (ringProgress >= 100 && !isRingProgressPlaceholder) { return SeerrStatus.COMPLETE; }

    if (isRequestPending) { return SeerrStatus.PENDING; }

    return SeerrStatus.IDLE;
  }
}