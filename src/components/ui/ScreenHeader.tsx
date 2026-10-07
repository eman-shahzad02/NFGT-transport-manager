import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon, { IconName } from '../Icon';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  leftIcon?: IconName;
  onLeftPress?: () => void;
  rightAction?: React.ReactNode;
  showBackButton?: boolean;
  onBackPress?: () => void;
  /** Modal presentations render a close (X) icon instead of the chevron. */
  isModal?: boolean;
  /** When true, adds top safe-area padding. Set to false if parent already provides it. */
  safeAreaTop?: boolean;
}

const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  icon,
  leftIcon,
  onLeftPress,
  rightAction,
  showBackButton = false,
  onBackPress,
  isModal = false,
  safeAreaTop = true,
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          paddingTop: safeAreaTop ? insets.top : 0,
        },
      ]}
    >
      <View style={styles.content}>
        <View style={styles.leftContainer}>
          {showBackButton && (
            <TouchableOpacity
              onPress={onBackPress}
              style={styles.iconButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel={isModal ? t('shared.close') : t('shared.back')}
              accessibilityRole="button"
            >
              <Icon name={isModal ? 'close' : 'back'} size={24} color={colors.text} />
            </TouchableOpacity>
          )}
          {leftIcon && !showBackButton && (
            <TouchableOpacity
              onPress={onLeftPress}
              style={styles.iconButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel={t('shared.action')}
              accessibilityRole="button"
            >
              <Icon name={leftIcon} size={24} color={colors.text} />
            </TouchableOpacity>
          )}
          {icon && (
            <View style={[styles.iconWrap, { backgroundColor: `${colors.accent}15` }]}>
              <Icon name={icon} size={20} color={colors.accent} />
            </View>
          )}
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

        {rightAction && <View style={styles.rightContainer}>{rightAction}</View>}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 56,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 1,
  },
  rightContainer: {
    marginLeft: 12,
  },
});

export default ScreenHeader;