import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { AnimationDuration, ScreenDimensions, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';
import Logo from '../brand/Logo';
import { useLanguage } from '../../contexts/LanguageContext';

/** One tappable row inside the drawer. */
export interface AppDrawerItem {
  key: string;
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Renders the row in the error colour - used for Logout. */
  danger?: boolean;
}

interface AppDrawerProps {
  visible: boolean;
  onClose: () => void;
  /** Rows to render, top to bottom. */
  items: AppDrawerItem[];
  /** Signed-in user's name, shown under the logo. */
  userName?: string;
  /** Small caption under the name, e.g. "Admin / Owner". */
  userRoleLabel?: string;
  /** Optional muted line pinned to the bottom, e.g. the app version. */
  footerText?: string;
}

const DRAWER_WIDTH = Math.min(ScreenDimensions.width * 0.82, 320);

/**
 * Shared navigation drawer used by every panel.
 *
 * Deliberately not a `@react-navigation/drawer` navigator: the four panels
 * already nest tab + stack navigators and re-parenting them would change
 * routing. This is a Modal-based panel that slides in from the left, so it can
 * be dropped into any screen header without touching the navigation tree.
 */
const AppDrawer: React.FC<AppDrawerProps> = ({
  visible,
  onClose,
  items,
  userName,
  userRoleLabel,
  footerText,
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const [rendered, setRendered] = useState(visible);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.timing(slide, {
        toValue: 0,
        duration: AnimationDuration.normal,
        useNativeDriver: true,
      }).start();
      return;
    }

    if (!rendered) return;

    Animated.timing(slide, {
      toValue: -DRAWER_WIDTH,
      duration: AnimationDuration.fast,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setRendered(false);
    });
  }, [visible, rendered, slide]);

  // Park the panel off-screen again so the next open slides in from the left.
  useEffect(() => {
    if (!rendered) slide.setValue(-DRAWER_WIDTH);
  }, [rendered, slide]);

  if (!rendered) return null;

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('shared.closeMenu')}
        />
        <Animated.View
          style={[
            styles.panel,
            {
              backgroundColor: colors.surface,
              borderRightColor: colors.border,
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 16,
              transform: [{ translateX: slide }],
            },
          ]}
        >
          <View style={styles.brandBlock}>
            <Logo variant="full" size="sm" />
            {(userName || userRoleLabel) && (
              <View style={[styles.userBlock, { borderTopColor: colors.border }]}>
                {userName && (
                  <Text
                    style={[styles.userName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {userName}
                  </Text>
                )}
                {userRoleLabel && (
                  <Text
                    style={[styles.userRole, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {userRoleLabel}
                  </Text>
                )}
              </View>
            )}
          </View>

          <ScrollView
            style={styles.items}
            contentContainerStyle={styles.itemsContent}
            showsVerticalScrollIndicator={false}
          >
            {items.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.item}
                activeOpacity={0.7}
                onPress={() => {
                  // Close first so the destination is never hidden behind the
                  // panel - each row owns its own navigation / logout flow.
                  onClose();
                  item.onPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <View
                  style={[
                    styles.itemIcon,
                    {
                      backgroundColor: item.danger
                        ? `${colors.error}14`
                        : `${colors.primary}12`,
                    },
                  ]}
                >
                  <Icon
                    name={item.icon}
                    size={18}
                    color={item.danger ? colors.error : colors.primary}
                  />
                </View>
                <Text
                  style={[
                    styles.itemLabel,
                    { color: item.danger ? colors.error : colors.text },
                  ]}
                >
                  {item.label}
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </ScrollView>

          {footerText && (
            <Text
              style={[
                styles.footer,
                { color: colors.textMuted, borderTopColor: colors.border },
              ]}
            >
              {footerText}
            </Text>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(51,41,31,0.45)',
  },
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    borderRightWidth: 1,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    overflow: 'hidden',
  },
  brandBlock: {
    paddingHorizontal: 20,
  },
  userBlock: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  userName: {
    fontSize: TypeScale.subtitle.fontSize,
    fontWeight: '700',
  },
  userRole: {
    fontSize: TypeScale.caption.fontSize,
    fontWeight: TypeScale.caption.fontWeight,
    marginTop: 2,
  },
  items: {
    flex: 1,
    marginTop: 10,
  },
  itemsContent: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    fontSize: 11,
    letterSpacing: 0.4,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
});

export default AppDrawer;
