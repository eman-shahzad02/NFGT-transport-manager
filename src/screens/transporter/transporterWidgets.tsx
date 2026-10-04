import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import Icon from '../../components/Icon';
import Logo from '../../components/brand/Logo';
import StatusBadge from '../../components/ui/StatusBadge';
import { Load, Order, Trip } from '../../types/data';
import { effectiveWorkflowStatus } from '../../services/driverService';
import { tripMargin, ReverseLoadMatch } from '../../services/transporterService';
import { formatMoney } from '../driver/driverWidgets';
import { LOCALE } from '../../constants/locale';

/**
 * Shared phone-width content column — the ONE centered container every
 * transporter screen aligns to (headers, cards, lists, CTAs). Spread it into
 * a screen's scroll/flat-list contentContainerStyle (or root View) so Expo Web
 * renders a centered mobile app instead of a stretched dashboard:
 *
 *   contentContainerStyle={[styles.scroll, ...SCREEN_WIDTH]}
 */
export const SCREEN_WIDTH: ViewStyle = {
  width: '100%',
  maxWidth: 560,
  alignSelf: 'center',
};

/* ------------------------------------------------------------------ */
/* Shared transporter-panel widgets                                    */
/* ------------------------------------------------------------------ */

interface TransporterScreenHeaderProps {
  title?: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  /** Leading back / close control for pushed (non-tab-root) screens. */
  showBackButton?: boolean;
  onBackPress?: () => void;
  /** Modal presentations render a close (X) icon instead of the chevron. */
  isModal?: boolean;
}

export const TransporterScreenHeader: React.FC<TransporterScreenHeaderProps> = ({
  title,
  subtitle,
  rightAction,
  showBackButton = false,
  onBackPress,
  isModal = false,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
        // Notch-safe top padding + shared phone-width column on large screens.
        { paddingTop: insets.top + 12 },
        SCREEN_WIDTH,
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
          <Logo size="sm" />
        </View>
        <View style={styles.headerRight}>{rightAction}</View>
      </View>
      {!!(title || subtitle) && (
        <View style={styles.headerTitleRow}>
          {!!title && (
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {title}
            </Text>
          )}
          {!!subtitle && (
            <Text
              style={[styles.headerSubtitle, { color: colors.textSecondary }]}
            >
              {subtitle}
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

export const QuickActionButton: React.FC<{
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  onPress: () => void;
}> = ({ icon, label, onPress }) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[
        styles.quickItem,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View
        style={[styles.quickIconWrap, { backgroundColor: `${colors.accent}1A` }]}
      >
        <Icon name={icon} size={21} color={colors.accent} />
      </View>
      <Text
        style={[styles.quickLabel, { color: colors.text }]}
        numberOfLines={2}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};


export type TruckStateTone = 'success' | 'info' | 'warning' | 'default';

export const TruckCard: React.FC<{
  number: string;
  type: string;
  driver: string;
  stateLabel: string;
  stateTone: TruckStateTone;
  onPress?: () => void;
}> = ({ number, type, driver, stateLabel, stateTone, onPress }) => {
  const { colors } = useTheme();
  const toneColor =
    stateTone === 'success'
      ? colors.success
      : stateTone === 'info'
        ? colors.info
        : stateTone === 'warning'
          ? colors.warning
          : colors.textSecondary;

  return (
    <TouchableOpacity
      style={[
        styles.truckCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      activeOpacity={onPress ? 0.8 : 1}
      onPress={onPress}
    >
      <View style={[styles.truckIconWrap, { backgroundColor: `${colors.primary}14` }]}>
        <Icon name="vehicle" size={22} color={colors.primary} />
      </View>
      <View style={styles.flex1}>
        <Text style={[styles.plate, { color: colors.text }]}>{number}</Text>
        <Text style={[styles.truckMeta, { color: colors.textSecondary }]} numberOfLines={1}>
          {type} · Driver: {driver || '-'}
        </Text>
      </View>
      <View style={[styles.stateChip, { backgroundColor: `${toneColor}1A` }]}>
        <Text style={[styles.stateChipText, { color: toneColor }]}>{stateLabel}</Text>
      </View>
      {!!onPress && <Icon name="forward" size={16} color={colors.textMuted} />}
    </TouchableOpacity>
  );
};

/* ------------------------------------------------------------------ */
/* Marketplace load card (grouped route board)                         */
/* ------------------------------------------------------------------ */

export const RouteLoadCard: React.FC<{
  load: Load;
  bookmarked: boolean;
  bidStatus?: 'pending' | 'accepted' | 'rejected' | null;
  /**
   * Approximate straight-line distance chip, e.g. '~18 km' or
   * 'Distance unknown'. Only passed while "Nearest first" sorting is active;
   * `null`/omitted renders the card exactly as before.
   */
  distanceLabel?: string | null;
  onToggleBookmark: () => void;
  onBid: () => void;
  onPress?: () => void;
}> = ({
  load,
  bookmarked,
  bidStatus = null,
  distanceLabel = null,
  onToggleBookmark,
  onBid,
  onPress,
}) => {
  const { colors } = useTheme();
  const bidActive = !!bidStatus;
  const CardWrapper = onPress ? TouchableOpacity : View;

  return (
    <CardWrapper
      style={[
        styles.loadCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.85}
    >
      <View style={styles.loadTopRow}>
        <View style={styles.routeBlock}>
          <View style={styles.routePinCol}>
            <View style={[styles.routeDot, { backgroundColor: colors.success }]} />
            <View style={[styles.routeLine, { backgroundColor: colors.border }]} />
            <View style={[styles.routeDot, { backgroundColor: colors.error }]} />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.routeCity, { color: colors.text }]} numberOfLines={1}>
              {load.from}
            </Text>
            <Text
              style={[styles.routeCity, { color: colors.text, marginTop: 14 }]}
              numberOfLines={1}
            >
              {load.to}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          onPress={onToggleBookmark}
          accessibilityRole="button"
          accessibilityState={{ selected: bookmarked }}
          accessibilityLabel={
            bookmarked ? 'Remove bookmark from this load' : 'Bookmark this load'
          }
        >
          <Icon
            name={bookmarked ? 'bookmark' : 'bookmark-outline'}
            size={20}
            color={bookmarked ? colors.accent : colors.textMuted}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.loadMetaRow}>
        <StatusBadge status={load.status} />
        <View
          style={[styles.catChip, { backgroundColor: `${colors.info}1A` }]}
        >
          <Text style={[styles.catChipText, { color: colors.info }]}>
            {load.category}
          </Text>
        </View>
        <View style={[styles.catChip, { backgroundColor: `${colors.accent}14` }]}>
          <Icon name="calendar" size={11} color={colors.accent} />
          <Text style={[styles.catChipText, { color: colors.accent }]}>
            {load.date}
          </Text>
        </View>
      </View>

      <Text style={[styles.loadPrice, { color: colors.primary }]}>
        {load.price}
      </Text>

      <View style={styles.chipRow}>
        {!!distanceLabel && (
          <View style={[styles.metaChip, { backgroundColor: colors.background }]}>
            <Icon name="location" size={13} color={colors.textSecondary} />
            <Text style={[styles.metaChipText, { color: colors.textSecondary }]}>
              {distanceLabel}
            </Text>
          </View>
        )}
        <View style={[styles.metaChip, { backgroundColor: colors.background }]}>
          <Icon name="vehicle-outline" size={13} color={colors.textSecondary} />
          <Text style={[styles.metaChipText, { color: colors.textSecondary }]}>
            {load.truckType} × {load.trucks}
          </Text>
        </View>
        <View style={[styles.metaChip, { backgroundColor: colors.background }]}>
          <Icon name="package" size={13} color={colors.textSecondary} />
          <Text
            style={[styles.metaChipText, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {load.cargo}
          </Text>
        </View>
      </View>

      <View style={[styles.loadFooter, { borderTopColor: colors.border }]}>
        <Text style={[styles.bidNote, { color: colors.textSecondary }]} numberOfLines={1}>
          {bidStatus === 'accepted'
            ? '✓ Your bid was accepted'
            : bidStatus === 'pending'
              ? 'Bid placed — awaiting response'
              : bidStatus === 'rejected'
                ? 'Previous bid not accepted'
                : 'Submit your quotation for this load'}
        </Text>
        {bidActive ? (
          <View style={[styles.bidPlacedBtn, { backgroundColor: `${colors.secondary}1A` }]}>
            <Icon name="check-circle" size={15} color={colors.secondary} />
            <Text style={[styles.bidPlacedText, { color: colors.secondary }]}>
              Bid Placed
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.bidBtn, { backgroundColor: colors.accent }]}
            onPress={onBid}
          >
            <Icon name="note" size={14} color="#FFFFFF" />
            <Text style={styles.bidBtnText}>Place Bid</Text>
          </TouchableOpacity>
        )}
      </View>
    </CardWrapper>
  );
};

/* ------------------------------------------------------------------ */
/* Reverse-load (return leg) card                                      */
/* ------------------------------------------------------------------ */

export const ReverseLoadCard: React.FC<{
  match: ReverseLoadMatch;
  onPress: () => void;
}> = ({ match, onPress }) => {
  const { colors } = useTheme();
  const { load } = match;

  return (
    <TouchableOpacity
      style={[
        styles.loadCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      onPress={onPress}
      activeOpacity={0.85}
      /*
       * NO `accessibilityRole="button"` on this outer wrapper.
       *
       * On web, react-native-web maps `accessibilityRole="button"` to a real
       * `<button>` element (`propsToAccessibilityComponent` ->
       * `roleComponents.button = 'button'`). The "View & Bid" control below
       * IS a button role, so a button role here would produce invalid HTML
       * (`<button>` inside `<button>`) and a React hydration warning:
       * "In HTML, <button> cannot be a descendant of <button>".
       *
       * Without the role the outer wrapper renders a plain <div>, which nests
       * a <button> legally. This is the same approach `RouteLoadCard` above
       * already uses, and both remain independently pressable.
       */
      accessibilityLabel={`Open return load ${load.id} from ${load.from} to ${load.to}`}
    >
      {/* Why it is a reverse load — the matched return leg. */}
      <View
        style={[styles.reverseBadge, { backgroundColor: `${colors.accent}1A` }]}
      >
        <Icon name="route" size={12} color={colors.accent} />
        <Text
          style={[styles.reverseBadgeText, { color: colors.accent }]}
          numberOfLines={1}
        >
          Matches your delivery to{' '}
          {match.matchedCity.split(',')[0]} · {match.matchedOrderId}
        </Text>
      </View>

      <View style={styles.loadTopRow}>
        <View style={styles.routeBlock}>
          <View style={styles.routePinCol}>
            <View style={[styles.routeDot, { backgroundColor: colors.success }]} />
            <View style={[styles.routeLine, { backgroundColor: colors.border }]} />
            <View style={[styles.routeDot, { backgroundColor: colors.error }]} />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.routeCity, { color: colors.text }]} numberOfLines={1}>
              {load.from}
            </Text>
            <Text
              style={[styles.routeCity, { color: colors.text, marginTop: 14 }]}
              numberOfLines={1}
            >
              {load.to}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.loadMetaRow}>
        <StatusBadge status={load.status} />
        <View style={[styles.catChip, { backgroundColor: `${colors.info}1A` }]}>
          <Text style={[styles.catChipText, { color: colors.info }]}>
            {load.category}
          </Text>
        </View>
        <View style={[styles.catChip, { backgroundColor: `${colors.accent}14` }]}>
          <Icon name="calendar" size={11} color={colors.accent} />
          <Text style={[styles.catChipText, { color: colors.accent }]}>
            {load.date}
          </Text>
        </View>
      </View>

      <Text style={[styles.loadPrice, { color: colors.primary }]}>{load.price}</Text>

      <View style={styles.chipRow}>
        <View style={[styles.metaChip, { backgroundColor: colors.background }]}>
          <Icon name="vehicle-outline" size={13} color={colors.textSecondary} />
          <Text style={[styles.metaChipText, { color: colors.textSecondary }]}>
            {load.truckType} × {load.trucks}
          </Text>
        </View>
        <View style={[styles.metaChip, { backgroundColor: colors.background }]}>
          <Icon name="package" size={13} color={colors.textSecondary} />
          <Text
            style={[styles.metaChipText, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {load.cargo}
          </Text>
        </View>
      </View>

      <View style={[styles.loadFooter, { borderTopColor: colors.border }]}>
        <Text style={[styles.bidNote, { color: colors.textSecondary }]} numberOfLines={1}>
          Keep the return leg earning
        </Text>
        <TouchableOpacity
          style={[styles.bidBtn, { backgroundColor: colors.accent }]}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`View and bid on return load ${load.id}`}
        >
          <Icon name="note" size={14} color="#FFFFFF" />
          <Text style={styles.bidBtnText}>View &amp; Bid</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

/* ------------------------------------------------------------------ */
/* Transporter order card (with inline workflow banners as children)   */
/* ------------------------------------------------------------------ */

export const TransporterOrderCard: React.FC<{
  order: Order;
  trip?: Trip | null;
  onPress?: () => void;
  children?: React.ReactNode;
}> = ({ order, trip, onPress, children }) => {
  const { colors } = useTheme();
  const margin = tripMargin(order, trip);
  const completed = order.status === 'completed';
  const CardWrapper = onPress ? TouchableOpacity : View;

  return (
    <CardWrapper
      style={[
        styles.orderCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.85}
    >
      <View style={styles.orderTopRow}>
        <View style={styles.flex1}>
          <Text style={[styles.orderId, { color: colors.text }]}>
            {order.id}
          </Text>
          <Text
            style={[styles.orderCompany, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {order.customer} · {order.orderDate}
          </Text>
        </View>
        <StatusBadge status={effectiveWorkflowStatus(order)} />
      </View>

      <View style={styles.routeRow}>
                        <Icon name="location" size={15} color={colors.secondary} />
        <Text style={[styles.routeText, { color: colors.text }]} numberOfLines={1}>
          {order.pickup}, {LOCALE.country}
        </Text>
      </View>
      <View style={styles.routeRow}>
        <Icon name="location" size={15} color={colors.error} />
        <Text style={[styles.routeText, { color: colors.text }]} numberOfLines={1}>
          {order.delivery}, {LOCALE.country}
        </Text>
      </View>

      <View style={[styles.orderFooter, { borderTopColor: colors.border }]}>
        <View style={styles.flex1}>
          <Text style={[styles.assignLine, { color: colors.textSecondary }]} numberOfLines={1}>
            {trip?.vehicle ?? order.vehicleNumber ?? 'No truck assigned'}
            {(trip?.driver ?? order.driverName)
              ? ` · ${trip?.driver ?? order.driverName}`
              : ''}
          </Text>
          {!completed && (
            <Text style={[styles.pendingNote, { color: colors.warning }]}>
              Earnings on delivery
            </Text>
          )}
        </View>
        <Text
          style={[
            styles.marginValue,
            { color: completed ? colors.secondary : colors.primary },
          ]}
        >
          {formatMoney(margin)}
        </Text>
      </View>

      {!!children && <View style={styles.bannerWrap}>{children}</View>}
    </CardWrapper>
  );
};

const styles = StyleSheet.create({
  header: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitleRow: {
    marginTop: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  flex1: {
    flex: 1,
  },
  quickItem: {
    width: '31%',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  quickIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  truckCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  truckIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plate: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  truckMeta: {
    fontSize: 12.5,
    marginTop: 2,
  },
  stateChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  stateChipText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  loadCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  reverseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  reverseBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  loadTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  loadRoute: {
    fontSize: 16.5,
    fontWeight: '800',
    flex: 1,
  },
  loadMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  catChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  catChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  routeBlock: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  routePinCol: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 4,
  },
  routeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  routeLine: {
    width: 2,
    flex: 1,
    minHeight: 12,
    marginVertical: 2,
    borderRadius: 1,
  },
  routeCity: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  loadPrice: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: '100%',
    flexShrink: 1,
  },
  metaChipText: {
    fontSize: 11.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  loadFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 11,
  },
  bidNote: {
    flex: 1,
    fontSize: 12,
  },
  bidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
  },
  bidBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  bidPlacedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },
  bidPlacedText: {
    fontSize: 13,
    fontWeight: '700',
  },
  orderCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  orderTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderId: {
    fontSize: 15,
    fontWeight: '800',
  },
  orderCompany: {
    fontSize: 12.5,
    marginTop: 2,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  routeText: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  orderFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 11,
  },
  assignLine: {
    fontSize: 12.5,
  },
  pendingNote: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  marginValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  bannerWrap: {
    marginTop: 10,
  },
});
