import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminMoreParamList } from '../../types/navigation';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ConfirmModal from '../../components/ui/ConfirmModal';
import Icon, { IconName } from '../../components/Icon';
import Logo from '../../components/brand/Logo';
import { APP_VERSION } from '../../constants/app';

/** Menu entries in the admin More stack, excluding the hub and detail routes. */
type AdminMoreMenuRoute = Exclude<
  keyof AdminMoreParamList,
  'More' | 'OrderDetails'
>;

const More: React.FC = () => {
  const { colors, isDark, toggleTheme, darkModeEnabled } = useTheme();
  const { logout } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AdminMoreParamList>>();
  const [logoutVisible, setLogoutVisible] = useState(false);

  const menuItems: {
    icon: IconName;
    title: string;
    subtitle: string;
    screen: AdminMoreMenuRoute;
  }[] = [
    { icon: 'customers-outline', title: 'Customers', subtitle: 'Manage customer accounts', screen: 'Customers' },
    { icon: 'receipt', title: 'Invoices', subtitle: 'Billing and invoices', screen: 'Invoices' },
    { icon: 'expenses', title: 'Expenses', subtitle: 'Track business expenses', screen: 'Expenses' },
    { icon: 'documents', title: 'Documents', subtitle: 'Document management', screen: 'Documents' },
    { icon: 'time', title: 'Document Expiry', subtitle: 'UAE papers & compliance alerts', screen: 'AdminDocumentExpiry' },
    { icon: 'support', title: 'Support', subtitle: 'Help and support', screen: 'Support' },
    { icon: 'ai', title: 'AI Assistant', subtitle: 'Smart logistics assistant', screen: 'AIAssistant' },
    { icon: 'settings-outline', title: 'Settings', subtitle: 'App configuration', screen: 'Settings' },
    { icon: 'profile-outline', title: 'Profile', subtitle: 'Account settings', screen: 'Profile' },
  ];

  const handleMenuPress = (screen: AdminMoreMenuRoute) => {
    navigation.navigate(screen);
  };

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { backgroundColor: colors.surface }]}>
          <Logo size="sm" />
          <Text style={[styles.headerTitle, { color: colors.text }]}>More Options</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            Access additional admin features
          </Text>
        </View>

        <View style={styles.menuSection}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.menuItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => handleMenuPress(item.screen)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={item.title}
            >
              <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}15` }]}>
                <Icon name={item.icon} size={20} color={colors.primary} />
              </View>
              <View style={styles.menuItemContent}>
                <Text style={[styles.menuItemTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.menuItemSubtitle, { color: colors.textSecondary }]}>
                  {item.subtitle}
                </Text>
              </View>
              <Icon name="forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Theme Toggle - hidden while dark mode is disabled in this build. */}
        {darkModeEnabled && (
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={toggleTheme}
              activeOpacity={0.7}
            >
              <View style={[styles.iconWrap, { backgroundColor: `${colors.accent}15` }]}>
                <Icon name={isDark ? 'sunny' : 'moon'} size={20} color={colors.accent} />
              </View>
              <View style={styles.menuItemContent}>
                <Text style={[styles.menuItemTitle, { color: colors.text }]}>
                  {isDark ? 'Light Mode' : 'Dark Mode'}
                </Text>
                <Text style={[styles.menuItemSubtitle, { color: colors.textSecondary }]}>
                  Toggle app theme
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={[styles.logoutButton, { backgroundColor: colors.error }]}
          onPress={() => setLogoutVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <Icon name="logout" size={18} color="#FFFFFF" />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>

        <Text style={[styles.footer, { color: colors.textMuted }]}>
          NFGT Admin Panel · v{APP_VERSION}
        </Text>
      </ScrollView>

      <ConfirmModal
        visible={logoutVisible}
        title="Log out?"
        message="You will need to sign in again to manage operations."
        confirmText="Logout"
        onConfirm={logout}
        onCancel={() => setLogoutVisible(false)}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 4,
    marginTop: 12,
  },
  headerSubtitle: {
    fontSize: 14,
  },
  menuSection: {
    paddingHorizontal: 16,
  },
  section: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  menuItemSubtitle: {
    fontSize: 13,
  },
  logoutButton: {
    margin: 16,
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    fontSize: 12,
    textAlign: 'center',
    margin: 16,
    marginBottom: 24,
  },
});

export default More;