import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

interface StatCardProps {
  /** Legacy emoji icon (kept for backwards compatibility). */
  icon?: string;
  /** Preferred vector icon from the TM icon system. */
  iconName?: IconName;
  label: string;
  value: string | number;
  color?: string;
  /** When provided the card becomes touchable and navigates/calls back. */
  onPress?: () => void;
}

const StatCard: React.FC<StatCardProps> = ({ icon, iconName, label, value, color, onPress }) => {
  const { colors } = useTheme();

  const content = (
    <>
      {iconName ? (
        <Icon name={iconName} size={24} color={color || colors.primary} style={styles.icon} />
      ) : (
        <Text style={styles.icon}>{icon}</Text>
      )}
      <Text style={[styles.value, { color: color || colors.primary }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    marginHorizontal: 4,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  icon: {
    marginBottom: 8,
  },
  value: {
    fontSize: 22,
    fontWeight: TypeScale.headline.fontWeight,
    marginBottom: 4,
  },
  label: {
    fontSize: TypeScale.caption.fontSize,
    textAlign: 'center',
    fontWeight: TypeScale.caption.fontWeight,
  },
});

export default StatCard;