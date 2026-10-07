import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
} from 'react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  DriverStackParamList,
  DriverTabParamList,
} from '../../types/navigation';
import { loadDriverSnapshot } from '../../services/driverService';
import Icon from '../../components/Icon';
import ConfirmModal from '../../components/ui/ConfirmModal';
import {
  Avatar,
  DriverScreenHeader,
  formatMoney,
} from './driverWidgets';
import { APP_VERSION } from '../../constants/app';
import { useLanguage } from '../../contexts/LanguageContext';
import { getLanguageDefinition } from '../../i18n';

type AccountProps = CompositeScreenProps<
  BottomTabScreenProps<DriverTabParamList, 'DriverAccount'>,
  NativeStackScreenProps<DriverStackParamList>
>;

interface AccountInfo {
  name: string;
  email: string;
  phone: string;
  license: string;
  address: string;
  rating: number | null;
  photoUri: string | null;
  vehicleNumber: string;
  completedTrips: number;
  monthEarnings: number;
}

const LINKS: {
  key: string;
  label: string;
  sub: string;
  icon:
    | 'edit'
    | 'documents'
    | 'expenses'
    | 'history'
    | 'loads'
    | 'notifications-outline'
    | 'support';
  route:
    | 'DriverEditProfile'
    | 'DriverDocuments'
    | 'DriverExpenses'
    | 'DriverTripHistory'
    | 'DriverJobs'
    | 'DriverNotifications'
    | 'DriverSupport';
}[] = [
  {
    key: 'profile',
    label: 'Edit Profile',
    sub: 'Name, phone & photo',
    icon: 'edit',
    route: 'DriverEditProfile',
  },
  {
    key: 'docs',
    label: 'My Documents',
    sub: 'License, papers & ID',
    icon: 'documents',
    route: 'DriverDocuments',
  },
  {
    key: 'expenses',
    label: 'Expense Claims',
    sub: 'Fuel, tolls & maintenance',
    icon: 'expenses',
    route: 'DriverExpenses',
  },
  {
    key: 'trips',
    label: 'Trip History',
    sub: 'Completed deliveries',
    icon: 'history',
    route: 'DriverTripHistory',
  },
  {
    key: 'jobs',
    label: 'Jobs',
    sub: 'Assignments & open board',
    icon: 'loads',
    route: 'DriverJobs',
  },
  {
    key: 'notifications',
    label: 'Notifications',
    sub: 'In-app alerts from operations',
    icon: 'notifications-outline',
    route: 'DriverNotifications',
  },
  {
    key: 'support',
    label: 'Support',
    sub: 'Help centre & tickets',
    icon: 'support',
    route: 'DriverSupport',
  },
];

const DriverAccount: React.FC<AccountProps> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { colors, isDark, toggleTheme, darkModeEnabled } = useTheme();
  const { language, t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<AccountInfo | null>(null);
  const [logoutVisible, setLogoutVisible] = useState(false);

  // Current language shown in the Settings row (native script + flag).
  const languageDefinition = getLanguageDefinition(language);
  const currentLanguageName = languageDefinition?.nativeName ?? 'English';
  const currentFlag = languageDefinition?.flag ?? '🇬🇧';

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snapshot = await loadDriverSnapshot(user);
      const ledger = snapshot.trips.filter(t => t.status === 'completed');
      const monthPrefix = new Date().toISOString().slice(0, 7);
      const monthEarnings = ledger
        .filter(
          t =>
            (t.completedAt ?? t.updatedAt ?? '').startsWith(monthPrefix)
        )
        .reduce((sum, t) => sum + (t.driverEarnings ?? 0), 0);

      setInfo({
        name: snapshot.driver?.name ?? user.name,
        email: user.email,
        phone: snapshot.driver?.phone ?? '-',
        license: snapshot.driver?.license ?? '-',
        address: snapshot.driver?.address ?? '',
        rating: snapshot.driver?.rating ?? null,
        photoUri: snapshot.driver?.photoUri ?? null,
        vehicleNumber: snapshot.vehicle?.number ?? '-',
        completedTrips: ledger.length,
        monthEarnings,
      });
    } catch (error) {
      console.error('Error loading account:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader title={t('driverAccount.more')} subtitle={t('driverAccount.subtitle')} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile card */}
        <View
          style={[
            styles.profileCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Avatar uri={info?.photoUri} name={info?.name ?? user?.name ?? 'DR'} size={58} />
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
              {info?.name ?? user?.name ?? t('driverAccount.driver')}
            </Text>
            <Text style={[styles.profileEmail, { color: colors.textSecondary }]} numberOfLines={1}>
              {user?.email}
            </Text>
            <View style={[styles.roleChip, { backgroundColor: `${colors.accent}1A` }]}>
              <Text style={[styles.roleChipText, { color: colors.accent }]}>{t('driverAccount.driver').toUpperCase()}</Text>
            </View>
          </View>
          {info?.rating != null && (
            <View style={styles.ratingWrap}>
              <Icon name="star" size={16} color={colors.warning} />
              <Text style={[styles.ratingText, { color: colors.text }]}>
                {info.rating.toFixed(1)}
              </Text>
            </View>
          )}
        </View>

        {/* Snapshot stats */}
        {!loading && info && (
          <View
            style={[
              styles.statsCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.statCell}>
              <Icon name="trips" size={17} color={colors.primary} />
              <Text style={[styles.statValue, { color: colors.text }]}>
                {info.completedTrips}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                {t('driverAccount.completedTrips')}
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statCell}>
              <Icon name="earnings" size={17} color={colors.secondary} />
              <Text style={[styles.statValue, { color: colors.text }]}>
                {formatMoney(info.monthEarnings)}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                {t('driverAccount.thisMonth')}
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statCell}>
              <Icon name="vehicle" size={17} color={colors.info} />
              <Text style={[styles.statValue, { color: colors.text }]}>
                {info.vehicleNumber}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                {t('driverAccount.vehicle')}
              </Text>
            </View>
          </View>
        )}

        {/* Links */}
        <View style={[styles.linkCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {LINKS.map(link => (
            <TouchableOpacity
              key={link.key}
              style={styles.linkRow}
              onPress={() => navigation.navigate(link.route)}
              accessibilityRole="button"
              accessibilityLabel={link.label}
            >
              <Icon name={link.icon} size={19} color={colors.primary} />
              <View style={styles.flex1}>
                <Text style={[styles.linkLabel, { color: colors.text }]}>{link.label}</Text>
                <Text style={[styles.linkSub, { color: colors.textSecondary }]}>
                  {link.sub}
                </Text>
              </View>
              <Icon name="forward" size={17} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Settings */}
        <View style={[styles.linkCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {/* Language selector — shared across all four panels. */}
          <TouchableOpacity
            style={styles.linkRow}
            onPress={() => navigation.navigate('Language')}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${t('driverAccount.language')}, ${currentLanguageName}`}
          >
            <Icon name="language" size={19} color={colors.primary} />
            <Text style={[styles.linkLabel, { color: colors.text, flex: 1 }]}>
              {t('driverAccount.language')}
            </Text>
            <Text style={[styles.linkValue, { color: colors.textSecondary }]}>
              {currentFlag} {currentLanguageName}
            </Text>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
          {/* Dark mode is disabled in this build, so the switch is hidden. */}
          {darkModeEnabled && (
            <View style={[styles.linkRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <Icon name={isDark ? 'moon' : 'sunny'} size={19} color={colors.primary} />
              <Text style={[styles.linkLabel, { color: colors.text, flex: 1 }]}>
                {t('driverAccount.darkMode')}
              </Text>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ true: colors.accent, false: colors.border }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}
          <View style={[styles.linkRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
            <Icon name="phone" size={19} color={colors.primary} />
            <Text style={[styles.linkLabel, { color: colors.text, flex: 1 }]}>{t('driverAccount.phone')}</Text>
            <Text style={[styles.linkValue, { color: colors.textSecondary }]}>
              {info?.phone ?? '-'}
            </Text>
          </View>
          <View style={[styles.linkRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
            <Icon name="driver" size={19} color={colors.primary} />
            <Text style={[styles.linkLabel, { color: colors.text, flex: 1 }]}>{t('driverAccount.license')}</Text>
            <Text style={[styles.linkValue, { color: colors.textSecondary }]}>
              {info?.license ?? '-'}
            </Text>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={[styles.logoutButton, { borderColor: colors.error }]}
          onPress={() => setLogoutVisible(true)}
        >
          <Icon name="logout" size={18} color={colors.error} />
          <Text style={[styles.logoutText, { color: colors.error }]}>{t('driverAccount.logOut')}</Text>
        </TouchableOpacity>

        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          {t('driverAccount.footer')} · v{APP_VERSION}
        </Text>
      </ScrollView>

      <ConfirmModal
        visible={logoutVisible}
        title={t('driverAccount.logOutTitle')}
        message={t('driverAccount.logOutMessage')}
        confirmText={t('driverAccount.logOut')}
        onConfirm={logout}
        onCancel={() => setLogoutVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 32,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginTop: 12,
    marginHorizontal: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
  },
  profileEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  roleChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  roleChipText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  ratingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 15,
    fontWeight: '800',
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statDivider: {
    width: 1,
    marginVertical: 4,
  },
  statValue: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 10.5,
    textAlign: 'center',
  },
  linkCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
  },
  linkLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  linkSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  linkValue: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 14,
    marginHorizontal: 16,
    marginTop: 20,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
  },
  footerNote: {
    fontSize: 10.5,
    textAlign: 'center',
    letterSpacing: 0.4,
    marginTop: 16,
    marginBottom: 8,
  },
});

export default DriverAccount;



