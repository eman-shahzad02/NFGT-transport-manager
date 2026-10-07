import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { aiSuggestionService } from '../../services/aiSuggestions';
import { dataRepository } from '../../services/dataRepository';
import { StarRating } from '../../components/ui/StarRating';
import {
  DriverStackParamList,
  DriverTabParamList,
} from '../../types/navigation';
import {
  computeDriverStats,
  effectiveWorkflowStatus,
  loadDriverSnapshot,
  DriverSnapshot,
  DriverStats,
} from '../../services/driverService';
import Icon, { IconName } from '../../components/Icon';
import StatCard from '../../components/ui/StatCard';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import {
  Avatar,
  DriverScreenHeader,
  SectionHeader,
  formatMoney,
} from './driverWidgets';

type HomeProps = CompositeScreenProps<
  BottomTabScreenProps<DriverTabParamList, 'DriverHome'>,
  NativeStackScreenProps<DriverStackParamList>
>;

const QUICK_ACTIONS: {
  key: string;
  label: string;
  icon: IconName;
  route?: 'DriverTripHistory' | 'DriverExpenses' | 'DriverDocuments' | 'DriverRecoveryJobs' | 'DriverEquipmentJobs';
}[] = [
  { key: 'recovery', label: 'Recovery Jobs', icon: 'tow-truck', route: 'DriverRecoveryJobs' },
  { key: 'equipment', label: 'Equipment Jobs', icon: 'crane', route: 'DriverEquipmentJobs' },
  { key: 'history', label: 'Trip History', icon: 'history', route: 'DriverTripHistory' },
  { key: 'expenses', label: 'Expenses', icon: 'expenses', route: 'DriverExpenses' },
  { key: 'docs', label: 'Documents', icon: 'documents', route: 'DriverDocuments' },
];

const DriverHome: React.FC<HomeProps> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { colors, isDark, toggleTheme, darkModeEnabled } = useTheme();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<DriverSnapshot | null>(null);
  const [stats, setStats] = useState<DriverStats | null>(null);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  // Computed from the ratings store, not the legacy static `driver.rating`.
  const [rating, setRating] = useState<{ average: number; count: number }>({ average: 0, count: 0 });

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadDriverSnapshot(user);
      setSnapshot(snap);
      setStats(computeDriverStats(snap));
      
      // Load AI suggestions
      const aiSuggestions = await aiSuggestionService.generateSuggestions('driver', user.id);
      setSuggestions(aiSuggestions);

      // Unread in-app notifications drive the header bell (no push in this release).
      const notifs = await dataRepository.getNotifications();
      setUnreadNotifs(
        notifs.filter(
          n => !n.isRead && (n.userRole === 'driver' || n.userId === user.id)
        ).length
      );

      // Delivery ratings for this driver, computed from the ratings store.
      const driverId = snap.driver?.id ?? user.driverId;
      if (driverId) {
        const { average, count } = await dataRepository.getAverageRating(driverId, 'driver');
        setRating({ average, count });
      }
    } catch (error) {
      console.error('Error loading driver dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Reload on every focus so accept/status changes reflect immediately.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading || !stats || !snapshot) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <DriverScreenHeader />
        <LoadingState message={t('dashboard.loadingDriver')} />
      </View>
    );
  }

  const activeOrder = stats.activeOrder;
  const driverName = snapshot.driver?.name ?? user?.name ?? 'Driver';

  const handleSuggestionAction = (suggestion: any) => {
    switch (suggestion.action) {
      case 'accept_job':
        navigation.navigate('DriverJobs');
        break;
      case 'view_trip':
        navigation.navigate('DriverMyTrip');
        break;
      case 'upload_documents':
        navigation.navigate('DriverDocuments');
        break;
      default:
        Alert.alert('Action', suggestion.title);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        rightAction={
          <TouchableOpacity
            style={[styles.bellBtn, { backgroundColor: colors.background }]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => navigation.navigate('DriverNotifications')}
            accessibilityRole="button"
            accessibilityLabel={
              unreadNotifs > 0
                ? `Notifications, ${unreadNotifs} unread`
                : 'Notifications'
            }
          >
            <Icon
              name={unreadNotifs > 0 ? 'notifications' : 'notifications-outline'}
              size={22}
              color={unreadNotifs > 0 ? colors.accent : colors.text}
            />
            {unreadNotifs > 0 && (
              <View style={[styles.bellBadge, { backgroundColor: colors.error }]}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifs > 9 ? '9+' : unreadNotifs}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting */}
        <View style={styles.greetingRow}>
          <Avatar uri={snapshot.driver?.photoUri} name={driverName} size={54} />
          <View style={styles.flex1}>
            <Text style={[styles.greetingHi, { color: colors.textSecondary }]}>
              {t('dashboard.welcomeBack')}
            </Text>
            <Text style={[styles.greetingName, { color: colors.text }]} numberOfLines={1}>
              {driverName}
            </Text>
          </View>
          {snapshot.vehicle && (
            <View style={[styles.vehicleChip, { backgroundColor: `${colors.accent}1A` }]}>
              <Icon name="vehicle" size={15} color={colors.accent} />
              <Text style={[styles.vehicleChipText, { color: colors.accent }]}>
                {snapshot.vehicle.number}
              </Text>
            </View>
          )}
        </View>

        {/* Active trip highlight */}
        {activeOrder ? (
          <TouchableOpacity
            style={[
              styles.activeCard,
              { backgroundColor: colors.primaryDark, borderColor: colors.border },
            ]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('DriverMyTrip')}
          >
            <View style={styles.activeTopRow}>
              <Text style={styles.inactiveLabel}>{t('dashboard.activeTrip')}</Text>
              <StatusBadge status={effectiveWorkflowStatus(activeOrder)} />
            </View>
            <Text style={styles.activeRoute} numberOfLines={1}>
              {activeOrder.pickup} → {activeOrder.delivery}
            </Text>
            <Text style={styles.activeMeta} numberOfLines={1}>
              {activeOrder.id} · {activeOrder.customer} · {activeOrder.cargo}
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${activeOrder.progressPct ?? 0}%`, backgroundColor: colors.accent },
                ]}
              />
            </View>
            <View style={styles.activeBottomRow}>
              <Text style={styles.activePct}>
                {activeOrder.progressPct ?? 0}% complete
              </Text>
              <View style={[styles.openCta, { backgroundColor: colors.accent }]}>
                <Text style={styles.openCtaText}>{t('dashboard.manageTrip')}</Text>
                <Icon name="forward" size={14} color="#FFFFFF" />
              </View>
            </View>
          </TouchableOpacity>
        ) : (
          <View
            style={[
              styles.idleCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Icon name="trips-outline" size={26} color={colors.textMuted} />
            <View style={styles.flex1}>
              <Text style={[styles.idleTitle, { color: colors.text }]}>
                No active trip right now
              </Text>
              <Text style={[styles.idleSub, { color: colors.textSecondary }]}>
                {stats.pendingJobs > 0
                  ? `${stats.pendingJobs} job${stats.pendingJobs > 1 ? 's' : ''} waiting for your confirmation`
                  : 'New assignments from operations will appear in Jobs'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('DriverJobs')}
              style={[styles.idleBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.idleBtnText}>{t('dashboard.jobs')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Stats */}
        <View style={styles.statsRow}>
          <StatCard
            iconName="trips"
            label="Completed"
            value={stats.completedTrips}
            color={colors.secondary}
          />
          <StatCard
            iconName={rating.count > 0 ? 'star' : 'driver'}
            label={t('dashboard.rating')}
            value={rating.count > 0 ? rating.average.toFixed(1) : 'New'}
            color={colors.accent}
          />
        </View>
        {/* Star breakdown of the driver's own average (read-only). */}
        {rating.count > 0 && (
          <View
            style={[
              styles.ratingCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Icon name="star" size={18} color={colors.accent} />
            <View style={styles.flex1}>
              <Text style={[styles.ratingLabel, { color: colors.text }]}>{t('dashboard.customerRating')}</Text>
              <Text style={[styles.ratingMeta, { color: colors.textSecondary }]}>
                Average of {rating.count} completed deliver{rating.count === 1 ? 'y' : 'ies'}
              </Text>
            </View>
            <StarRating stars={rating.average} size={14} />
          </View>
        )}
        <View style={styles.statsRow}>
          <StatCard
            iconName="earnings"
            label={t('dashboard.thisWeek')}
            value={formatMoney(stats.earningsWeek)}
            color={colors.primary}
          />
          <StatCard
            iconName="loads"
            label={t('dashboard.pendingJobs')}
            value={stats.pendingJobs}
            color={colors.warning}
          />
        </View>

        {/* Earnings summary card */}
        <TouchableOpacity
          style={[
            styles.earnCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('DriverEarnings')}
        >
          <View style={styles.flex1}>
            <Text style={[styles.earnLabel, { color: colors.textSecondary }]}>
              Earnings this month
            </Text>
            <Text style={[styles.earnValue, { color: colors.text }]}>
              {formatMoney(stats.earningsMonth)}
            </Text>
            <Text style={[styles.earnNet, { color: colors.textSecondary }]}>
              Net after expenses: {formatMoney(stats.netEarnings)} · Today{' '}
              {formatMoney(stats.earningsDay)}
            </Text>
          </View>
          <Icon name="trending-up" size={26} color={colors.secondary} />
        </TouchableOpacity>

        {/* Quick actions */}
        <SectionHeader title={t('dashboard.quickActions')} />
        <View style={styles.quickGrid}>
          {QUICK_ACTIONS.map(action => (
            <TouchableOpacity
              key={action.key}
              style={[
                styles.quickItem,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() =>
                action.route && navigation.navigate(action.route)
              }
            >
              <Icon name={action.icon} size={22} color={colors.primary} />
              <Text style={[styles.quickLabel, { color: colors.text }]}>
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[
              styles.quickItem,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() => navigation.navigate('DriverJobs')}
          >
            <Icon name="loads" size={22} color={colors.primary} />
            <Text style={[styles.quickLabel, { color: colors.text }]}>{t('dashboard.jobs')}</Text>
          </TouchableOpacity>
        </View>

        {/* Alerts */}
        {(stats.pendingJobs > 0 || snapshot.expenses.some(e => e.status === 'pending')) && (
          <View
            style={[
              styles.alertsCard,
              { backgroundColor: colors.surface, borderColor: colors.warning },
            ]}
          >
            {stats.pendingJobs > 0 && (
              <View style={styles.alertItem}>
                <Icon name="warning" size={18} color={colors.warning} />
                <Text style={[styles.alertText, { color: colors.text }]}>
                  {stats.pendingJobs} job assignment{stats.pendingJobs > 1 ? 's' : ''} need{stats.pendingJobs > 1 ? '' : 's'} your response
                </Text>
              </View>
            )}
            {snapshot.expenses.some(e => e.status === 'pending') && (
              <View style={styles.alertItem}>
                <Icon name="time" size={18} color={colors.warning} />
                <Text style={[styles.alertText, { color: colors.text }]}>
                  Expense claims awaiting approval
                </Text>
              </View>
            )}
          </View>
        )}

        {/* AI Suggestions */}
        {suggestions.length > 0 && (
          <SectionHeader title={t('dashboard.aiSuggestions')} />
        )}
        {suggestions.length > 0 && (
          <View
            style={[
              styles.alertsCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {suggestions.map((suggestion, index) => (
              <TouchableOpacity
                key={suggestion.id || index}
                style={[
                  styles.alertItem,
                  index !== suggestions.length - 1 && {
                    borderBottomColor: colors.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    paddingBottom: 10,
                  },
                ]}
                onPress={() => handleSuggestionAction(suggestion)}
              >
                <Icon
                  name={suggestion.type === 'order' ? 'orders' : suggestion.type === 'trip' ? 'trips' : 'info'}
                  size={18}
                  color={colors.primary}
                />
                <View style={styles.flex1}>
                  <Text style={[styles.alertText, { color: colors.text }]} numberOfLines={1}>
                    {suggestion.title}
                  </Text>
                  <Text style={[styles.alertSubText, { color: colors.textSecondary }]} numberOfLines={2}>
                    {suggestion.description}
                  </Text>
                </View>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Session - the dark mode switch is hidden while dark mode is off. */}
        {darkModeEnabled && (
          <TouchableOpacity
            style={[
              styles.themeButton,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
            onPress={toggleTheme}
          >
            <Icon name={isDark ? 'sunny' : 'moon'} size={18} color={colors.text} />
            <Text style={[styles.themeButtonText, { color: colors.text }]}>
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.logoutButton, { backgroundColor: colors.error }]}
          onPress={() => setLogoutVisible(true)}
        >
          <Icon name="logout" size={18} color="#FFFFFF" />
          <Text style={styles.logoutButtonText}>{t('dashboard.logout')}</Text>
        </TouchableOpacity>

        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          Drive safe. Updates sync to the customer tracking screen instantly.
        </Text>
      </ScrollView>

      <ConfirmModal
        visible={logoutVisible}
        title={t('dashboard.logoutQuestion')}
        message="You will need to sign in again to see your jobs and trips."
        confirmText="Logout"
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
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  greetingHi: {
    fontSize: 13,
  },
  greetingName: {
    fontSize: 20,
    fontWeight: '800',
  },
  vehicleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  vehicleChipText: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  activeCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  activeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  inactiveLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  activeRoute: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  activeMeta: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12.5,
    marginTop: 3,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
    marginTop: 14,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  activeBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  activePct: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '600',
  },
  openCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  openCtaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  idleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  idleTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  idleSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  idleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  idleBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingHorizontal: 12,
  },
  ratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  ratingLabel: { fontSize: 14.5, fontWeight: '700' },
  ratingMeta: { fontSize: 11.5, marginTop: 2 },
  earnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  earnLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  earnValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  earnNet: {
    fontSize: 11.5,
    marginTop: 4,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 16,
  },
  quickItem: {
    width: '31.5%',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 16,
  },
  quickLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  alertsCard: {
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alertText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  alertSubText: {
    flex: 1,
    fontSize: 12,
    marginTop: 2,
  },
  themeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  themeButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 14,
    borderRadius: 12,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  footerNote: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: 3,
    right: 3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
});

export default DriverHome;


