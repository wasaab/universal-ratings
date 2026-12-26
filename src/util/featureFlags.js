const featureFlags = Object.freeze({
  autoArrScanOnDownloadComplete: process.env.NEXT_PUBLIC_FEATURE_AUTO_ARR_SCAN === 'true'
});

export default featureFlags;
