/* eslint-env jest */
import { act, renderHook } from '@testing-library/react-hooks';

import useSeerrAvailability from './useSeerrAvailability';
import { seerrApiClient as mockSeerrApiClient } from '../src/client';
import featureFlags from '../src/util/featureFlags';

jest.mock('../src/client', () => ({
  seerrApiClient: {
    getMediaAvailability: jest.fn(),
    triggerArrScan: jest.fn(),
    requestMedia: jest.fn(),
    cancelRequest: jest.fn()
  }
}));

jest.mock('../src/util/featureFlags', () => ({
  __esModule: true,
  default: {
    autoArrScanOnDownloadComplete: false
  }
}));

describe('useSeerrAvailability', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('loads TV availability and exposes an episode count', async () => {
    mockSeerrApiClient.getMediaAvailability.mockResolvedValue({
      current: 3,
      total: 8,
      requestStatus: null,
      downloadProgress: null
    });

    const { result, waitFor } = renderHook(() => useSeerrAvailability({
      type: 'tv',
      tmdbId: 100,
      seasonNum: 8
    }));

    await waitFor(() => result.current.isLoading === false);

    expect(mockSeerrApiClient.getMediaAvailability).toHaveBeenCalledWith('tv', 100);
    expect(result.current.availability.current).toBe(3);
    expect(result.current.availability.total).toBe(8);
    expect(result.current.isRequestPending).toBe(false);
  });

  test('maps pending request status and pending ring state', async () => {
    mockSeerrApiClient.getMediaAvailability.mockResolvedValue({
      current: 0,
      total: 8,
      requestStatus: 1,
      downloadProgress: null,
      requestCreatedAt: new Date().toISOString()
    });

    const { result, waitFor } = renderHook(() => useSeerrAvailability({
      type: 'tv',
      tmdbId: 101,
      seasonNum: 8
    }));

    await waitFor(() => result.current.isLoading === false);

    expect(result.current.isRequestPending).toBe(true);
    expect(result.current.isFullPendingRing).toBe(false);
    expect(result.current.requestStatusLabel).toContain('Request accepted');
  });

  test('setRequestStatus updates pending state and cancellation clears progress', async () => {
    mockSeerrApiClient.getMediaAvailability.mockResolvedValue({
      current: 0,
      total: 1,
      requestStatus: null,
      downloadProgress: null
    });

    const { result, waitFor } = renderHook(() => useSeerrAvailability({
      type: 'movie',
      tmdbId: 102
    }));

    await waitFor(() => result.current.isLoading === false);

    act(() => result.current.setRequestStatus(2));
    expect(result.current.isRequestPending).toBe(true);

    act(() => result.current.setRequestStatus(null));
    expect(result.current.isRequestPending).toBe(false);
    expect(result.current.availability.downloadProgress).toBeNull();
  });

  test('exposes status errors and stops loading when refresh fails', async () => {
    mockSeerrApiClient.getMediaAvailability.mockRejectedValue(new Error('network failure'));
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const { result, waitFor } = renderHook(() => useSeerrAvailability({
      type: 'movie',
      tmdbId: 103
    }));

    await waitFor(() => result.current.isLoading === false);

    expect(result.current.isStatusError).toBe(true);
    expect(result.current.availability.current).toBe(0);
    consoleError.mockRestore();
  });

  test('refreshes availability again and preserves a local request status', async () => {
    mockSeerrApiClient.getMediaAvailability
      .mockResolvedValueOnce({
        current: 0,
        total: 1,
        requestStatus: null,
        downloadProgress: null
      })
      .mockResolvedValueOnce({
        current: 0,
        total: 1,
        requestStatus: 3,
        downloadProgress: null
      });

    const { result, waitFor } = renderHook(() => useSeerrAvailability({
      type: 'movie',
      tmdbId: 104
    }));

    await waitFor(() => result.current.isLoading === false);

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.requestStatusLabel).toContain('Request denied');
  });

  test('ignores an in-flight refresh after the selected show changes', async () => {
    let resolveFirstRefresh;
    mockSeerrApiClient.getMediaAvailability
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveFirstRefresh = resolve;
      }))
      .mockResolvedValueOnce({
        current: 2,
        total: 10,
        requestStatus: null,
        downloadProgress: null
      });

    const show = {
      type: 'tv',
      tmdbId: 105,
      seasonNum: 1
    };
    const { result, rerender, waitFor } = renderHook(
      ({ selectedShow }) => useSeerrAvailability(selectedShow),
      { initialProps: { selectedShow: show } }
    );

    rerender({
      selectedShow: {
        type: 'tv',
        tmdbId: 106,
        seasonNum: 2
      }
    });
    await waitFor(() => result.current.isLoading === false);

    await act(async () => {
      resolveFirstRefresh({
        current: 9,
        total: 10,
        requestStatus: 1,
        downloadProgress: 90
      });
    });

    expect(result.current.availability.current).toBe(2);
    expect(result.current.availability.total).toBe(10);
    expect(result.current.isRequestPending).toBe(false);
  });

  test('allows a failed automatic Arr scan to be retried', async () => {
    featureFlags.autoArrScanOnDownloadComplete = true;
    mockSeerrApiClient.getMediaAvailability.mockResolvedValue({
      current: 1,
      total: 1,
      requestStatus: null,
      downloadProgress: 100
    });
    mockSeerrApiClient.triggerArrScan
      .mockRejectedValueOnce(new Error('scan failed'))
      .mockResolvedValueOnce({ started: true });
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => null);

    const { result, waitFor } = renderHook(() => useSeerrAvailability({
      type: 'movie',
      tmdbId: 107
    }));

    await waitFor(() => result.current.isLoading === false);
    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(mockSeerrApiClient.triggerArrScan).toHaveBeenCalledTimes(2);
    consoleError.mockRestore();
    featureFlags.autoArrScanOnDownloadComplete = false;
  });

  test('ignores an older refresh that resolves after a newer refresh', async () => {
    let resolveOldRefresh;
    let resolveNewRefresh;
    mockSeerrApiClient.getMediaAvailability
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveOldRefresh = resolve;
      }))
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveNewRefresh = resolve;
      }));

    const { result } = renderHook(() => useSeerrAvailability({
      type: 'movie',
      tmdbId: 108
    }));

    await act(async () => {
      const newerRefresh = result.current.refresh();
      resolveNewRefresh({
        current: 1,
        total: 1,
        requestStatus: null,
        downloadProgress: 100
      });
      await newerRefresh;
    });

    await act(async () => {
      resolveOldRefresh({
        current: 0,
        total: 1,
        requestStatus: null,
        downloadProgress: 20
      });
    });

    expect(result.current.availability.current).toBe(1);
    expect(result.current.availability.downloadProgress).toBe(100);
  });
});
