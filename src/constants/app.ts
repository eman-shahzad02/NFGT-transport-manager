import Constants from 'expo-constants';

/**
 * Single source of truth for the displayed app version.
 * Reads from app.json (expo config) so the value never drifts between
 * panels; falls back to the last known version if the config is absent.
 */
export const APP_VERSION: string = Constants.expoConfig?.version ?? '1.0.0';
