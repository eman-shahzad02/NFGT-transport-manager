import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Icon from '../Icon';

export type AlertSeverity = 'info' | 'success' | 'warning' | 'danger';

interface AlertBannerProps {
  severity: AlertSeverity;
  /** Short heading (e.g. "Trade License Expiring"). */
  title?: string;
    /** Detail line driven by real data (e.g. "Expires in 21 days · TLD-8891-AUH"). */
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

const TONE_MAP: Record<
  AlertSeverity,
  { icon: 'info' | 'check-circle' | 'warning'; key: 'info' | 'success' | 'warning' | 'error' }
> = {
  info: { icon: 'info', key: 'info' },
  success: { icon: 'check-circle', key: 'success' },
  warning: { icon: 'warning', key: 'warning' },
  danger: { icon: 'warning', key: 'error' },
};

/**
 * Data-driven alert banner used across panels (expiry notices, pending
 * approvals, fleet warnings...). Purely presentational — callers own the
 * logic that decides when/how it appears.
 */
const AlertBanner: React.FC<AlertBannerProps> = ({
  severity,
  title,
  message,
  actionLabel,
  onAction,
  onDismiss,
}) => {
  const { colors } = useTheme();
  const tone = colors[TONE_MAP[severity].key];

  return (
    <View style={[styles.wrap, { backgroundColor: `${tone}1A`, borderColor: `${tone}55` }]}>
      <View style={[styles.iconWrap, { backgroundColor: tone }]}>
        <Icon name={TONE_MAP[severity].icon} size={16} color="#FFFFFF" />
      </View>
      <View style={styles.texts}>
        {!!title && <Text style={[styles.title, { color: tone }]}>{title}</Text>}
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      </View>
      {actionLabel && onAction && (
        <TouchableOpacity hitSlop={{ top: 8, bottom: 8 }} onPress={onAction}>
          <Text style={[styles.action, { color: tone }]}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
      {onDismiss && (
        <TouchableOpacity hitSlop={{ top: 8, bottom: 8, left: 8 }} onPress={onDismiss}>
          <Icon name="close" size={15} color={tone} />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginTop: 10,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  message: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  action: {
    fontSize: 12.5,
    fontWeight: '800',
  },
});

export default AlertBanner;
