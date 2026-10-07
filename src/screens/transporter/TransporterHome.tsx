import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import type { TranslationKey } from '../../i18n';
import {
  TransporterStackParamList,
  TransporterStackRouteName,
  TransporterTabParamList,
  TransporterTabRouteName,
} from '../../types/navigation';
import { Order, Notification } from '../../types/data';
import {
  buildCompliance,
  buildLedger,
  complianceSummary,
  computeStats,
  filterByRange,
  findReverseLoads,
  loadTransporterNotifications,
  loadTransporterSnapshot,
  nextStepFor,
  advanceMyOrderStep,
  sumEarnings,
  TransporterSnapshot,
  TransporterStats,
  unreadNotificationCount,
} from '../../services/transporterService';
import { getTransporterType } from '../../services/transporterTypeService';
import { TransporterType } from '../../types/user';
import { aiSuggestionService, AISuggestion } from '../../services/aiSuggestions';
import { dataRepository } from '../../services/dataRepository';
import Icon, { IconName } from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import AlertBanner from '../../components/ui/AlertBanner';
import ConfirmModal from '../../components/ui/ConfirmModal';
import EmptyState from '../../components/ui/EmptyState';
import { timeAgo } from '../../components/ui/ActivityFeed';
import StatusBadge from '../../components/ui/StatusBadge';
import { effectiveWorkflowStatus } from '../../services/driverService';
import { formatMoney } from '../driver/driverWidgets';
import { Layout } from '../../theme/theme';
import Logo from '../../components/brand/Logo';
import { SCREEN_WIDTH, ReverseLoadCard } from './transporterWidgets';
import { EDDBadge } from '../../components/ui/EddBadge';
import { calculateEDD, formatVariance } from '../../utils/eta';

type HomeProps = CompositeScreenProps<
  BottomTabScreenProps<TransporterTabParamList, 'THome'>,
  NativeStackScreenProps<TransporterStackParamList, 'TransporterTabs'>
>;

/** Tab routes a Home quick action can switch to. */
type QuickActionTabRoute = Extract<
  TransporterTabRouteName,
  'TLoads' | 'TOrders' | 'TFleet'
>;

/** Root-stack routes a Home quick action can push. */
type QuickActionStackRoute = Extract<
  TransporterStackRouteName,
  | 'TransporterMyBids'
  | 'TransporterBookmarks'
  | 'TransporterDrivers'
  | 'TransporterEarnings'
  | 'TransporterNotifications'
  | 'TransporterCompliance'
  | 'TransporterReverseLoads'
>;

/** Quick actions rendered 4-per-row, wrapping responsively on any width. */
const QUICK_ACTIONS: {
  key: string;
  labelKey: TranslationKey;
  icon: IconName;
  /** Tab route (switch tab) or root-stack route (push a screen). */
  route: QuickActionTabRoute | QuickActionStackRoute;
  /** Set when the action opens a root-stack screen directly. */
  fleetScreen?: 'TransporterTracking';
  /** Shown only for Multiple Fleet (fleet company) owners. */
  fleetOnly?: boolean;
}[] = [
  { key: 'loads', labelKey: 'dashboard.findLoads', icon: 'loads', route: 'TLoads' },
  { key: 'bids', labelKey: 'transporter.myBids', icon: 'note', route: 'TransporterMyBids' },
  { key: 'bm', labelKey: 'dashboard.bookmarks', icon: 'bookmark', route: 'TransporterBookmarks' },
  { key: 'fleet', labelKey: 'dashboard.myFleet', icon: 'fleet', route: 'TFleet' },
  {
    key: 'drivers',
    labelKey: 'dashboard.drivers',
    icon: 'driver',
    route: 'TransporterDrivers',
    fleetOnly: true,
  },
  {
    key: 'track',
    labelKey: 'dashboard.truckTracking',
    icon: 'tracking',
    route: 'TFleet',
    fleetScreen: 'TransporterTracking',
  },
  { key: 'orders', labelKey: 'dashboard.orders', icon: 'orders', route: 'TOrders' },
  {
    key: 'earn',
    labelKey: 'dashboard.earnings',
    icon: 'earnings',
    route: 'TransporterEarnings',
  },
  {
    key: 'alerts',
    labelKey: 'dashboard.alerts',
    icon: 'notifications',
    route: 'TransporterNotifications',
  },
  {
    key: 'docs',
    labelKey: 'dashboard.documents',
    icon: 'documents',
    route: 'TransporterCompliance',
  },
];

const TAB_FILTERS = [
  { key: 'actions', label: 'Actions' },
  { key: 'alerts', label: 'Alerts' },
] as const;
type HomeTab = (typeof TAB_FILTERS)[number]['key'];

const TransporterHome: React.FC<HomeProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [stats, setStats] = useState<TransporterStats | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [complianceItems, setComplianceItems] = useState<
    ReturnType<typeof buildCompliance>
  >([]);
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [ownerType, setOwnerType] = useState<TransporterType | null>(null);
  const [tab, setTab] = useState<HomeTab>('actions');
  const [stepOrder, setStepOrder] = useState<Order | null>(null);
  const [advancing, setAdvancing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setError('');
      const snap = await loadTransporterSnapshot(user);
      const [docs, notifs, tips, type] = await Promise.all([
        dataRepository.getDocuments(),
        loadTransporterNotifications(user),
        aiSuggestionService.generateSuggestions(
          'transporter',
          user.id,
          user.transporterId
        ),
        getTransporterType(user),
      ]);
      setSnapshot(snap);
      setStats(computeStats(snap));
      setNotifications(notifs);
      setSuggestions(tips);
      setOwnerType(type);
      setComplianceItems(buildCompliance(snap, docs));
    } catch (e) {
      console.error('Error loading transporter home:', e);
      setError('Something went wrong while loading your fleet overview.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const activeOrders = useMemo(
    () =>
      (snapshot?.orders ?? [])
        .filter(o => o.status !== 'completed' && o.status !== 'cancelled')
        .sort((a, b) => {
          const rank = (o: Order) =>
            o.status === 'in-transit' ? 0 : o.vehicleNumber ? 1 : 2;
          return rank(a) - rank(b);
        }),
    [snapshot]
  );

  /**
   * Return-leg opportunities: `Available` marketplace loads whose origin matches
   * a city one of MY orders delivered into, so a truck can take freight back
   * instead of running empty. Matching rules live in `findReverseLoads` and are
   * intentionally unchanged — this only surfaces the result.
   */
  const reverseLoads = useMemo(() => {
    if (!snapshot) return [];
    return findReverseLoads(snapshot.loads, snapshot.orders);
  }, [snapshot]);

  const tripFor = useCallback(
    (o: Order) => snapshot?.trips.find(t => t.orderId === o.id) ?? null,
    [snapshot]
  );

  /** Pending work items: bids awaiting response + orders needing assignment/step. */
  const pendingActions = useMemo(() => {
    if (!snapshot) return { bids: [], assign: [], steps: [] as Order[] };
    const bids = snapshot.bids.filter(b => b.status === 'pending');
    const assign = activeOrders.filter(o => !o.vehicleNumber);
    const steps = activeOrders.filter(o => !!o.vehicleNumber && !!nextStepFor(o));
    return { bids, assign, steps };
  }, [snapshot, activeOrders]);

  const actionCount =
    pendingActions.bids.length +
    pendingActions.assign.length +
    pendingActions.steps.length;

  /** Real earnings for Today / Last 7 days / Current month (completed trips). */
  const earningsSummary = useMemo(() => {
    if (!snapshot) return null;
    const ledger = buildLedger(snapshot.orders, snapshot.trips);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const today = sumEarnings(
      ledger.filter(e => e.at !== null && e.at.getTime() >= startOfToday.getTime())
    );
    return {
      today,
      week: sumEarnings(filterByRange(ledger, 'week')),
      month: sumEarnings(filterByRange(ledger, 'month')),
    };
  }, [snapshot]);

  /** Fleet overview cells for Multiple Fleet owners (real snapshot data). */
  const fleetOverview = useMemo(() => {
    if (!snapshot || ownerType !== 'fleet') return null;
    return {
      trucks: snapshot.vehicles.length,
      onTrip: stats?.onTripPlates.length ?? 0,
      drivers: snapshot.drivers.length,
    };
  }, [snapshot, ownerType, stats]);

  const visibleQuickActions = useMemo(
    () => QUICK_ACTIONS.filter(a => !a.fleetOnly || ownerType === 'fleet'),
    [ownerType]
  );

  const handleQuickAction = (action: (typeof QUICK_ACTIONS)[number]) => {
    // Individual owners keep their single truck under the "Fleet" tab backed
    // by TMyTruck; fleet owners use the TFleet tab.
    if (action.route === 'TFleet' && ownerType === 'individual') {
      navigation.navigate('TMyTruck');
      return;
    }
    // Tracking is a single root-stack screen, so both owner types reach the
    // same canonical registration instead of a per-tab duplicate.
    if (action.fleetScreen) {
      navigation.navigate(action.fleetScreen);
      return;
    }
    // Tab routes and stack routes need separate calls: a single navigate()
    // cannot accept a union that spans two navigators without a cast.
    if (
      action.route === 'TLoads' ||
      action.route === 'TOrders' ||
      action.route === 'TFleet'
    ) {
      navigation.navigate(action.route);
      return;
    }
    navigation.navigate(action.route);
  };

  const handleAdvance = async () => {
    const order = stepOrder;
    if (!order || !user) return;
    const step = nextStepFor(order);
    if (!step) return;
    setAdvancing(true);
    try {
      await advanceMyOrderStep(order, step);
      setStepOrder(null);
      await load();
    } catch (e) {
      console.error('Failed to advance order:', e);
    } finally {
      setAdvancing(false);
    }
  };

  const unread = unreadNotificationCount(notifications);
  const compliance = complianceSummary(complianceItems);
  const headline = compliance.headline;

  if (loading && !snapshot) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.topBar,
            {
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              paddingTop: insets.top + 8,
            },
          ]}
        >
          <Logo size="sm" />
        </View>
        <LoadingState message={t('dashboard.loadingFleet')} />
      </View>
    );
  }

  const name = snapshot?.profile?.name ?? user?.name ?? 'Fleet Owner';

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      {/* Branded header with notification bell + unread badge */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: insets.top + 8,
          },
        ]}
      >
        <View style={styles.topRow}>
          <View style={styles.flex1}>
            <Logo size="sm" />
          </View>
          <TouchableOpacity
            style={[styles.bellBtn, { backgroundColor: colors.background }]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => navigation.navigate('TransporterNotifications')}
          >
            <Icon
              name={unread > 0 ? 'notifications' : 'notifications-outline'}
              size={21}
              color={unread > 0 ? colors.accent : colors.textSecondary}
            />
            {unread > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.error }]}>
                <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {error ? (
        <View style={styles.errorWrap}>
          <Icon name="warning" size={22} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
          <TouchableOpacity
            style={[styles.retryBtn, { backgroundColor: colors.accent }]}
            onPress={() => {
              setLoading(true);
              load();
            }}
          >
            <Text style={styles.retryText}>{t('dashboard.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Greeting */}
          <View style={styles.greetingRow}>
            <View style={styles.flex1}>
              <Text style={[styles.greetingHi, { color: colors.textMuted }]}>
                {t('dashboard.welcomeBack')}
              </Text>
              <Text style={[styles.greetingName, { color: colors.text }]} numberOfLines={1}>
                {name}
              </Text>
            </View>
            {stats && stats.runningTrips > 0 && (
              <TouchableOpacity
                style={[styles.trackBtn, { backgroundColor: colors.accent }]}
                onPress={() => navigation.navigate('TransporterTracking')}
              >
                <Icon name="tracking" size={14} color="#FFFFFF" />
                <Text style={styles.trackBtnText}>
                  {stats.runningTrips} on the move
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Operational stats (real snapshot data) */}
          {stats && (
            <View style={styles.statsGrid}>
              <TouchableOpacity
                style={[
                  styles.statCell,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('TLoads')}
              >
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {stats.totalLoads}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Available Loads
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.statCell,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('TransporterMyBids')}
              >
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {stats.pendingBids}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Pending Bids
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.statCell,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('TOrders')}
              >
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {stats.activeOrders}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Active Orders
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Fleet overview (Multiple Fleet owners, real snapshot data) */}
          {fleetOverview && (
            <View style={styles.statsGrid}>
              <View
                style={[
                  styles.statCell,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {fleetOverview.trucks}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Total Trucks
                </Text>
              </View>
              <View
                style={[
                  styles.statCell,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {fleetOverview.onTrip}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('dashboard.activeTrips')}</Text>
              </View>
              <View
                style={[
                  styles.statCell,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {fleetOverview.drivers}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('dashboard.drivers')}</Text>
              </View>
            </View>
          )}

          {/* Earnings summary (real completed-trip ledger) */}
          {earningsSummary && (
            <TouchableOpacity
              style={[
                styles.earnBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('TransporterEarnings')}
            >
              <View style={styles.earnCell}>
                <Text style={[styles.earnValue, { color: colors.text }]}>
                  {formatMoney(earningsSummary.today)}
                </Text>
                <Text style={[styles.earnLabel, { color: colors.textMuted }]}>{t('dashboard.today')}</Text>
              </View>
              <View style={[styles.earnDivider, { backgroundColor: colors.border }]} />
              <View style={styles.earnCell}>
                <Text style={[styles.earnValue, { color: colors.text }]}>
                  {formatMoney(earningsSummary.week)}
                </Text>
                <Text style={[styles.earnLabel, { color: colors.textMuted }]}>
                  Last 7 Days
                </Text>
              </View>
              <View style={[styles.earnDivider, { backgroundColor: colors.border }]} />
              <View style={styles.earnCell}>
                <Text style={[styles.earnValue, { color: colors.accent }]}>
                  {formatMoney(earningsSummary.month)}
                </Text>
                <Text style={[styles.earnLabel, { color: colors.textMuted }]}>
                  This Month
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Top alerts (data-driven) */}
          {stats?.alerts.map(alert => (
            <AlertBanner
              key={alert.key}
              severity={alert.severity}
              title={alert.title}
              message={alert.message}
            />
          ))}

          {/* Quick actions */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('dashboard.quickActions')}
            </Text>
          </View>
          <View style={styles.quickGrid}>
            {visibleQuickActions.map(action => (
              <TouchableOpacity
                key={action.key}
                style={[
                  styles.quickItem,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                activeOpacity={0.8}
                onPress={() => handleQuickAction(action)}
              >
                <View
                  style={[
                    styles.quickIconWrap,
                    { backgroundColor: `${colors.accent}1A` },
                  ]}
                >
                  <Icon name={action.icon} size={21} color={colors.accent} />
                </View>
                <Text
                  style={[styles.quickLabel, { color: colors.text }]}
                  numberOfLines={2}
                >
                  {t(action.labelKey)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Reverse loads — return-leg opportunities (findReverseLoads). */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Reverse Loads
            </Text>
            {reverseLoads.length > 0 && (
              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8 }}
                onPress={() => navigation.navigate('TransporterReverseLoads')}
                accessibilityRole="button"
                accessibilityLabel="View all reverse loads"
              >
                <Text style={[styles.sectionAction, { color: colors.accent }]}>
                  View all
                </Text>
              </TouchableOpacity>
            )}
          </View>
          {reverseLoads.length === 0 ? (
            <View
              style={[
                styles.miniEmpty,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Icon name="route" size={20} color={colors.textMuted} />
              <Text style={[styles.miniEmptyText, { color: colors.textSecondary }]}>
                No return-leg loads right now. We'll surface one when a load is posted
                from a city you just delivered into.
              </Text>
            </View>
          ) : (
            reverseLoads.slice(0, 2).map(match => (
              <ReverseLoadCard
                key={match.load.id}
                match={match}
                onPress={() =>
                  navigation.navigate('TransporterLoadDetails', {
                    loadId: match.load.id,
                  })
                }
              />
            ))
          )}

          {/* Compliance / trade license card (real data) */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Compliance
            </Text>
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => navigation.navigate('TransporterCompliance')}
            >
              <Text style={[styles.sectionAction, { color: colors.accent }]}>
                View all
              </Text>
            </TouchableOpacity>
          </View>
          {headline ? (
            <TouchableOpacity
              style={[
                styles.licenseCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('TransporterCompliance')}
            >
              <View style={styles.licenseTop}>
                <View
                  style={[styles.licenseIcon, { backgroundColor: `${colors.accent}1A` }]}
                >
                  <Icon name="documents" size={22} color={colors.accent} />
                </View>
                <View style={styles.flex1}>
                  <Text style={[styles.licenseName, { color: colors.text }]}>
                    {headline.name}
                  </Text>
                  <Text
                    style={[styles.licenseRef, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {headline.scope === 'company'
                      ? snapshot?.profile?.documents ?? 'No reference on file'
                      : headline.owner}
                  </Text>
                </View>
                <View
                  style={[
                    styles.licenseChip,
                    {
                      backgroundColor:
                        headline.state === 'expired'
                          ? `${colors.error}1A`
                          : headline.state === 'expiring'
                            ? `${colors.warning}1A`
                            : headline.state === 'pending'
                              ? `${colors.info}1A`
                              : `${colors.success}1A`,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.licenseChipText,
                      {
                        color:
                          headline.state === 'expired'
                            ? colors.error
                            : headline.state === 'expiring'
                              ? colors.warning
                              : headline.state === 'pending'
                                ? colors.info
                                : colors.success,
                      },
                    ]}
                  >
                    {headline.state === 'expired'
                      ? 'Expired'
                      : headline.state === 'expiring'
                        ? 'Expiring Soon'
                        : headline.state === 'pending'
                          ? 'Pending'
                          : 'Valid'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.licenseMeta, { color: colors.textSecondary }]}>
                {headline.expiry
                  ? `Expires ${headline.expiry} · ${
                      headline.daysLeft !== null && headline.daysLeft >= 0
                        ? `${headline.daysLeft} day${headline.daysLeft === 1 ? '' : 's'} remaining`
                        : `expired ${Math.abs(headline.daysLeft ?? 0)} day(s) ago`
                    }`
                  : 'No expiry recorded yet'}
                {compliance.expiring + compliance.expired > 0
                  ? ` · ${compliance.expiring + compliance.expired} document(s) need attention`
                  : ''}
              </Text>
              <View style={[styles.renewBtn, { backgroundColor: colors.accent }]}>
                <Text style={styles.renewBtnText}>
                  {headline.state === 'valid' ? 'View Documents' : 'Renew / Update'}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {/* Actions / Alerts functional tabs */}
          <View style={styles.sectionHeader}>
            <View style={styles.tabRow}>
              {TAB_FILTERS.map(f => {
                const active = tab === f.key;
                const count = f.key === 'alerts' ? unread : actionCount;
                return (
                  <TouchableOpacity
                    key={f.key}
                    onPress={() => setTab(f.key)}
                    style={[
                      styles.tabChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabChipText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {f.label}
                      {count > 0 ? ` (${count})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {tab === 'actions' ? (
            actionCount === 0 ? (
              <View
                style={[
                  styles.miniEmpty,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Icon name="check-circle" size={20} color={colors.success} />
                <Text style={[styles.miniEmptyText, { color: colors.textSecondary }]}>
                  Nothing pending — bids, assignments and order steps are up to date.
                </Text>
              </View>
            ) : (
              <>
                {pendingActions.assign.map(o => (
                  <ActionRow
                    key={`assign-${o.id}`}
                    tone={colors.warning}
                    title={`Assign truck to ${o.id}`}
                    subtitle={`${o.pickup} → ${o.delivery}`}
                    actionLabel="Assign"
                    onPress={() => navigation.navigate('TOrders')}
                  />
                ))}
                {pendingActions.steps.map(o => {
                  const step = nextStepFor(o);
                  if (!step) return null;
                  return (
                    <ActionRow
                      key={`step-${o.id}`}
                      tone={colors.info}
                      title={`${o.id} · ${step.label}`}
                      subtitle={`${o.pickup} → ${o.delivery}`}
                      actionLabel="Update"
                      onPress={() => setStepOrder(o)}
                    />
                  );
                })}
                {pendingActions.bids.map(b => {
                  const load = snapshot?.loads.find(l => l.id === b.loadId);
                  return (
                    <ActionRow
                      key={`bid-${b.id}`}
                      tone={colors.accent}
                      title={`Bid ${b.id} awaiting response`}
                      subtitle={load ? `${load.from} → ${load.to}` : `Load ${b.loadId}`}
                      actionLabel="View"
                      onPress={() => navigation.navigate('TransporterMyBids')}
                    />
                  );
                })}
              </>
            )
          ) : notifications.length === 0 ? (
            <View
              style={[
                styles.miniEmpty,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Icon name="notifications-outline" size={20} color={colors.textMuted} />
              <Text style={[styles.miniEmptyText, { color: colors.textSecondary }]}>
                No alerts yet. Bid results, order and payment updates land here.
              </Text>
            </View>
          ) : (
            notifications.slice(0, 5).map(n => (
              <TouchableOpacity
                key={n.id}
                style={[
                  styles.alertRow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={() => navigation.navigate('TransporterNotifications')}
              >
                <View
                  style={[
                    styles.alertDot,
                    { backgroundColor: n.isRead ? colors.border : colors.accent },
                  ]}
                />
                <View style={styles.flex1}>
                  <Text
                    style={[styles.alertTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {n.title}
                  </Text>
                  <Text
                    style={[styles.alertMsg, { color: colors.textSecondary }]}
                    numberOfLines={2}
                  >
                    {n.message}
                  </Text>
                </View>
                <Text style={[styles.alertTime, { color: colors.textMuted }]}>
                  {timeAgo(new Date(n.createdAt))}
                </Text>
              </TouchableOpacity>
            ))
          )}
          {/* Active orders */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Active Orders
            </Text>
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => navigation.navigate('TOrders')}
            >
              <Text style={[styles.sectionAction, { color: colors.accent }]}>
                View all
              </Text>
            </TouchableOpacity>
          </View>

          {activeOrders.length === 0 ? (
            <EmptyState
              icon="orders-outline"
              title="No active orders"
              message="Win a bid on the load board and the resulting order will appear here."
              action={
                <TouchableOpacity
                  style={[styles.emptyCta, { backgroundColor: colors.accent }]}
                  onPress={() => navigation.navigate('TLoads')}
                >
                  <Text style={styles.emptyCtaText}>{t('dashboard.browseLoadBoard')}</Text>
                </TouchableOpacity>
              }
            />
          ) : (
            activeOrders.slice(0, 4).map(o => {
              const step = nextStepFor(o);
              const hasVehicle = !!o.vehicleNumber;
              const edd = calculateEDD(o);
              return (
                <View
                  key={o.id}
                  style={[
                    styles.orderCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.orderTop}>
                    <View style={styles.flex1}>
                      <Text style={[styles.orderId, { color: colors.text }]}>
                        {o.id}
                      </Text>
                      <Text
                        style={[styles.orderCustomer, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {o.customer} · {formatMoney(o.amount)}
                      </Text>
                    </View>
                    <StatusBadge status={effectiveWorkflowStatus(o)} />
                  </View>

                  <View style={styles.routeRow}>
                    <View style={styles.routeDots}>
                      <View style={[styles.dot, { backgroundColor: colors.success }]} />
                      <View style={[styles.dash, { backgroundColor: colors.border }]} />
                      <View style={[styles.dot, { backgroundColor: colors.error }]} />
                    </View>
                    <View style={styles.flex1}>
                      <Text
                        style={[styles.routeText, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {o.pickup}
                      </Text>
                      <Text
                        style={[styles.routeText, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {o.delivery}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.orderMetaRow}>
                    <Text
                      style={[styles.orderMeta, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {hasVehicle
                        ? `${o.vehicleNumber}${o.driverName ? ` · ${o.driverName}` : ''}`
                        : 'Truck not assigned yet'}
                    </Text>
                    {!!edd.target && (
                      <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>
                        EDD {edd.display}
                      </Text>
                    )}
                  </View>
                  {!!edd.target && edd.status !== 'Scheduled' && (
                    <View style={styles.eddBadgeRow}>
                      <EDDBadge
                        status={edd.status}
                        detail={formatVariance(edd.varianceMinutes)}
                      />
                    </View>
                  )}

                  <View style={[styles.orderActions, { borderTopColor: colors.border }]}>
                    {hasVehicle && step ? (
                      <TouchableOpacity
                        style={[styles.orderBtn, { backgroundColor: colors.accent }]}
                        onPress={() => setStepOrder(o)}
                      >
                        <Icon name="check" size={13} color="#FFFFFF" />
                        <Text style={styles.orderBtnText}>{t('dashboard.updateStatus')}</Text>
                      </TouchableOpacity>
                    ) : !hasVehicle ? (
                      <TouchableOpacity
                        style={[styles.orderBtn, { backgroundColor: colors.accent }]}
                        onPress={() => navigation.navigate('TOrders')}
                      >
                        <Icon name="vehicle" size={13} color="#FFFFFF" />
                        <Text style={styles.orderBtnText}>{t('dashboard.assignTruck')}</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.orderBtnGhost} />
                    )}
                    <TouchableOpacity
                      style={[styles.orderBtnOutline, { borderColor: colors.border }]}
                      onPress={() => navigation.navigate('TOrders')}
                    >
                      <Text style={[styles.orderBtnOutlineText, { color: colors.text }]}>
                        View
                      </Text>
                    </TouchableOpacity>
                    {o.status === 'in-transit' && (
                      <TouchableOpacity
                        style={[styles.orderBtnOutline, { borderColor: colors.border }]}
                        onPress={() =>
                          navigation.navigate('TransporterTracking')
                        }
                      >
                        <Icon name="tracking" size={13} color={colors.accent} />
                        <Text
                          style={[styles.orderBtnOutlineText, { color: colors.accent }]}
                        >
                          Track
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}

          {/* Smart insights (existing AI service on real data) */}
          {suggestions.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Smart Insights
                </Text>
              </View>
              {suggestions.map(s => (
                <TouchableOpacity
                  key={s.id}
                  style={[
                    styles.alertRow,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  onPress={() => {
                    switch (s.action) {
                      case 'view_loads':
                        navigation.navigate('TLoads');
                        break;
                      case 'view_bids':
                        navigation.navigate('TransporterMyBids');
                        break;
                      case 'view_fleet':
                        if (ownerType === 'individual') {
                          navigation.navigate('TMyTruck');
                        } else {
                          navigation.navigate('TFleet');
                        }
                        break;
                      default:
                        navigation.navigate('TransporterCompliance');
                    }
                  }}
                >
                  <View style={[styles.alertDot, { backgroundColor: colors.info }]} />
                  <View style={styles.flex1}>
                    <Text
                      style={[styles.alertTitle, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {s.title}
                    </Text>
                    <Text
                      style={[styles.alertMsg, { color: colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {s.description}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}

          <Text style={[styles.footerNote, { color: colors.textMuted }]}>
            NFGT Fleet Partner · Status changes sync across the platform
          </Text>
        </ScrollView>
      )}

      {/* Update-status confirmation (real workflow mutation) */}
      <ConfirmModal
        visible={stepOrder !== null}
        type="info"
        title="Update order status?"
        message={
          stepOrder
            ? `${stepOrder.id} will move to “${
                nextStepFor(stepOrder)?.label ?? ''
              }”. Customer and admin tracking follow automatically.`
            : ''
        }
        confirmText={advancing ? 'Updating…' : 'Confirm'}
        onCancel={() => setStepOrder(null)}
        onConfirm={handleAdvance}
      />
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Local widgets                                                       */
/* ------------------------------------------------------------------ */

const ActionRow: React.FC<{
  tone: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  onPress: () => void;
}> = ({ tone, title, subtitle, actionLabel, onPress }) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.alertRow,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.alertDot, { backgroundColor: tone }]} />
      <View style={styles.flex1}>
        <Text style={[styles.alertTitle, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.alertMsg, { color: colors.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <TouchableOpacity
        style={[styles.rowAction, { backgroundColor: `${tone}1A` }]}
        onPress={onPress}
      >
        <Text style={[styles.rowActionText, { color: tone }]}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
};

export default TransporterHome;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flex1: { flex: 1 },
  scroll: {
    paddingBottom: 32,
    ...SCREEN_WIDTH,
  },
  topBar: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  errorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 32,
  },
  errorText: { fontSize: 14, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  greetingHi: { fontSize: 13, fontWeight: '500' },
  greetingName: { fontSize: 20, fontWeight: '800' },
  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  trackBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  sectionAction: { fontSize: 13, fontWeight: '700' },
  eddBadgeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
  },
  quickItem: {
    // Fixed width so all tiles stay identical and a partial last row stays
    // left-aligned. The previous `width: '24%' + flexGrow: 1` relied on
    // flex-grow to inflate each tile from its 24% base up to fill a 3-wide row,
    // which also let a lone trailing tile expand to the full grid width.
    // Clamped to the centred web column like every other grid; the 2px
    // allowance covers AppShell's 1px side borders on web only, so native
    // phones keep their exact previous widths.
    width: Math.floor(
      (Math.min(Dimensions.get('window').width, Layout.contentMaxWidth) -
        (Platform.OS === 'web' ? 2 : 0) -
        Layout.screenPadding * 2 -
        8 * 2) /
        3
    ),
    minWidth: 76,
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  quickIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  quickLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  licenseCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
  },
  licenseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  licenseIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  licenseName: { fontSize: 15.5, fontWeight: '700' },
  licenseRef: { fontSize: 12.5, marginTop: 2 },
  licenseChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  licenseChipText: { fontSize: 11, fontWeight: '800' },
  licenseMeta: { fontSize: 12, marginTop: 10, lineHeight: 16 },
  renewBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 12,
  },
  renewBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabChip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  tabChipText: { fontSize: 12.5, fontWeight: '700' },
  miniEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    borderRadius: 13,
    borderWidth: 1,
    padding: 13,
  },
  miniEmptyText: { fontSize: 12.5, flex: 1, lineHeight: 17 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
  },
  alertDot: { width: 9, height: 9, borderRadius: 5 },
  alertTitle: { fontSize: 13.5, fontWeight: '700' },
  alertMsg: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  alertTime: { fontSize: 10.5 },
  rowAction: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 9,
  },
  rowActionText: { fontSize: 12.5, fontWeight: '800' },
  orderCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
  },
  orderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  orderId: { fontSize: 15, fontWeight: '800' },
  orderCustomer: { fontSize: 12.5, marginTop: 2 },
  routeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 11,
  },
  routeDots: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 4,
    paddingBottom: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dash: { width: 2, flex: 1, borderRadius: 2, minHeight: 12 },
  routeText: { fontSize: 14, fontWeight: '600' },
  orderMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
  },
  orderMeta: { fontSize: 12, flexShrink: 1 },
  orderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 11,
  },
  orderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 9,
  },
  orderBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  orderBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1.5,
  },
  orderBtnOutlineText: { fontSize: 12.5, fontWeight: '700' },
  orderBtnGhost: { flex: 1 },
  emptyCta: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
  },
  emptyCtaText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  footerNote: {
    fontSize: 10.5,
    textAlign: 'center',
    marginTop: 16,
    letterSpacing: 0.3,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
  },
  statCell: {
    flexGrow: 1,
    flexBasis: '30%',
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statValue: { fontSize: 19, fontWeight: '800' },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  earnBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  earnCell: { flex: 1, alignItems: 'center' },
  earnValue: { fontSize: 15.5, fontWeight: '800' },
  earnLabel: { fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  earnDivider: { width: 1, height: 26, borderRadius: 1 },
});
