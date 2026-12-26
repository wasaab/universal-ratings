import axios from 'axios';
import Auth from '@aws-amplify/auth';

class SeerrApiClient {
  async getAuthorizationHeaders() {
    const session = await Auth.currentSession();

    return {
      Authorization: `Bearer ${session.getAccessToken().getJwtToken()}`
    };
  }

  async requestMedia(mediaType, tmdbId) {
    try {
      const { data } = await axios.post('/api/seerr/request', { mediaType, tmdbId }, {
        headers: await this.getAuthorizationHeaders()
      });

      return data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Unable to submit the media request.');
    }
  }

  async cancelRequest(mediaType, tmdbId, requestId) {
    try {
      const { data } = await axios.delete('/api/seerr/request', {
        data: { mediaType, tmdbId, requestId },
        headers: await this.getAuthorizationHeaders()
      });

      return data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Unable to cancel the media request.');
    }
  }

  async getMediaAvailability(mediaType, tmdbId) {
    try {
      const { data } = await axios.get('/api/seerr/status', {
        params: { mediaType, tmdbId },
        headers: await this.getAuthorizationHeaders()
      });

      return data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Unable to retrieve media availability.');
    }
  }

  async triggerArrScan(mediaType) {
    try {
      const { data } = await axios.post('/api/seerr/scan', { mediaType }, {
        headers: await this.getAuthorizationHeaders()
      });

      return data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Unable to start the Arr scan.');
    }
  }
}

export default new SeerrApiClient();