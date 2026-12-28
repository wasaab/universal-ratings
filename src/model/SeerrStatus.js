export default class SeerrStatus {
  static LOADING = 'loading';
  static ERROR = 'error';
  static COMPLETE = 'complete';
  static PENDING = 'pending';
  static IDLE = 'idle';
  static PARTIAL_SERIES = 'partial-series';

  static derive({
    loading,
    statusError,
    showType,
    requestPending,
    current,
    total,
    ringProgress,
    ringProgressIsPlaceholder
  }) {
    if (loading) { return SeerrStatus.LOADING; }
    if (statusError) { return SeerrStatus.ERROR; }

    if (showType === 'tv') {
      if (total > 0 && current >= total) { return SeerrStatus.COMPLETE; }
      if (total > 0 && current === 0 && requestPending) { return SeerrStatus.PENDING; }

      return SeerrStatus.PARTIAL_SERIES;
    }

    if (ringProgress >= 100 && !ringProgressIsPlaceholder) { return SeerrStatus.COMPLETE; }
    if (requestPending) { return SeerrStatus.PENDING; }

    return SeerrStatus.IDLE;
  }
}