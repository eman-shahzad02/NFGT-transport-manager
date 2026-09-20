import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { TypeScale } from '../../theme/theme';
import Icon from '../Icon';
import Logo from '../brand/Logo';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
  /** Show the Transport Manager brand badge before the title. */
  showLogo?: boolean;
  /** Show a notification bell with an unread dot. */
  showNotification?: boolean;
  onNotificationPress?: () => void;
  /** Unread notification count rendered on the bell when > 0. */
  notificationCount?: number;
  /** Show a search action button. */
  showSearch?: boolean;
  onSearchPress?: () => void;
  /** Show the hamburger button that opens the shared navigation drawer. */
  showMenu?: boolean;
  onMenuPress?: () => void;
}

const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  subtitle,
  showBackButton = false,
  onBackPress,
  rightAction,
  showLogo = false,
  showNotification = false,
  onNotificationPress,
  notificationCount = 0,
  showSearch = false,
  onSearchPress,
  showMenu = false,
  onMenuPress,
}) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.leftContainer}>
        {showMenu && (
          <TouchableOpacity
            onPress={onMenuPress}
            style={styles.menuButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Open navigation menu"
          >
            <Icon name="menu" size={24} color={colors.text} />
          </TouchableOpacity>
        )}
        {showBackButton && (
          <TouchableOpacity
            onPress={onBackPress}
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Icon name="back" size={24} color={colors.text} />
          </TouchableOpacity>
        )}
        {showLogo && <Logo size="sm" showWordmark={false} />}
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

      <View style={styles.rightContainer}>
        {showSearch && (
          <TouchableOpacity
            onPress={onSearchPress}
            style={styles.iconButton}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Search"
          >
            <Icon name="search" size={22} color={colors.text} />
          </TouchableOpacity>
        )}
        {showNotification && (
          <TouchableOpacity
            onPress={onNotificationPress}
            style={styles.iconButton}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={
              notificationCount > 0
                ? `Notifications, ${notificationCount} unread`
                : 'Notifications'
            }
          >
            <Icon
              name={notificationCount > 0 ? 'notifications' : 'notifications-outline'}
              size={22}
              color={colors.text}
            />
            {notificationCount > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                <Text style={styles.badgeText}>
                  {notificationCount > 99 ? '99+' : notificationCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}
        {rightAction}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: 10,
    padding: 2,
  },
  menuButton: {
    marginRight: 8,
    padding: 2,
  },
  titleContainer: {
    flex: 1,
    marginLeft: 10,
  },
  title: {
    fontSize: TypeScale.subtitle.fontSize,
    fontWeight: TypeScale.subtitle.fontWeight,
  },
  subtitle: {
    fontSize: TypeScale.caption.fontSize,
    marginTop: 1,
    fontWeight: TypeScale.caption.fontWeight,
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  iconButton: {
    padding: 6,
    marginLeft: 2,
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: TypeScale.caption.fontWeight,
  },
});

export default AppHeader;