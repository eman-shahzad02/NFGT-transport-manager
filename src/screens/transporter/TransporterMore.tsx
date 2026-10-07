import React, { useCallback, useState } from 'react';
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
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  TransporterStackParamList,
  TransporterStackRouteName,
  TransporterTabParamList,
  TransporterTabRouteName,
} from '../../types/navigation';
import { loadTransporterSnapshot, TransporterSnapshot } from '../../services/transporterService';
import { getTransporterType } from '../../services/transporterTypeService';
import { TransporterType } from '../../types/user';
import Icon, { IconName } from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import { Avatar, formatMoney } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type MoreProps = CompositeScreenProps<
  BottomTabScreenProps<TransporterTabParamList, 'TMore'>,
  NativeStackScreenProps<TransporterStackParamList>
>;

/** Root-stack routes a More link can push. */
type MoreStackRoute = Extract<
  TransporterStackRouteName,
  | 'TransporterMyBids'
  | 'TransporterBookmarks'
  | 'TransporterDrivers'
  | 'TransporterEarnings'
  | 'TransporterTracking'
  | 'TransporterCompliance'
  | 'TransporterNotifications'
  | 'TransporterPayments'
  | 'TransporterTrips'
  | 'TransporterProfile'
  | 'TransporterRatings'
  | 'TransporterReverseLoads'
  | 'TransporterSettings'
  | 'TransporterSupport'
  | 'Language'
>;

/** Tab routes a More link can switch to. */
type MoreTabRoute = Extract<TransporterTabRouteName, 'TMyTruck'>;

interface MoreLink {
  key: string;
  label: string;
  sub: string;
  icon: IconName;
  /** A stack route pushes a screen; the one tab route switches tab. */
  route: MoreStackRoute | MoreTabRoute;
}

/** Sections adapt to the owner type (fleet owners get drivers, individuals get My Truck). */
const buildSections = (type: TransporterType | null): { title: string; links: MoreLink[] }[] => [
  {
    title: 'Marketplace',
    links: [
      {
        key: 'bids',
        label: 'My Bids',
        sub: 'Quotations on marketplace loads',
        icon: 'note',
        route: 'TransporterMyBids',
      },
      {
        key: 'bm',
        label: 'Bookmarked Loads',
        sub: 'Your saved shortlist',
        icon: 'bookmark',
        route: 'TransporterBookmarks',
      },
    ],
  },
  {
    title: 'Operations',
    links: [
      {
        key: 'reverse',
        label: 'Reverse Loads',
        sub: 'Return-leg freight from cities you delivered into',
        icon: 'route',
        route: 'TransporterReverseLoads',
      },
      {
        key: 'track',
        label: 'Truck Tracking',
        sub: 'Live route and trip monitoring',
        icon: 'map',
        route: 'TransporterTracking',
      },
      {
        key: 'trips',
        label: 'Trips',
        sub: 'Upcoming, running and completed trips',
        icon: 'route',
        route: 'TransporterTrips',
      },
      ...(type === 'individual'
        ? [
            {
              key: 'mytruck',
              label: 'My Truck',
              sub: 'Your vehicle, papers and status',
              icon: 'vehicle' as IconName,
              route: 'TMyTruck' as const,
            },
          ]
        : [
            {
              key: 'drivers',
              label: 'Driver Management',
              sub: 'Add, edit and assign drivers',
              icon: 'driver' as IconName,
              route: 'TransporterDrivers' as const,
            },
          ]),
    ],
  },
  {
    title: 'Finance',
    links: [
      {
        key: 'fin',
        label: 'Earnings',
        sub: 'Ledger, settlements and trends',
        icon: 'earnings',
        route: 'TransporterEarnings',
      },
      {
        key: 'pay',
        label: 'Payments',
        sub: 'Advance, final and overdue payments',
        icon: 'wallet',
        route: 'TransporterPayments',
      },
    ],
  },
  {
    title: 'Account',
    links: [
      {
        key: 'docs',
        label: 'Documents & Compliance',
        sub: 'Trade license, vehicle and driver papers',
        icon: 'documents',
        route: 'TransporterCompliance',
      },
      {
        key: 'alerts',
        label: 'Alerts',
        sub: 'Bid results, orders, payments, expiry notices',
        icon: 'notifications',
        route: 'TransporterNotifications',
      },
      {
        key: 'ratings',
        label: 'Ratings',
        sub: 'Customer scores, breakdown and comments',
        icon: 'star',
        route: 'TransporterRatings',
      },
      {
        key: 'profile',
        label: 'Profile',
        sub: 'Owner, business and contact details',
        icon: 'profile',
        route: 'TransporterProfile',
      },
      {
        key: 'language',
        label: 'Language',
        sub: 'Choose your app language',
        icon: 'language',
        route: 'Language',
      },
      {
        key: 'settings',
        label: 'Settings',
        sub: 'Notifications, appearance and owner type',
        icon: 'settings',
        route: 'TransporterSettings',
      },
      {
        key: 'support',
        label: 'Help Center & Support',
        sub: 'FAQs and support tickets',
        icon: 'support',
        route: 'TransporterSupport',
      },
    ],
  },
];

const TransporterMore: React.FC<MoreProps> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { colors, isDark, toggleTheme, darkModeEnabled } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [ownerType, setOwnerType] = useState<TransporterType | null>(null);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [snap, type] = await Promise.all([
        loadTransporterSnapshot(user),
        getTransporterType(user),
      ]);
      setSnapshot(snap);
      setOwnerType(type);
    } catch (e) {
      console.error('Error loading more screen:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const profile = snapshot?.profile;
  const name = profile?.name ?? user?.name ?? 'Fleet Owner';
  const pendingEarnings = snapshot
    ? snapshot.orders
        .filter(o => o.status !== 'cancelled' && o.paymentStatus !== 'paid')
        .reduce((s, o) => s + o.amount * 0.65, 0)
    : 0;

  if (loading || !snapshot) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title={t('transporterMore.more')} subtitle={t('transporterMore.subtitle')} />
        <LoadingState />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title={t('transporterMore.more')} subtitle={t('transporterMore.subtitle')} />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Company profile card (real data) */}
        <TouchableOpacity
          style={[
            styles.profileCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('TransporterProfile')}
        >
          <Avatar name={name} size={52} uri={undefined} />
          <View style={styles.profileMain}>
            <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
              {name}
            </Text>
            <Text
              style={[styles.profileEmail, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {profile?.city ? `${profile.city} · ` : ''}
              {user?.email ?? profile?.email ?? ''}
            </Text>
            <View
              style={[styles.roleChip, { backgroundColor: `${colors.roleTransporter}1A` }]}
            >
              <Text style={[styles.roleChipText, { color: colors.roleTransporter }]}>
                {t('transporterMore.transporter')}
              </Text>
            </View>
          </View>
          <Icon name="chevron-right" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Pending collections highlight */}
        <View
          style={[
            styles.earningCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.earningRow}>
            <Icon name="wallet" size={18} color={colors.accent} />
            <Text style={[styles.earningLabel, { color: colors.textSecondary }]}>
              {t('transporterMore.pendingCollections')}
            </Text>
            <Text style={[styles.earningValue, { color: colors.text }]}>
              {formatMoney(pendingEarnings)}
            </Text>
          </View>
          <Text style={[styles.earningNote, { color: colors.textMuted }]}>
            {t('transporterMore.pendingCollectionsNote')}
          </Text>
        </View>

        {buildSections(ownerType).map(section => (
          <View key={section.title}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {section.title}
            </Text>
            <View
              style={[
                styles.linkCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {section.links.map((link, idx) => (
                <TouchableOpacity
                  key={link.key}
                  style={[
                    styles.linkRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  ]}
                  activeOpacity={0.7}
                  onPress={() => {
                    // The single tab route and the stack routes need separate
                    // calls: one navigate() cannot take a union spanning two
                    // navigators without a cast.
                    if (link.route === 'TMyTruck') {
                      navigation.navigate('TMyTruck');
                      return;
                    }
                    navigation.navigate(link.route);
                  }}
                >
                  <View
                    style={[
                      styles.linkIconWrap,
                      { backgroundColor: `${colors.accent}1A` },
                    ]}
                  >
                    <Icon name={link.icon} size={17} color={colors.accent} />
                  </View>
                  <View style={styles.linkMain}>
                    <Text style={[styles.linkLabel, { color: colors.text }]}>
                      {link.label}
                    </Text>
                    <Text
                      style={[styles.linkSub, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {link.sub}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        {/* Appearance - the dark mode switch is hidden while dark mode is off. */}
        {darkModeEnabled && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('transporterMore.appearance')}</Text>
            <View
              style={[
                styles.linkCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.linkRow, { borderBottomWidth: 0 }]}>
                <View
                  style={[styles.linkIconWrap, { backgroundColor: `${colors.accent}1A` }]}
                >
                  <Icon name={isDark ? 'moon' : 'sunny'} size={17} color={colors.accent} />
                </View>
                <View style={styles.linkMain}>
                  <Text style={[styles.linkLabel, { color: colors.text }]}>{t('transporterMore.darkMode')}</Text>
                  <Text style={[styles.linkSub, { color: colors.textSecondary }]}>
                    {isDark ? t('transporterMore.darkActive') : t('transporterMore.lightActive')}
                  </Text>
                </View>
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ true: colors.accent, false: colors.border }}
                />
              </View>
            </View>
          </>
        )}

        {/* Support */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('transporterMore.support')}</Text>
        <View
          style={[
            styles.linkCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.linkRow, { borderBottomWidth: 0 }]}>
            <View
              style={[styles.linkIconWrap, { backgroundColor: `${colors.accent}1A` }]}
            >
              <Icon name="support" size={17} color={colors.accent} />
            </View>
            <View style={styles.linkMain}>
              <Text style={[styles.linkLabel, { color: colors.text }]}>
                Help & Support
              </Text>
              <Text style={[styles.linkSub, { color: colors.textSecondary }]}>
                support@nfgt.ae · Mon–Sat, 9am–6pm
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.logoutButton, { borderColor: colors.error }]}
          onPress={() => setLogoutVisible(true)}
        >
          <Icon name="logout" size={17} color={colors.error} />
          <Text style={[styles.logoutText, { color: colors.error }]}>{t('transporterMore.logOut')}</Text>
        </TouchableOpacity>

        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          NFGT Fleet Partner · v1.0.0
        </Text>
      </ScrollView>

      <ConfirmModal
        visible={logoutVisible}
        title={t('transporterMore.logOutTitle')}
        message={t('transporterMore.logOutMessage')}
        confirmText={t('transporterMore.logOut')}
        onConfirm={logout}
        onCancel={() => setLogoutVisible(false)}
      />
    </View>
  );
};

export default TransporterMore;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingBottom: 24,
    ...SCREEN_WIDTH,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    marginTop: 12,
    marginHorizontal: 16,
  },
  profileMain: { flex: 1 },
  profileName: { fontSize: 16.5, fontWeight: '800' },
  profileEmail: { fontSize: 12.5, marginTop: 2 },
  roleChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  roleChipText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  earningCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    marginTop: 12,
    marginHorizontal: 16,
  },
  earningRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  earningLabel: { fontSize: 12.5, flex: 1 },
  earningValue: { fontSize: 15.5, fontWeight: '800' },
  earningNote: { fontSize: 10.5, marginTop: 5 },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 18,
    marginBottom: 8,
    marginHorizontal: 18,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  linkCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    paddingHorizontal: 14,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  linkIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkMain: { flex: 1 },
  linkLabel: { fontSize: 14, fontWeight: '600' },
  linkSub: { fontSize: 11.5, marginTop: 1 },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 13,
    marginHorizontal: 16,
    marginTop: 22,
  },
  logoutText: { fontSize: 15, fontWeight: '700' },
  footerNote: {
    fontSize: 10.5,
    textAlign: 'center',
    letterSpacing: 0.4,
    marginTop: 16,
  },
});
