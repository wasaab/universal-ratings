import axios from 'axios';
import Auth from '@aws-amplify/auth';

class SeerrApiClient {
  async getAuthorizationHeaders() {
    const session = await Auth.currentSession();

    return {
      Authorization: `Bearer ${session.getAccessToken().getJwtToken()}`
    };
  }

  async request(method, path, config, errorMessage) {
    try {
      const { data } = await axios.request({
        method,
        url: path,
        ...config,
        headers: await this.getAuthorizationHeaders()
      });

      return data;
    } catch (error) {
      throw new Error(error.response?.data?.error || errorMessage);
    }
  }

  async requestMedia(mediaType, tmdbId) {
    return this.request(
      'POST',
      '/api/seerr/request',
      { data: { mediaType, tmdbId } },
      'Unable to submit the media request.'
    );
  }

  async cancelRequest(mediaType, tmdbId, requestId) {
    return this.request(
      'DELETE',
      '/api/seerr/request',
      { data: { mediaType, tmdbId, requestId } },
      'Unable to cancel the media request.'
    );
  }

  async getMediaAvailability(mediaType, tmdbId) {
    return this.request(
      'GET',
      '/api/seerr/status',
      { params: { mediaType, tmdbId } },
      'Unable to retrieve media availability.'
    );
  }

  async triggerArrScan(mediaType) {
    return this.request(
      'POST',
      '/api/seerr/scan',
      { data: { mediaType } },
      'Unable to start the Arr scan.'
    );
  }
}

export default new SeerrApiClient();