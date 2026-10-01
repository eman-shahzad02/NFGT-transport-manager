import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { TypeScale } from '../../theme/theme';
import Icon from '../Icon';

/**
 * Star rating primitives built from the app icon set.
 *
 * There is no star-rating package in this project, so a rating is always a
 * row of `star` / `star-outline` glyphs from the shared Icon component —
 * the same approach the rest of the UI takes for every other icon.
 */

interface StarRowProps {
  /** 1-5. Values are rounded and clamped, so 0 renders as an empty row. */
  stars: number;
  size?: number;
  /** Icon size above 16px on web should keep its own gap; this is the default. */
  gap?: number;
}

/** Read-only row of stars. Filled up to `stars`, outlined for the rest. */
export const StarRow: React.FC<StarRowProps> = ({ stars, size = 16, gap = 3 }) => {
  const { colors } = useTheme();
  const filled = Math.min(5, Math.max(0, Math.round(stars)));

  return (
    <View style={styles.row} accessibilityRole="image" accessibilityLabel={`${filled} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(value => (
        <Icon
          key={value}
          name={value <= filled ? 'star' : 'star-outline'}
          size={size}
          color={value <= filled ? colors.accent : colors.textMuted}
        />
      ))}
    </View>
  );
};

/** Compact "stars + number" line used on profiles and dashboards. */
export const StarRating: React.FC<{ stars: number; count?: number; size?: number }> = ({
  stars,
  count,
  size = 15,
}) => {
  const { colors } = useTheme();

  return (
    <View style={styles.inlineRow}>
      <StarRow stars={stars} size={size} />
      <Text style={[styles.value, { color: colors.text }]}>{stars.toFixed(1)}</Text>
      {count !== undefined && (
        <Text style={[styles.count, { color: colors.textSecondary }]}>
          {count} rating{count === 1 ? '' : 's'}
        </Text>
      )}
    </View>
  );
};

interface StarSelectorProps {
  value: number;
  onChange: (stars: number) => void;
  size?: number;
  disabled?: boolean;
}

/** Tappable 1-5 star picker used by the customer rating form. */
export const StarSelector: React.FC<StarSelectorProps> = ({
  value,
  onChange,
  size = 34,
  disabled = false,
}) => {
  const { colors } = useTheme();
  const selected = Math.min(5, Math.max(0, Math.round(value)));

  return (
    <View style={styles.selectorRow}>
      {[1, 2, 3, 4, 5].map(star => {
        const active = star <= selected;
        return (
          <TouchableOpacity
            key={star}
            disabled={disabled}
            onPress={() => onChange(star)}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`}
            accessibilityState={{ selected: active, disabled }}
            style={styles.starButton}
          >
            <Icon
              name={active ? 'star' : 'star-outline'}
              size={size}
              color={active ? colors.accent : colors.textMuted}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  value: {
    fontSize: TypeScale.bodyMedium.fontSize,
    fontWeight: '700',
  },
  count: {
    fontSize: TypeScale.caption.fontSize,
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  starButton: {
    paddingVertical: 4,
  },
});

export default StarRow;