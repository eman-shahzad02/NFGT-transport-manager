import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { TypeScale } from '../../theme/theme';

interface DataCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onPress?: () => void;
  rightAction?: React.ReactNode;
}

const DataCard: React.FC<DataCardProps> = ({
  title,
  subtitle,
  children,
  onPress,
  rightAction,
}) => {
  const { colors } = useTheme();

  const CardWrapper = onPress ? TouchableOpacity : View;

  return (
    <CardWrapper
      style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle && (
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
          )}
        </View>
        {rightAction && <View style={styles.rightAction}>{rightAction}</View>}
      </View>
      <View style={styles.content}>{children}</View>
    </CardWrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: TypeScale.title.fontSize,
    fontWeight: TypeScale.title.fontWeight,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: TypeScale.body.fontSize,
    fontWeight: TypeScale.body.fontWeight,
  },
  rightAction: {
    marginLeft: 12,
  },
  content: {
    gap: 8,
  },
});

export default DataCard;