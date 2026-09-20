import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  message?: string;
  action?: React.ReactNode;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'package',
  title,
  message,
  action,
}) => {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <View style={[styles.iconWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Icon name={icon} size={32} color={colors.textMuted} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {message && (
        <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      )}
      {action && <View style={styles.action}>{action}</View>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 16,
  },
  title: {
    fontSize: TypeScale.title.fontSize,
    fontWeight: TypeScale.title.fontWeight,
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: TypeScale.body.fontSize,
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: TypeScale.body.fontWeight,
  },
  action: {
    marginTop: 16,
  },
});

export default EmptyState;