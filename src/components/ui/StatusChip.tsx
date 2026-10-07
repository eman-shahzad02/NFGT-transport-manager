import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout } from '../../theme/theme';
import { useLanguage } from '../../contexts/LanguageContext';

type StatusType =
  | 'live'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'completed'
  | 'cancelled'
  | 'available'
  | 'on-trip'
  | 'maintenance'
  | 'expired'
  | 'expiring'
  | 'paid'
  | 'unpaid'
  | 'in-transit'
  | 'delivered'
  | string;

interface StatusChipProps {
  status: StatusType;
  size?: 'small' | 'medium';
  style?: any;
}

const StatusChip: React.FC<StatusChipProps> = ({
  status,
  size = 'medium',
  style,
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();

  /**
   * Warm chip palette. In-progress style statuses (In Progress / Spot Bid /
   * Contract / Expires in 12h) use the soft gold/beige fill with brown text
   * from the reference design; semantic tints are used for the rest.
   */
  const gold = {
    bg: colors.chipBackground,
    border: colors.chipBorder,
    color: colors.chipText,
  };

  const getStatusStyle = (s: string) => {
    const lower = s.toLowerCase();
    switch (lower) {
      case 'maintenance':
      case 'expired':
      case 'rejected':
      case 'cancelled':
      case 'canceled':
        return { bg: colors.tintWarning, border: 'transparent', color: colors.error, label: s };
      case 'expiring':
      case 'unpaid':
        return { bg: colors.tintWarning, border: 'transparent', color: colors.warning, label: s };
      case 'available':
      case 'approved':
      case 'completed':
      case 'delivered':
      case 'paid':
        return { bg: colors.tintSuccess, border: 'transparent', color: colors.success, label: s };
      case 'live':
      case 'on-trip':
      case 'in-transit':
      case 'active':
      case 'assigned':
      case 'pending':
      case 'submitted':
      default:
        return { ...gold, label: s };
    }
  };

  const statusStyle = getStatusStyle(status);
  const translatedStatus = (() => {
    const key = status.toLowerCase().replace(/-/g, '');
    const known: Record<string, string> = {
      pending: 'status.pending',
      active: 'status.active',
      completed: 'status.completed',
      cancelled: 'status.cancelled',
      available: 'status.available',
      maintenance: 'status.maintenance',
      'intransit': 'status.inTransit',
    };
    return known[key] ? t(known[key] as never) : statusStyle.label;
  })();
  const verticalPad = size === 'small' ? 3 : 5;
  const horizontalPad = size === 'small' ? 9 : 11;
  const fontSize = size === 'small' ? 11 : 12;

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: statusStyle.bg,
          borderColor: statusStyle.border,
          paddingVertical: verticalPad,
          paddingHorizontal: horizontalPad,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: statusStyle.color, fontSize }]}>
        {translatedStatus.charAt(0).toUpperCase() + translatedStatus.slice(1)}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    borderRadius: Layout.chipRadius,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontWeight: '600',
    textTransform: 'capitalize',
  },
});

export default StatusChip;