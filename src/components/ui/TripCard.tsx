import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, Shadows, TypeScale } from '../../theme/theme';
import Icon from '../Icon';
import PrimaryButton from './PrimaryButton';

interface TripCardProps {
  /** Real trip / order id, e.g. "TRP-1042". */
  tripId: string;
  /** Status label rendered as the small gold chip, e.g. "In Progress". */
  statusLabel: string;
  from: string;
  to: string;
  /** Extra muted line under the route (vehicle, cargo, ETA...). */
  meta?: string;
  ctaLabel?: string;
  onPress?: () => void;
}

/**
 * Driver home "Today's Trip" card: trip id on the left with a small gold status
 * chip on the right, a route line with a location icon, then a full-width
 * brown button.
 */
export const TripCard: React.FC<TripCardProps> = ({
  tripId,
  statusLabel,
  from,
  to,
  meta,
  ctaLabel = 'View Trip Details',
  onPress,
}) => {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        Shadows.soft,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.topRow}>
        <Text style={[styles.tripId, { color: colors.text }]} numberOfLines={1}>
          {tripId}
        </Text>
        <View
          style={[
            styles.chip,
            { backgroundColor: colors.chipBackground, borderColor: colors.chipBorder },
          ]}
        >
          <Text style={[styles.chipText, { color: colors.chipText }]}>{statusLabel}</Text>
        </View>
      </View>

      <View style={styles.routeRow}>
        <Icon name="location" size={16} color={colors.primary} />
        <Text style={[styles.route, { color: colors.text }]} numberOfLines={2}>
          {from} <Text style={{ color: colors.textSecondary }}>→</Text> {to}
        </Text>
      </View>

      {!!meta && (
        <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={2}>
          {meta}
        </Text>
      )}

      {!!onPress && (
        <PrimaryButton title={ctaLabel} onPress={onPress} style={styles.cta} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Layout.screenPadding,
    borderRadius: Layout.cardRadius,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tripId: {
    fontSize: TypeScale.bodyLarge.fontSize,
    fontWeight: '700',
  },
  chip: {
    borderRadius: Layout.chipRadius,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  route: {
    flex: 1,
    fontSize: TypeScale.bodyLarge.fontSize,
    fontWeight: '600',
  },
  meta: {
    fontSize: TypeScale.caption.fontSize,
    marginTop: -4,
  },
  cta: {
    marginTop: 4,
    borderRadius: Layout.buttonRadius,
  },
});

export default TripCard;
