import NetInfo from '@react-native-community/netinfo';

export const networkService = {
  async isConnected(): Promise<boolean> {
    const state = await NetInfo.fetch();
    return state.isConnected ?? false;
  },

  async getConnectionType(): Promise<string> {
    const state = await NetInfo.fetch();
    return state.type || 'unknown';
  },

  subscribe(callback: (isConnected: boolean) => void) {
    return NetInfo.addEventListener(state => {
      callback(state.isConnected ?? false);
    });
  },
};