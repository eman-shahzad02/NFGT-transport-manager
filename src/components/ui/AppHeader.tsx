import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, TypeScale } from '../../theme/theme';
import Icon from '../Icon';
import { BrandLogo } from '../brand/Logo';
import { useLanguage } from '../../contexts/LanguageContext';

interface AppHeaderProps {
  /** Screen title. Optional when the branded header row is used instead. */
  title?: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
  /**
   * Show the NFGT brand block (full emblem + wordmark) before the title.
   * Main screens set this together with `showMenu`.
   */
  showLogo?: boolean;
  /** Show a notification bell with an unread dot / count badge. */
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
  /** Show the circular account avatar on the right. */
  showAvatar?: boolean;
  /** Initials rendered inside the avatar (e.g. "AO", "CS", "TF"). */
  avatarInitials?: string;
  /** Accessibility label for the avatar button, e.g. "Admin and Owner account". */
  avatarLabel?: string;
  onAvatarPress?: () => void;
  /**
   * Optional avatar tint. Defaults to the deep-brown brand tile so every
   * panel's avatar reads as part of the same system.
   */
  avatarColor?: string;
}

/**
 * Shared AppHeader used on every main screen of all four panels.
 *
 * Reference layout (left → right):
 *   hamburger · full NFGT emblem + "NFGT" + tagline · bell (+ unread dot) · avatar
 *
 * Detail screens pass `showBackButton` and a `title`, which replaces the
 * hamburger + brand block with a back arrow and the screen name.
 */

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
  showAvatar = false,
  avatarInitials,
  avatarLabel,
  onAvatarPress,
  avatarColor,
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.chrome, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.leftContainer}>
        {showBackButton ? (
          <TouchableOpacity
            onPress={onBackPress}
            style={styles.iconButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={t('shared.back')}
          >
            <Icon name="back" size={24} color={colors.text} />
          </TouchableOpacity>
        ) : (
          showMenu && (
            <TouchableOpacity
              onPress={onMenuPress}
              style={styles.iconButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={t('shared.openMenu')}
            >
              <Icon name="menu" size={24} color={colors.text} />
            </TouchableOpacity>
          )
        )}

        {/* Full NFGT emblem (44px, resizeMode="contain") + wordmark + tagline. */}
        {showLogo && !showBackButton && <BrandLogo size="header" />}

        {(!!title || !!subtitle) && (
          <View
            style={[
              styles.titleContainer,
              showLogo && !showBackButton && styles.titleAfterLogo,
            ]}
          >
            {!!title && (
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {title}
              </Text>
            )}
            {!!subtitle && (
              <Text
                style={[styles.subtitle, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            )}
          </View>
        )}
      </View>

      <View style={styles.rightContainer}>
        {showSearch && (
          <TouchableOpacity
            onPress={onSearchPress}
            style={styles.iconButton}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={t('shared.search')}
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
                ? t('shared.notificationsUnread', { count: notificationCount })
                : t('shared.notifications')
            }
          >
            <Icon
              name={notificationCount > 0 ? 'notifications' : 'notifications-outline'}
              size={22}
              color={colors.text}
            />
            {notificationCount > 0 && (
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            )}
          </TouchableOpacity>
        )}
        {rightAction}
        {showAvatar && (
          <TouchableOpacity
            onPress={onAvatarPress}
            style={[
              styles.avatar,
              { backgroundColor: avatarColor ?? colors.roleTile },
            ]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={avatarLabel ?? t('shared.account')}
          >
            <Text style={styles.avatarText}>{avatarInitials ?? 'NF'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.screenPadding,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconButton: {
    padding: 6,
    marginRight: 2,
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
  },
  /** Small gap between the brand block and an optional screen title. */
  titleAfterLogo: {
    marginLeft: 10,
  },
  title: {
    fontSize: TypeScale.sectionTitle.fontSize,
    fontWeight: TypeScale.sectionTitle.fontWeight,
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
  /** Unread indicator on the bell (small solid dot, per the reference). */
  dot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

export default AppHeader;