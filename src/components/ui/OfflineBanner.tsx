import React from 'react';
import AlertBanner from './AlertBanner';

interface OfflineBannerProps {
  /** Custom explanatory line. A sensible default is provided. */
  message?: string;
}

/**
 * Thin wrapper over the shared AlertBanner for offline state.
 * Callers own connectivity detection (networkService / NetInfo) and decide
 * when to render it, so this stays presentation-only.
 */
const OfflineBanner: React.FC<OfflineBannerProps> = ({
  message = 'You are offline. Some information may be out of date.',
}) => <AlertBanner severity="warning" title="No connection" message={message} />;

export default OfflineBanner;
