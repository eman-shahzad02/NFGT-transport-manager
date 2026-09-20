import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Icon, { IconName } from '../Icon';

interface ListItemCardProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconBgColor?: string;
  status?: string;
  statusColor?: string;
  amount?: string;
  leadingContent?: React.ReactNode;
  trailingContent?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  onPress?: () => void;
  children?: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

const ListItemCard: React.FC<ListItemCardProps> = ({
  title,
  subtitle,
  icon,
  iconBgColor,
  status,
  statusColor,
  amount,
  leadingContent,
  trailingContent,
  primaryAction,
  secondaryAction,
  onPress,
  children,
  style,
  testID,
}) => {
  const { colors } = useTheme();

  const Wrapper = onPress ? TouchableOpacity : View;

  return (
    <Wrapper
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
      testID={testID}
    >
      <View style={styles.header}>
        <View style={styles.leftHeader}>
          {icon && (
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: iconBgColor || `${colors.accent}15` },
              ]}
            >
              <Icon name={icon} size={20} color={colors.accent} />
            </View>
          )}
          {leadingContent && !icon && leadingContent}
          <View style={styles.titleContainer}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
            {subtitle && (
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.rightHeader}>
          {status && (
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColor || `${colors.accent}15` },
              ]}
            >
              <Text style={[styles.statusText, { color: statusColor || colors.accent }]}>
                {status}
              </Text>
            </View>
          )}
          {amount && (
            <Text style={[styles.amount, { color: colors.text }]}>{amount}</Text>
          )}
          {trailingContent}
        </View>
      </View>

      {children && <View style={styles.content}>{children}</View>}

      {(primaryAction || secondaryAction) && (
        <View style={styles.actions}>
          {secondaryAction}
          {primaryAction}
        </View>
      )}
    </Wrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 6,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  rightHeader: {
    alignItems: 'flex-end',
    gap: 4,
    marginLeft: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
  },
  content: {
    marginTop: 12,
    gap: 6,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
});

export default ListItemCard;