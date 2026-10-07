import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CompositeScreenProps,
  useNavigation,
} from '@react-navigation/native';
import {
  BottomTabScreenProps,
} from '@react-navigation/bottom-tabs';
import type {
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { aiSuggestionService } from '../../services/aiSuggestions';
import { calculateEDD } from '../../utils/eta';
import {
  CustomerStackParamList,
  CustomerTabParamList,
} from '../../types/navigation';
import { Load, Order } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import StatCard from '../../components/ui/StatCard';
import Icon from '../../components/Icon';
import AlertBanner from '../../components/ui/AlertBanner';
import LoadingState from '../../components/ui/LoadingState';
import {
  CustomerScreenHeader,
  SectionHeader,
} from './customerWidgets';
import { QuickActionGrid } from '../../components/ui/QuickActionTile';
import type { QuickAction } from '../../components/ui/QuickActionTile';
import {
  bidsForCustomerLoads,
  buildRecentActivity,
  computeCustomerStats,
  CustomerActivityItem,
  CustomerSnapshot,
  formatAmount,
  loadCustomerSnapshot,
  pickActiveShipment,
  effectiveWorkflowStatus,
} from '../../services/customerService';

type DashboardProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'CustomerHome'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

function timeAgo(date: Date | null): string {
  if (!date) return '';
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return 'upcoming';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString();
}

function greeting(): 'dashboard.goodMorning' | 'dashboard.goodAfternoon' | 'dashboard.goodEvening' {
  const h = new Date().getHours();
  if (h < 12) return 'dashboard.goodMorning';
  if (h < 17) return 'dashboard.goodAfternoon';
  return 'dashboard.goodEvening';
}

const CustomerDashboard: React.FC<DashboardProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [snapshot, setSnapshot] = useState<CustomerSnapshot>({
    loads: [],
    orders: [],
    trips: [],
    payments: [],
  });
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [pendingBidLoads, setPendingBidLoads] = useState<
    { loadId: string; count: number }[]
  >([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  // Unread in-app notifications drive the header bell (no push in this release).
  useEffect(() => {
    let active = true;
    dataRepository
      .getNotifications()
      .then(all => {
        if (!active) return;
        setUnreadNotifs(
          all.filter(
            n => !n.isRead && (n.userRole === 'customer' || n.userId === user?.id)
          ).length
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    const snap = await loadCustomerSnapshot(user);
    setSnapshot(snap);

    // Loads with quotations awaiting the customer's decision.
    const allBids = await dataRepository.getBids();
    const grouped = new Map<string, number>();
    bidsForCustomerLoads(allBids, snap.loads).forEach(({ bid, load }) => {
      if (bid.status !== 'pending' || !load) return;
      grouped.set(load.id, (grouped.get(load.id) ?? 0) + 1);
    });
    setPendingBidLoads(
      [...grouped.entries()].map(([loadId, count]) => ({ loadId, count }))
    );

    // Load AI suggestions
    const aiSuggestions = await aiSuggestionService.generateSuggestions('customer', user.id);
    setSuggestions(aiSuggestions);
  }, [user]);

  useEffect(() => {
    fetchData()
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchData();
    } finally {
      setRefreshing(false);
    }
  }, [fetchData]);

  const stats = computeCustomerStats(snapshot);
  const activeShipment = pickActiveShipment(snapshot.orders);
  const activeShipmentEdd = useMemo(
    () => (activeShipment ? calculateEDD(activeShipment) : null),
    [activeShipment]
  );
  const activity = buildRecentActivity(snapshot, 5);

  const firstName = (user?.name ?? '').split(' ')[0];

  const handleSuggestionAction = (suggestion: any) => {
    switch (suggestion.action) {
      case 'track_order':
        if (suggestion.entityId) {
          // Customer tracking screen shows the live route for one shipment.
          navigation.navigate('CustomerTrackShipment', {
            orderId: suggestion.entityId,
          });
        } else {
          navigation.navigate('CustomerTracking');
        }
        break;
      case 'view_invoices':
        // Invoices are settled through the customer's orders in this release.
        navigation.navigate('CustomerOrders');
        break;
      case 'view_loads':
        navigation.navigate('CustomerLoads');
        break;
      default:
        Alert.alert('Action', suggestion.title);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <LoadingState message={t('dashboard.loadingShipments')} />
      </View>
    );
  }

  const progressPct = activeShipment
    ? Math.min(
        100,
        Math.max(
          0,
          activeShipment.progressPct ??
            (activeShipment.status === 'completed' ? 100 : 35)
        )
      )
    : 0;

  /**
   * Fixed 3-column grid via the shared `QuickActionGrid` (identical tile
   * widths, left-aligned last row). The previous local grid used `flex: 1` on
   * each tile, and because `flex: 1` implies `flexBasis: 0` the `flexWrap`
   * never fired — all 7 tiles collapsed onto one row at ~41px wide, wrapping
   * labels to ~2 characters per line ("Cr / e..").
   */
  const quickActions: QuickAction[] = [
    {
      key: 'create',
      icon: 'add',
      label: t('dashboard.createLoad'),
      onPress: () => navigation.navigate('CustomerCreateLoad'),
    },
    {
      key: 'loads',
      icon: 'loads',
      label: t('nav.loads'),
      onPress: () => navigation.navigate('CustomerLoads'),
    },
    {
      key: 'orders',
      icon: 'orders',
      label: t('nav.orders'),
      onPress: () => navigation.navigate('CustomerOrders'),
    },
    {
      key: 'track',
      icon: 'map',
      label: t('dashboard.track'),
      onPress: () => navigation.navigate('CustomerTracking'),
    },
    {
      key: 'recovery',
      icon: 'tow-truck',
      label: t('customer.recovery'),
      onPress: () => navigation.navigate('CustomerRecoveryRequest'),
    },
    {
      key: 'equipment',
      icon: 'crane',
      label: t('customer.equipmentRental'),
      onPress: () => navigation.navigate('CustomerEquipmentCatalog'),
    },
    {
      key: 'rfq',
      icon: 'quotation',
      label: t('customer.requestQuote'),
      onPress: () => navigation.navigate('CustomerRFQRequest'),
    },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <CustomerScreenHeader
        title={`${t(greeting())}, ${firstName}`}
        subtitle={COMPANY_LINE}
        showNotification
        notificationCount={unreadNotifs}
        onNotificationPress={() => navigation.navigate('CustomerNotifications')}
        showProfile
        onProfilePress={() => navigation.navigate('CustomerAccount')}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Quick actions */}
        <View style={styles.quickSection}>
          <QuickActionGrid actions={quickActions} columns={3} />
        </View>

        {/* Overview stats */}
        <SectionHeader title={t('dashboard.overview')} />
        <View style={styles.statRow}>
          <StatCard iconName="loads" label={t('dashboard.activeLoads')} value={stats.activeLoads} color={colors.primary} />
          <StatCard iconName="orders" label={t('dashboard.activeOrders')} value={stats.activeOrders} color={colors.accent} />
        </View>
        <View style={styles.statRow}>
          <StatCard iconName="check-circle" label={t('dashboard.completedOrders')} value={stats.completedOrders} color={colors.success} />
          <StatCard iconName="wallet" label={t('dashboard.pendingPayments')} value={formatAmount(stats.pendingPayments)} color={colors.warning} />
        </View>

        {/* Quotations awaiting the customer's decision (real bid data) */}
        {pendingBidLoads.map(({ loadId, count }) => (
          <AlertBanner
            key={`bid-${loadId}`}
            severity="info"
            title={`${count} bid${count === 1 ? '' : 's'} received`}
            message={`Transporters quoted on load ${loadId}. Compare and award it.`}
            actionLabel="Review"
            onAction={() =>
              navigation.navigate('CustomerLoadDetails', { loadId })
            }
          />
        ))}

        {/* Active shipment */}
        <SectionHeader
          title={t('dashboard.activeShipment')}
          actionLabel={activeShipment ? 'All orders' : undefined}
          onAction={activeShipment ? () => navigation.navigate('CustomerOrders') : undefined}
        />
        {activeShipment ? (
          <TouchableOpacity
            style={[styles.shipmentCard, { backgroundColor: colors.primary }]}
            activeOpacity={0.9}
            onPress={() =>
              navigation.navigate('CustomerTrackShipment', { orderId: activeShipment.id })
            }
          >
            <View style={styles.shipmentTopRow}>
              <Text style={styles.shipmentId}>{activeShipment.id}</Text>
              <Text style={styles.shipmentStatus}>
                {effectiveWorkflowStatus(activeShipment)}
              </Text>
            </View>
            <Text style={styles.shipmentRoute} numberOfLines={1}>
              {activeShipment.pickup} → {activeShipment.delivery}
            </Text>
            {(activeShipment.vehicleNumber || activeShipment.driverName) && (
              <Text style={styles.shipmentMeta} numberOfLines={1}>
                {[activeShipment.vehicleNumber, activeShipment.driverName]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            )}
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: colors.accent }]} />
            </View>
            <View style={styles.shipmentBottomRow}>
              <Text style={styles.shipmentEta}>
                {activeShipmentEdd?.target
                  ? `EDD ${activeShipmentEdd.display}`
                  : 'EDD to be confirmed'}
              </Text>
              <View style={[styles.trackInline, { backgroundColor: colors.accent }]}>
                <Icon name="map" size={14} color="#FFFFFF" />
                <Text style={styles.trackInlineText}>{t('dashboard.track')}</Text>
              </View>
            </View>
          </TouchableOpacity>
        ) : (
          <Text style={[styles.emptyNote, { color: colors.textMuted }]}>
            No active shipment right now. Create a load request to get started.
          </Text>
        )}

        {/* Recent activity */}
        <SectionHeader title={t('dashboard.recentActivity')} />
        {activity.length === 0 ? (
          <Text style={[styles.emptyNote, { color: colors.textMuted }]}>
            Your requests and orders will appear here.
          </Text>
        ) : (
          <View
            style={[
              styles.activityCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {activity.map((item, idx) => (
              <ActivityRow
                key={item.key}
                item={item}
                last={idx === activity.length - 1}
              />
            ))}
          </View>
        )}

        {/* AI Suggestions */}
        {suggestions.length > 0 && (
          <SectionHeader title={t('dashboard.aiSuggestions')} />
        )}
        {suggestions.length > 0 && (
          <View style={[styles.activityCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {suggestions.map((suggestion, index) => (
              <TouchableOpacity
                key={suggestion.id || index}
                style={[
                  styles.activityRow,
                  index !== suggestions.length - 1 && {
                    borderBottomColor: colors.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                ]}
                onPress={() => handleSuggestionAction(suggestion)}
              >
                <View
                  style={[
                    styles.activityIcon,
                    { backgroundColor: `${colors.primary}14` },
                  ]}
                >
                  <Icon
                    name={suggestion.type === 'order' ? 'orders-outline' : suggestion.type === 'invoice' ? 'receipt' : 'info'}
                    size={17}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.activityTexts}>
                  <Text style={[styles.activityTitle, { color: colors.text }]} numberOfLines={1}>
                    {suggestion.title}
                  </Text>
                  <Text
                    style={[styles.activitySubtitle, { color: colors.textSecondary }]}
                    numberOfLines={2}
                  >
                    {suggestion.description}
                  </Text>
                </View>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const COMPANY_LINE = 'New Faisalabad General Transport and Car Recovery - LLC';

/* ------------------------------------------------------------------ */

const ActivityRow: React.FC<{
  item: CustomerActivityItem;
  last: boolean;
}> = ({ item, last }) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.activityRow,
        !last && {
          borderBottomColor: colors.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <View
        style={[
          styles.activityIcon,
          {
            backgroundColor:
              item.kind === 'order' ? `${colors.primary}14` : `${colors.accent}14`,
          },
        ]}
      >
        <Icon
          name={item.kind === 'order' ? 'orders-outline' : 'loads-outline'}
          size={17}
          color={item.kind === 'order' ? colors.primary : colors.accent}
        />
      </View>
      <View style={styles.activityTexts}>
        <Text style={[styles.activityTitle, { color: colors.text }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text
          style={[styles.activitySubtitle, { color: colors.textSecondary }]}
          numberOfLines={1}
        >
          {item.subtitle} · {timeAgo(item.at)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingBottom: 32,
  },
  quickSection: {
    marginTop: 20,
  },
  statRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 12,
  },
  shipmentCard: {
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 16,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  shipmentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shipmentId: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  shipmentStatus: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  shipmentRoute: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
  },
  shipmentMeta: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    marginTop: 4,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginTop: 16,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  shipmentBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  shipmentEta: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontWeight: '600',
  },
  trackInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  trackInlineText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyNote: {
    fontSize: 14,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
    fontStyle: 'italic',
  },
  activityCard: {
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  activityIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activityTexts: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  activitySubtitle: {
    fontSize: 12.5,
    marginTop: 2,
  },
});

export default CustomerDashboard;