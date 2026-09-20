import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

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

  const getStatusStyle = (s: string) => {
    const lower = s.toLowerCase();
    switch (lower) {
      case 'live':
        return { bg: 'rgba(169,116,60,0.16)', color: colors.accent, label: 'LIVE' };
      case 'maintenance':
      case 'expired':
      case 'rejected':
      case 'cancelled':
      case 'canceled':
        return { bg: 'rgba(178,58,46,0.10)', color: colors.error, label: s };
      case 'expiring':
      case 'unpaid':
        return { bg: 'rgba(150,102,26,0.12)', color: colors.warning, label: s };
      case 'available':
      case 'approved':
      case 'completed':
      case 'delivered':
      case 'paid':
        return { bg: 'rgba(74,124,89,0.12)', color: colors.success, label: s };
      case 'on-trip':
      case 'in-transit':
      case 'active':
      case 'assigned':
        return { bg: 'rgba(169,116,60,0.12)', color: colors.accent, label: s };
      case 'pending':
      case 'submitted':
      default:
        return { bg: 'rgba(113,101,90,0.10)', color: colors.textSecondary, label: s };
    }
    // fallback
    return { bg: `${colors.textMuted}15`, color: colors.textMuted, label: s };
  };

  const statusStyle = getStatusStyle(status);
  const verticalPad = size === 'small' ? 3 : 5;
  const horizontalPad = size === 'small' ? 8 : 10;
  const fontSize = size === 'small' ? 11 : 12;

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: statusStyle.bg,
          paddingVertical: verticalPad,
          paddingHorizontal: horizontalPad,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: statusStyle.color, fontSize }]}>
        {statusStyle.label.charAt(0).toUpperCase() + statusStyle.label.slice(1)}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  text: {
    fontWeight: '600',
    textTransform: 'capitalize',
  },
});

export default StatusChip;