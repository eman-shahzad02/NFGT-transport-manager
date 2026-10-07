import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CompositeScreenProps } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  CustomerStackParamList,
  CustomerTabParamList,
} from '../../types/navigation';
import { Customer } from '../../types/data';
import Icon from '../../components/Icon';
import ConfirmModal from '../../components/ui/ConfirmModal';
import {
  CustomerScreenHeader,
  InfoRow,
  SectionHeader,
} from './customerWidgets';
import { dataRepository } from '../../services/dataRepository';
import { COMPANY_FULL_NAME, COMPANY_SHORT_NAME } from '../../constants/branding';
import { APP_VERSION } from '../../constants/app';
import { useLanguage } from '../../contexts/LanguageContext';
import { getLanguageDefinition } from '../../i18n';

type AccountProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'CustomerAccount'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('');
}

const CustomerAccount: React.FC<AccountProps> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { colors, isDark, toggleTheme, darkModeEnabled } = useTheme();
  const { language, t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  // Current language shown in the Settings row (native script + flag).
  const languageDefinition = getLanguageDefinition(language);
  const currentLanguageName = languageDefinition?.nativeName ?? 'English';
  const currentFlag = languageDefinition?.flag ?? '🇬🇧';

  useEffect(() => {
    let active = true;
    dataRepository
      .getCustomers()
      .then(list => {
        if (!active) return;
        const mine =
          list.find(c => c.id === user?.customerId) ??
          list.find(c => c.name === user?.name) ??
          null;
        setCustomer(mine);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user]);

  // Unread in-app notifications for the Quick Links badge (no push in this release).
  // Reloaded on focus so the badge clears after the notification centre is read.
  const refreshUnread = useCallback(async () => {
    try {
      const all = await dataRepository.getNotifications();
      setUnreadNotifs(
        all.filter(
          n => !n.isRead && (n.userRole === 'customer' || n.userId === user?.id)
        ).length
      );
    } catch {
      // Badge is decorative — a failed count must never block the More hub.
      setUnreadNotifs(0);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      refreshUnread();
    }, [refreshUnread])
  );

  const handleLogout = useCallback(async () => {
    setLogoutVisible(false);
    try {
      // AuthContext clears the session; AppNavigator swaps back to Login.
      await logout();
    } catch (err) {
      console.error('Logout failed', err);
    }
  }, [logout]);

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <CustomerScreenHeader title={t('customerAccount.more')} subtitle={t('customerAccount.subtitle')} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile card */}
        <View style={[styles.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.avatar, { backgroundColor: colors.primaryDark }]}>
            <Text style={styles.avatarText}>{initials(user?.name ?? 'CU')}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
              {customer?.name ?? user?.name ?? t('customerAccount.customer')}
            </Text>
            <Text style={[styles.profileEmail, { color: colors.textSecondary }]} numberOfLines={1}>
              {user?.email}
            </Text>
            <View style={[styles.roleChip, { backgroundColor: `${colors.accent}1A` }]}>
              <Text style={[styles.roleChipText, { color: colors.accent }]}>{t('customerAccount.customer').toUpperCase()}</Text>
            </View>
          </View>
        </View>

        {/* Company / customer info */}
        <SectionHeader title={t('customerAccount.companyInformation')} />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <InfoRow iconName="customers-outline" label={t('customerAccount.company')} value={customer?.name ?? user?.name ?? COMPANY_SHORT_NAME} />
          <InfoRow iconName="profile-outline" label={t('customerAccount.customerId')} value={user?.customerId ?? '—'} />
          <InfoRow iconName="phone" label={t('customerAccount.phone')} value={customer?.phone ?? t('customerAccount.notProvided')} />
          <InfoRow iconName="mail" label={t('customerAccount.email')} value={user?.email ?? '—'} />
          <InfoRow iconName="location" label={t('customerAccount.address')} value={customer?.address ?? t('customerAccount.notProvided')} />
        </View>

        {/* Quick links */}
        <SectionHeader title={t('customerAccount.quickLinks')} />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.docRow}
            onPress={() => navigation.navigate('CustomerNotifications')}
            accessibilityRole="button"
            accessibilityLabel={t('customerAccount.notifications')}
          >
            <Icon name="notifications-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.docLabel, { color: colors.text }]}>{t('customerAccount.notifications')}</Text>
            {unreadNotifs > 0 && (
              <View style={[styles.notifBadge, { backgroundColor: colors.accent }]}>
                <Text style={styles.notifBadgeText}>
                  {unreadNotifs > 9 ? '9+' : unreadNotifs}
                </Text>
              </View>
            )}
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.docRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
            onPress={() => navigation.navigate('CustomerSupport')}
            accessibilityRole="button"
            accessibilityLabel={t('customerAccount.support')}
          >
            <Icon name="support" size={18} color={colors.textSecondary} />
            <Text style={[styles.docLabel, { color: colors.text }]}>{t('customerAccount.support')}</Text>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.docRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
            onPress={() => navigation.navigate('CustomerMyRentals')}
            accessibilityRole="button"
            accessibilityLabel={t('customerAccount.myRentals')}
          >
            <Icon name="crane" size={18} color={colors.textSecondary} />
            <Text style={[styles.docLabel, { color: colors.text }]}>{t('customerAccount.myRentals')}</Text>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.docRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
            onPress={() => navigation.navigate('CustomerEquipmentCatalog')}
            accessibilityRole="button"
            accessibilityLabel={t('customerAccount.equipmentRental')}
          >
            <Icon name="forklift" size={18} color={colors.textSecondary} />
            <Text style={[styles.docLabel, { color: colors.text }]}>{t('customerAccount.equipmentRental')}</Text>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.docRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
            onPress={() => navigation.navigate('CustomerRFQList')}
            accessibilityRole="button"
            accessibilityLabel={t('customerAccount.myQuotations')}
          >
            <Icon name="quotation" size={18} color={colors.textSecondary} />
            <Text style={[styles.docLabel, { color: colors.text }]}>{t('customerAccount.myQuotations')}</Text>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Documents */}
        <SectionHeader title={t('customerAccount.documents')} />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <DocRow label={t('customerAccount.tradeLicense')} note={t('customerAccount.uploadComingSoon')} />
          <DocRow label={t('customerAccount.vatCertificate')} note={t('customerAccount.uploadComingSoon')} />
        </View>

        {/* Notifications */}
        <SectionHeader title={t('customerAccount.notifications')} />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ToggleRow
            label={t('customerAccount.shipmentUpdates')}
            value={pushEnabled}
            onChange={setPushEnabled}
            trackColor={colors.primary}
          />
          <ToggleRow
            label={t('customerAccount.emailSummaries')}
            value={emailEnabled}
            onChange={setEmailEnabled}
            trackColor={colors.primary}
          />
        </View>

        {/* Settings */}
        <SectionHeader title={t('customerAccount.settings')} />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {/* Language selector — shared across all four panels. */}
          <TouchableOpacity
            style={styles.docRow}
            onPress={() => navigation.navigate('Language')}
            accessibilityRole="button"
            accessibilityLabel={`${t('settings.language')}, ${currentLanguageName}`}
          >
            <Icon name="language" size={18} color={colors.textSecondary} />
            <Text style={[styles.docLabel, { color: colors.text }]}>{t('settings.language')}</Text>
            <Text style={[styles.docValue, { color: colors.textSecondary }]}>
              {currentFlag} {currentLanguageName}
            </Text>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
          {/* Dark mode is disabled in this build, so the switch is hidden. */}
          {darkModeEnabled && (
            <View style={styles.toggleRow}>
              <Icon name={isDark ? 'moon' : 'sunny'} size={18} color={colors.textSecondary} />
              <Text style={[styles.toggleLabel, { color: colors.text }]}>{t('customerAccount.darkMode')}</Text>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ true: colors.primary, false: colors.border }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}
          <InfoRow iconName="info" label={t('customerAccount.appVersion')} value={`v${APP_VERSION}`} />
          <InfoRow
            iconName="documents"
            label={t('customerAccount.operatedBy')}
            value={COMPANY_FULL_NAME.length > 26 ? COMPANY_SHORT_NAME : COMPANY_FULL_NAME}
          />
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={[styles.logoutButton, { borderColor: colors.error }]}
          onPress={() => setLogoutVisible(true)}
          activeOpacity={0.8}
        >
          <Icon name="logout" size={19} color={colors.error} />
          <Text style={[styles.logoutText, { color: colors.error }]}>{t('customerAccount.logOut')}</Text>
        </TouchableOpacity>

        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          {COMPANY_FULL_NAME}
        </Text>
      </ScrollView>

      <ConfirmModal
        visible={logoutVisible}
        title={t('customerAccount.logOutTitle')}
        message={t('customerAccount.logOutMessage')}
        confirmText={t('customerAccount.logOut')}
        cancelText={t('cancel')}
        type="danger"
        onConfirm={handleLogout}
        onCancel={() => setLogoutVisible(false)}
      />
    </View>
  );
};

/* ------------------------------------------------------------------ */

const DocRow: React.FC<{ label: string; note: string }> = ({ label, note }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.docRow}>
      <Icon name="documents" size={18} color={colors.textSecondary} />
      <Text style={[styles.docLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.docNote, { color: colors.textSecondary }]}>{note}</Text>
    </View>
  );
};

const ToggleRow: React.FC<{
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  trackColor: string;
}> = ({ label, value, onChange, trackColor }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.toggleRow}>
      <Icon name="notifications-outline" size={18} color={colors.textSecondary} />
      <Text style={[styles.toggleLabel, { color: colors.text }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: trackColor, false: colors.border }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 40,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    marginTop: 16,
    marginHorizontal: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 16,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
  },
  profileEmail: {
    fontSize: 14,
    marginTop: 4,
  },
  roleChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 8,
  },
  roleChipText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    minHeight: 48,
  },
  notifBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    marginRight: 8,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  docLabel: {
    flex: 1,
    fontSize: 15,
    marginLeft: 14,
  },
  /** Right-hand value text on a settings/doc row (e.g. current language). */
  docValue: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 8,
  },
  docNote: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  toggleLabel: {
    flex: 1,
    fontSize: 15,
    marginLeft: 14,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 2,
    borderRadius: 14,
    paddingVertical: 16,
    marginHorizontal: 16,
    marginTop: 24,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '700',
  },
  footerNote: {
    fontSize: 11,
    textAlign: 'center',
    letterSpacing: 0.5,
    marginTop: 20,
    marginBottom: 12,
  },
});

export default CustomerAccount;