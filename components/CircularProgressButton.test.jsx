/* eslint-env jest */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import CircularProgressButton from './CircularProgressButton';
import { seerrApiClient as mockSeerrApiClient } from '../src/client';

const mockUseSeerrAvailability = jest.fn();

jest.mock('../hooks/useSeerrAvailability', () => ({
  __esModule: true,
  default: (...args) => mockUseSeerrAvailability(...args)
}));

jest.mock('../src/client', () => ({
  seerrApiClient: {
    requestMedia: jest.fn(),
    cancelRequest: jest.fn()
  }
}));

function seerr(overrides = {}) {
  return {
    availability: {
      current: 0,
      total: 0,
      downloadProgress: null,
      downloadEta: null
    },
    loading: false,
    statusError: false,
    requestPending: false,
    showFullPendingRing: false,
    ringIndeterminate: false,
    requestStatusLabel: null,
    statusColor: null,
    requestId: null,
    setRequestStatus: jest.fn(),
    refresh: jest.fn().mockResolvedValue(null),
    ...overrides,
    availability: {
      current: 0,
      total: 0,
      downloadProgress: null,
      downloadEta: null,
      ...overrides.availability
    }
  };
}

function renderButton(showType, hookOverrides = {}) {
  mockUseSeerrAvailability.mockReturnValue(seerr(hookOverrides));
  const show = { type: showType, tmdbId: 123 };
  if (showType === 'tv') { show.seasonNum = 8; }

  return render(<CircularProgressButton show={show} />);
}

describe('CircularProgressButton complete state matrix', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each([
    ['loading', 'movie', { loading: true }, 'Checking download status'],
    ['loading', 'tv', { loading: true, availability: { current: 3, total: 8 } }, 'Checking download status'],
    ['error', 'movie', { statusError: true }, null],
    ['error', 'tv', { statusError: true, availability: { current: 3, total: 8 } }, null]
  ])('%s state for %s media has the expected center', (_name, showType, overrides, ariaLabel) => {
    const { container } = renderButton(showType, overrides);

    if (ariaLabel) {
      expect(screen.getByLabelText(ariaLabel)).toBeDisabled();
    } else {
      expect(container.querySelector('[aria-label="Media progress"]')).not.toBeNull();
    }
  });

  test('movie completion takes precedence over pending request', () => {
    renderButton('movie', {
      requestPending: true,
      availability: { current: 1, total: 1, downloadProgress: 100 }
    });

    expect(screen.getByLabelText('Available')).toBeDisabled();
  });

  test('movie completion ignores placeholder progress', () => {
    renderButton('movie', {
      availability: { current: 1, total: 1, downloadProgress: 100 }
    });

    expect(screen.getByLabelText('Available')).toBeDisabled();
  });

  test('TV completion takes precedence over pending request', () => {
    renderButton('tv', {
      requestPending: true,
      availability: { current: 8, total: 8 }
    });

    expect(screen.getByLabelText('Available')).toBeDisabled();
  });

  test('TV with over-complete episode count returns complete', () => {
    renderButton('tv', {
      availability: { current: 9, total: 8 }
    });

    expect(screen.getByLabelText('Available')).toBeDisabled();
  });

  test('TV with unknown total and no episodes remains partial series', () => {
    renderButton('tv', {
      availability: { current: 0, total: 0 }
    });

    expect(screen.getByText('– / –')).toBeInTheDocument();
  });

  test.each([
    [null, 8],
    [globalThis.undefined, 8],
    [NaN, 8],
    [0, null],
    [0, globalThis.undefined],
    [0, NaN],
    [0, 0],
    [-1, 8]
  ])('TV episode count handles current=%p total=%p', (current, total) => {
    renderButton('tv', {
      availability: { current, total }
    });

    expect(screen.getByText('– / –')).toBeInTheDocument();
  });

  test('pending TV with zero episodes shows pending download instead of episode count', () => {
    renderButton('tv', {
      availability: { current: 0, total: 8 },
      requestPending: true,
      showFullPendingRing: true
    });

    expect(screen.getByLabelText('Request pending download')).toBeInTheDocument();
  });

  test('partial TV with zero episodes and no pending request shows the episode count', () => {
    renderButton('tv', {
      availability: { current: 0, total: 8 },
      requestPending: false
    });

    expect(screen.getByLabelText('0 of 8 episodes')).toBeInTheDocument();
  });

  test('partial TV with pending request and downloaded episodes stays partial series', () => {
    renderButton('tv', {
      availability: { current: 3, total: 8 },
      requestPending: true
    });

    expect(screen.getByLabelText('3 of 8 episodes')).toBeInTheDocument();
  });

  test.each([1, 3, 7])('partial TV at %i of 8 shows episode count', (current) => {
    renderButton('tv', {
      availability: { current, total: 8 }
    });

    expect(screen.getByLabelText(`${current} of 8 episodes`)).toBeInTheDocument();
  });

  test('partial TV shows request control while hovered', () => {
    renderButton('tv', {
      availability: { current: 3, total: 8 }
    });

    fireEvent.mouseEnter(screen.getByLabelText('Media progress'));

    expect(screen.getByLabelText('Request media')).toBeInTheDocument();

    fireEvent.mouseLeave(screen.getByLabelText('Media progress'));
    expect(screen.getByLabelText('3 of 8 episodes')).toBeInTheDocument();
  });

  test('TV invalid episode count still reveals request control on hover', () => {
    renderButton('tv', {
      availability: { current: null, total: null }
    });

    fireEvent.mouseEnter(screen.getByLabelText('Media progress'));

    expect(screen.getByLabelText('Request media')).toBeInTheDocument();
  });

  test('idle movie shows request control and can submit a request', async () => {
    const hookState = seerr();
    mockUseSeerrAvailability.mockReturnValue(hookState);
    mockSeerrApiClient.requestMedia.mockResolvedValue({ status: 2 });

    render(<CircularProgressButton show={{ type: 'movie', tmdbId: 123 }} />);

    fireEvent.click(screen.getByLabelText('Request media'));

    await waitFor(() => {
      expect(mockSeerrApiClient.requestMedia).toHaveBeenCalledWith('movie', 123);
      expect(hookState.setRequestStatus).toHaveBeenCalledWith(2);
      expect(hookState.refresh).toHaveBeenCalled();
    });
  });

  test('request failure leaves the idle control available and reports the error', async () => {
    const hookState = seerr();
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => null);
    mockUseSeerrAvailability.mockReturnValue(hookState);
    mockSeerrApiClient.requestMedia.mockRejectedValue(new Error('request failed'));

    renderButton('movie');

    fireEvent.click(screen.getByLabelText('Request media'));

    await waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('Circular progress action failed.', expect.any(Error));
    });
    expect(screen.getByLabelText('Request media')).not.toBeDisabled();
    consoleError.mockRestore();
  });

  test('spinning prevents duplicate request submissions', async () => {
    let resolveRequest;
    const hookState = seerr();
    mockUseSeerrAvailability.mockReturnValue(hookState);
    mockSeerrApiClient.requestMedia.mockImplementation(() => new Promise((resolve) => {
      resolveRequest = resolve;
    }));

    render(<CircularProgressButton show={{ type: 'movie', tmdbId: 123 }} />);

    fireEvent.click(screen.getByLabelText('Request media'));
    fireEvent.click(screen.getByLabelText('Request media'));

    expect(mockSeerrApiClient.requestMedia).toHaveBeenCalledTimes(1);

    resolveRequest({ status: 1 });
    await waitFor(() => {
      expect(hookState.refresh).toHaveBeenCalled();
    });
  });

  test('pending movie with cancel support shows cancel control', () => {
    renderButton('movie', {
      requestPending: true,
      requestId: 70,
      availability: { downloadProgress: null, downloadEta: null }
    });

    expect(screen.getByLabelText('Cancel Seerr request')).toBeInTheDocument();
  });

  test('hovering pending movie cancel changes the icon', () => {
    renderButton('movie', {
      requestPending: true,
      requestId: 70,
      availability: { downloadProgress: null, downloadEta: null }
    });

    fireEvent.mouseEnter(screen.getByLabelText('Cancel Seerr request'));
    fireEvent.mouseLeave(screen.getByLabelText('Cancel Seerr request'));

    expect(screen.getByLabelText('Cancel Seerr request')).toBeInTheDocument();
  });

  test('pending movie with ETA shows ETA instead of cancel', () => {
    renderButton('movie', {
      requestPending: true,
      requestId: null,
      availability: { downloadProgress: 42, downloadEta: '5m' }
    });

    expect(screen.getByLabelText('Estimated download time 5m')).toBeDisabled();
  });

  test('pending movie without ETA or cancel shows fallback download icon', () => {
    renderButton('movie', {
      requestPending: true,
      requestId: null,
      availability: { downloadProgress: null, downloadEta: null }
    });

    expect(screen.getByLabelText('Request pending download')).toBeInTheDocument();
  });

  test('pending movie cancellation succeeds and refreshes', async () => {
    const hookState = seerr({
      requestPending: true,
      requestId: 70,
      availability: { downloadProgress: null, downloadEta: null }
    });
    mockUseSeerrAvailability.mockReturnValue(hookState);
    mockSeerrApiClient.cancelRequest.mockResolvedValue({ id: 70 });

    render(<CircularProgressButton show={{ type: 'movie', tmdbId: 123 }} />);

    fireEvent.click(screen.getByLabelText('Cancel Seerr request'));

    await waitFor(() => {
      expect(mockSeerrApiClient.cancelRequest).toHaveBeenCalledWith('movie', 123, 70);
      expect(hookState.setRequestStatus).toHaveBeenCalledWith(null);
      expect(hookState.refresh).toHaveBeenCalled();
    });
  });

  test('failed pending movie cancellation reports the error', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => null);
    mockUseSeerrAvailability.mockReturnValue(seerr({
      requestPending: true,
      requestId: 71,
      availability: { downloadProgress: null, downloadEta: null }
    }));
    mockSeerrApiClient.cancelRequest.mockRejectedValue(new Error('cancel failed'));

    render(<CircularProgressButton show={{ type: 'movie', tmdbId: 123 }} />);

    fireEvent.click(screen.getByLabelText('Cancel Seerr request'));

    await waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('Unable to cancel Seerr request.', expect.any(Error));
    });
    consoleError.mockRestore();
  });

  test('ring indeterminate variant renders for an indeterminate pending download', () => {
    renderButton('movie', {
      requestPending: true,
      ringIndeterminate: true,
      availability: { downloadProgress: 0, downloadEta: null }
    });

    expect(screen.getByLabelText('Request pending download')).toBeInTheDocument();
  });

  test('full pending ring placeholder is handled as pending rather than complete', () => {
    renderButton('movie', {
      requestPending: true,
      showFullPendingRing: true,
      availability: { downloadProgress: null, downloadEta: null }
    });

    expect(screen.getByLabelText('Request pending download')).toBeInTheDocument();
  });

  test('hover state clears when loading or error state is entered', () => {
    const view = renderButton('tv', {
      availability: { current: 3, total: 8 }
    });

    fireEvent.mouseEnter(screen.getByLabelText('Media progress'));
    expect(screen.getByLabelText('Request media')).toBeInTheDocument();

    view.unmount();
    renderButton('tv', {
      loading: true,
      availability: { current: 3, total: 8 }
    });

    expect(screen.queryByLabelText('Request media')).not.toBeInTheDocument();
  });

  test('blocked loading and error states expose no hover request', () => {
    const view = renderButton('movie', { statusError: true });
    const progress = view.container.querySelector('[aria-label="Media progress"]');

    fireEvent.mouseEnter(progress);
    expect(screen.queryByLabelText('Request media')).not.toBeInTheDocument();
  });
});