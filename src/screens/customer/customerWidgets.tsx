import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Icon, { IconName } from '../../components/Icon';
import Logo from '../../components/brand/Logo';
import StatusBadge from '../../components/ui/StatusBadge';
import { Load, Order } from '../../types/data';
import { effectiveWorkflowStatus } from '../../services/customerService';
import { formatCurrency } from '../../utils/currency';

/* ------------------------------------------------------------------ */
/* Screen header (brand row shared by every customer tab screen)       */
/* ------------------------------------------------------------------ */

interface CustomerScreenHeaderProps {
  title?: string;
  subtitle?: string;
  showNotification?: boolean;
  onNotificationPress?: () => void;
  /** Unread in-app notification count for the bell badge (0 hides it). */
  notificationCount?: number;
  showProfile?: boolean;
  onProfilePress?: () => void;
  /** Leading back / close control for pushed (non-tab-root) screens. */
  showBackButton?: boolean;
  onBackPress?: () => void;
  /** Modal presentations render a close (X) icon instead of the chevron. */
  isModal?: boolean;
}

export const CustomerScreenHeader: React.FC<CustomerScreenHeaderProps> = ({
  title,
  subtitle,
  showNotification = false,
  onNotificationPress,
  notificationCount = 0,
  showProfile = false,
  onProfilePress,
  showBackButton = false,
  onBackPress,
  isModal = false,
}) => {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.header,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.headerTopRow}>
        <View style={styles.headerLeft}>
          {showBackButton && (
            <TouchableOpacity
              onPress={onBackPress}
              style={styles.backButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={isModal ? 'Close' : 'Back'}
            >
              <Icon name={isModal ? 'close' : 'back'} size={24} color={colors.text} />
            </TouchableOpacity>
          )}
          <Logo size="sm" style={styles.headerLogo} />
        </View>
        <View style={styles.headerRight}>
          {showNotification && (
            <TouchableOpacity
              onPress={onNotificationPress}
              style={styles.iconButton}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel={
                notificationCount > 0
                  ? `Notifications, ${notificationCount} unread`
                  : 'Notifications'
              }
            >
              <Icon
                name={notificationCount > 0 ? 'notifications' : 'notifications-outline'}
                size={22}
                color={colors.text}
              />
              {notificationCount > 0 && (
                <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                  <Text style={styles.badgeText}>
                    {notificationCount > 9 ? '9+' : notificationCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          {showProfile && (
            <TouchableOpacity
              onPress={onProfilePress}
              style={styles.iconButton}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
            >
              <Icon name="profile-outline" size={22} color={colors.text} />
            </TouchableOpacity>
          )}
        </View>
      </View>
      {!!(title || subtitle) && (
        <View style={styles.headerTitleRow}>
          {!!title && (
            <Text style={[styles.headerTitle, { color: colors.text }]}>{title}</Text>
          )}
          {!!subtitle && (
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {subtitle}
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Section header                                                      */
/* ------------------------------------------------------------------ */

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  actionLabel,
  onAction,
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {actionLabel && onAction && (
        <TouchableOpacity onPress={onAction} hitSlop={{ top: 8, bottom: 8 }}>
          <Text style={[styles.sectionAction, { color: colors.accent }]}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Quick action tile                                                   */
/* ------------------------------------------------------------------ */

interface QuickActionProps {
  iconName: IconName;
  label: string;
  onPress: () => void;
}

export const QuickAction: React.FC<QuickActionProps> = ({
  iconName,
  label,
  onPress,
}) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[
        styles.quickAction,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={[styles.quickActionIcon, { backgroundColor: `${colors.accent}1A` }]}>
        <Icon name={iconName} size={22} color={colors.accent} />
      </View>
      <Text
        style={[styles.quickActionLabel, { color: colors.text }]}
        numberOfLines={2}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

/* ------------------------------------------------------------------ */
/* Route line (origin -> destination)                                  */
/* ------------------------------------------------------------------ */

interface RouteLineProps {
  origin: string;
  destination: string;
}

export const RouteLine: React.FC<RouteLineProps> = ({ origin, destination }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.routeLine}>
      <View style={[styles.stopRow, { borderColor: colors.border }]}>
        <View style={styles.stopColumn}>
          <View style={[styles.stopDot, { backgroundColor: colors.success }]} />
          <View style={[styles.stopDash, { backgroundColor: colors.border }]} />
        </View>
        <View style={styles.stopTexts}>
          <Text style={[styles.stopText, { color: colors.text }]} numberOfLines={1}>
            {origin}
          </Text>
          <Text style={[styles.stopText, { color: colors.text }]} numberOfLines={1}>
            {destination}
          </Text>
        </View>
      </View>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Load card                                                           */
/* ------------------------------------------------------------------ */

interface LoadCardProps {
  load: Load;
  onPress?: () => void;
}

export const LoadCard: React.FC<LoadCardProps> = ({ load, onPress }) => {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.8 : 1}
    >
      <View style={styles.cardTopRow}>
        <Text style={[styles.cardId, { color: colors.textMuted }]}>{load.id}</Text>
        <StatusBadge status={load.status} />
      </View>

      <RouteLine origin={load.from} destination={load.to} />

      <View style={styles.metaRow}>
        <MetaChip iconName="calendar" label={load.pickupDate ?? load.date} />
        <MetaChip iconName="fleet-outline" label={`${load.trucks} × ${load.truckType}`} />
      </View>
      <View style={styles.metaRow}>
        <MetaChip iconName="package" label={load.cargo} flexible />
        {load.weightTons != null && (
          <MetaChip iconName="scale" label={`${load.weightTons} t`} />
        )}
      </View>

      <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
        <Text style={[styles.price, { color: colors.primary }]}>
          {load.price || 'Pending Quote'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

/* ------------------------------------------------------------------ */
/* Order card                                                          */
/* ------------------------------------------------------------------ */

interface OrderCardProps {
  order: Order;
  onTrack?: () => void;
  onPress?: () => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, onTrack, onPress }) => {
  const { colors } = useTheme();
  const workflow = effectiveWorkflowStatus(order);
  const trackable =
    !!onTrack &&
    !['Order Created', 'Completed', 'Cancelled', 'Delivered'].includes(workflow);

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.8 : 1}
    >
      <View style={styles.cardTopRow}>
        <Text style={[styles.cardId, { color: colors.textMuted }]}>
          {order.id} · {order.orderDate}
        </Text>
        <StatusBadge status={workflow} />
      </View>

      <RouteLine origin={order.pickup} destination={order.delivery} />

      <View style={styles.metaRow}>
        <MetaChip iconName="package" label={order.cargo} flexible />
        <MetaChip iconName="scale" label={order.quantity} />
      </View>
      <View style={styles.metaRow}>
        {!!order.vehicleNumber && (
          <MetaChip iconName="vehicle-outline" label={order.vehicleNumber} />
        )}
        {!!order.driverName && (
          <MetaChip iconName="driver-outline" label={order.driverName} flexible />
        )}
      </View>

      <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
        <Text style={[styles.price, { color: colors.primary }]}>
          {order.amount > 0 ? formatCurrency(order.amount) : '—'}
        </Text>
        <View style={styles.footerRight}>
          {(order.paymentStatus ?? 'pending') === 'paid' ? (
            <Text style={[styles.paidTag, { color: colors.success }]}>Paid</Text>
          ) : (
            <Text style={[styles.paidTag, { color: colors.warning }]}>Payment Pending</Text>
          )}
          {trackable && (
            <TouchableOpacity
              style={[styles.trackButton, { backgroundColor: colors.accent }]}
              onPress={onTrack}
              activeOpacity={0.8}
            >
              <Icon name="map" size={14} color="#FFFFFF" />
              <Text style={styles.trackButtonText}>Track</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

/* ------------------------------------------------------------------ */
/* Meta chip                                                           */
/* ------------------------------------------------------------------ */

interface MetaChipProps {
  iconName: IconName;
  label: string;
  flexible?: boolean;
}

export const MetaChip: React.FC<MetaChipProps> = ({ iconName, label, flexible }) => {
  const { colors } = useTheme();
  if (!label) return null;
  return (
    <View
      style={[
        styles.metaChip,
        { backgroundColor: colors.background },
        flexible && styles.metaChipFlexible,
      ]}
    >
      <Icon name={iconName} size={13} color={colors.textSecondary} />
      <Text
        style={[styles.metaChipText, { color: colors.textSecondary }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Segmented tabs                                                      */
/* ------------------------------------------------------------------ */

interface SegmentedTabsProps<T extends string> {
  tabs: readonly T[];
  value: T;
  onChange: (tab: T) => void;
}

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
}: SegmentedTabsProps<T>) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.segmentWrap,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      {tabs.map(tab => {
        const active = tab === value;
        return (
          <TouchableOpacity
            key={tab}
            style={[styles.segmentItem, active && { backgroundColor: colors.primary }]}
            onPress={() => onChange(tab)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? '#FFFFFF' : colors.textSecondary },
              ]}
              numberOfLines={1}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Chip select (single-choice option chips)                            */
/* ------------------------------------------------------------------ */

interface ChipSelectProps {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
}

export const ChipSelect: React.FC<ChipSelectProps> = ({
  options,
  value,
  onChange,
  error,
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.chipWrap}>
      {options.map(option => {
        const active = option === value;
        return (
          <TouchableOpacity
            key={option}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.primary : colors.surface,
                borderColor: error
                  ? colors.error
                  : active
                    ? colors.primary
                    : colors.border,
              },
            ]}
            onPress={() => onChange(option)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.chipText,
                { color: active ? '#FFFFFF' : colors.textSecondary },
              ]}
              numberOfLines={1}
            >
              {option}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Info row                                                            */
/* ------------------------------------------------------------------ */

interface InfoRowProps {
  iconName: IconName;
  label: string;
  value: string;
}

export const InfoRow: React.FC<InfoRowProps> = ({ iconName, label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Icon name={iconName} size={18} color={colors.textMuted} />
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
};

/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogo: {},
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    padding: 8,
    marginLeft: 8,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  headerTitleRow: {
    marginTop: 16,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionAction: {
    fontSize: 14,
    fontWeight: '600',
  },
  quickAction: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginHorizontal: 6,
    minHeight: 100,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickActionLabel: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  routeLine: {
    marginVertical: 12,
  },
  stopRow: {
    flexDirection: 'row',
    borderLeftWidth: 2,
    marginLeft: 4,
    paddingLeft: 16,
    paddingVertical: 2,
  },
  stopColumn: {
    position: 'absolute',
    left: -6,
    top: 8,
    bottom: 8,
    alignItems: 'center',
  },
  stopDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  stopDash: {
    flex: 1,
    width: 2,
    marginTop: 3,
    borderRadius: 2,
  },
  stopTexts: {
    flex: 1,
    gap: 12,
  },
  stopText: {
    fontSize: 16,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  cardId: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
    flex: 1,
    marginRight: 10,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    maxWidth: '100%',
  },
  metaChipFlexible: {
    flexShrink: 1,
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 12,
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paidTag: {
    fontSize: 12,
    fontWeight: '700',
  },
  trackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  trackButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    marginHorizontal: 16,
    marginVertical: 12,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  infoLabel: {
    fontSize: 15,
    marginLeft: 14,
    flex: 1,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '700',
    maxWidth: '55%',
    textAlign: 'right',
  },
});