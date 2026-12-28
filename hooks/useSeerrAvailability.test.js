/* eslint-env jest */
import { act, renderHook } from '@testing-library/react-hooks';

import useSeerrAvailability from './useSeerrAvailability';
import { seerrApiClient as mockSeerrApiClient } from '../src/client';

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

    await waitFor(() => result.current.loading === false);

    expect(mockSeerrApiClient.getMediaAvailability).toHaveBeenCalledWith('tv', 100);
    expect(result.current.availability.current).toBe(3);
    expect(result.current.availability.total).toBe(8);
    expect(result.current.requestPending).toBe(false);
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

    await waitFor(() => result.current.loading === false);

    expect(result.current.requestPending).toBe(true);
    expect(result.current.waitingForDownloadStart).toBe(true);
    expect(result.current.showFullPendingRing).toBe(false);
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

    await waitFor(() => result.current.loading === false);

    act(() => result.current.setRequestStatus(2));
    expect(result.current.requestPending).toBe(true);

    act(() => result.current.setRequestStatus(null));
    expect(result.current.requestPending).toBe(false);
    expect(result.current.availability.downloadProgress).toBeNull();
  });

  test('exposes status errors and stops loading when refresh fails', async () => {
    mockSeerrApiClient.getMediaAvailability.mockRejectedValue(new Error('network failure'));
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const { result, waitFor } = renderHook(() => useSeerrAvailability({
      type: 'movie',
      tmdbId: 103
    }));

    await waitFor(() => result.current.loading === false);

    expect(result.current.statusError).toBe(true);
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

    await waitFor(() => result.current.loading === false);

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.requestStatusLabel).toContain('Request denied');
  });
});
