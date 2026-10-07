import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { getStatusColors } from '../../theme/theme';
import { useLanguage } from '../../contexts/LanguageContext';

interface StatusBadgeProps {
  status: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const { isDark } = useTheme();
  const { t } = useLanguage();
  const statusStyle = getStatusColors(status, isDark);
  const statusKey: Record<string, 'status.pending' | 'status.confirmed' | 'status.inTransit' | 'status.completed' | 'status.cancelled' | 'status.active' | 'status.inactive' | 'status.available' | 'status.maintenance'> = {
    pending: 'status.pending',
    confirmed: 'status.confirmed',
    'in transit': 'status.inTransit',
    'in-transit': 'status.inTransit',
    completed: 'status.completed',
    cancelled: 'status.cancelled',
    canceled: 'status.cancelled',
    active: 'status.active',
    inactive: 'status.inactive',
    available: 'status.available',
    maintenance: 'status.maintenance',
  };
  const translatedStatus = statusKey[status.toLowerCase()] ? t(statusKey[status.toLowerCase()]) : status;

  return (
    <View style={[styles.badge, { backgroundColor: statusStyle.backgroundColor }]}>
      <Text style={[styles.text, { color: statusStyle.color }]}>{translatedStatus}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
});

export default StatusBadge;