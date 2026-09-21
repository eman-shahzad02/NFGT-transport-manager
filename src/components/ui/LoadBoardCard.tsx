import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, Shadows, TypeScale } from '../../theme/theme';
import { formatCurrency } from '../../utils/currency';
import Icon from '../Icon';

interface LoadBoardCardProps {
  from: string;
  to: string;
    /** Amount in the locale currency (AED), rendered via the shared helper. */
  amount: number;
  /** Muted meta line, e.g. "FTL · 20 Tons · 1,200 km". */
  meta?: string;
  /** Small gold chips, e.g. ["Spot Bid", "Expires in 12h"]. */
  chips?: string[];
  /** Expired loads can still be viewed but NOT bid on. */
  expired?: boolean;
  /** Label of the primary action when a bid already exists. */
  bidLabel?: string;
  onViewDetails: () => void;
  onBid?: () => void;
}

/**
 * Load Board / marketplace card (transporter panel).
 *
 * Bold route with an arrow on the left, price in bold on the right, a muted
 * meta line, small gold chips, then two equal-width buttons: outlined
 * "View Details" and filled brown "Bid". Expired loads disable the Bid button.
 */
export const LoadBoardCard: React.FC<LoadBoardCardProps> = ({
  from,
  to,
  amount,
  meta,
  chips = [],
  expired = false,
  bidLabel = 'Bid',
  onViewDetails,
  onBid,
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
        <Text style={[styles.route, { color: colors.text }]} numberOfLines={2}>
          {from} <Text style={{ color: colors.textSecondary }}>→</Text> {to}
        </Text>
        <Text style={[styles.price, { color: colors.text }]} numberOfLines={1}>
          {formatCurrency(amount)}
        </Text>
      </View>

      {!!meta && (
        <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
          {meta}
        </Text>
      )}

      {chips.length > 0 && (
        <View style={styles.chipRow}>
          {chips.map((chip) => (
            <View
              key={chip}
              style={[
                styles.chip,
                { backgroundColor: colors.chipBackground, borderColor: colors.chipBorder },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.chipText }]}>{chip}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.outlineBtn, { borderColor: colors.border, backgroundColor: colors.surfaceLight }]}
          activeOpacity={0.8}
          onPress={onViewDetails}
          accessibilityRole="button"
          accessibilityLabel={`View details for ${from} to ${to}`}
        >
          <Text style={[styles.outlineText, { color: colors.text }]}>View Details</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.fillBtn,
            { backgroundColor: expired ? colors.border : colors.primary },
          ]}
          activeOpacity={expired ? 1 : 0.85}
          disabled={expired || !onBid}
          onPress={onBid}
          accessibilityRole="button"
          accessibilityState={{ disabled: expired || !onBid }}
          accessibilityLabel={expired ? 'Bidding closed, load expired' : bidLabel}
        >
          <View style={styles.fillInner}>
            {!expired && <Icon name="earnings" size={16} color="#FFFFFF" />}
            <Text style={[styles.fillText, { color: expired ? colors.textMuted : '#FFFFFF' }]}>
              {expired ? 'Expired' : bidLabel}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Layout.screenPadding,
    marginBottom: 12,
    borderRadius: Layout.cardRadius,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  route: {
    flex: 1,
    fontSize: TypeScale.bodyLarge.fontSize,
    fontWeight: '700',
  },
  price: {
    fontSize: TypeScale.bodyLarge.fontSize,
    fontWeight: '800',
  },
  meta: {
    fontSize: TypeScale.caption.fontSize,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderRadius: Layout.chipRadius,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  outlineBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Layout.buttonRadius,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineText: {
    fontSize: TypeScale.body.fontSize,
    fontWeight: '600',
  },
  fillBtn: {
    flex: 1,
    borderRadius: Layout.buttonRadius,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fillText: {
    fontSize: TypeScale.body.fontSize,
    fontWeight: '700',
  },
});

export default LoadBoardCard;
