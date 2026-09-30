import React from 'react';
import {
  Dimensions,
  DimensionValue,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, Shadows, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

export interface QuickAction {
  key: string;
  icon: IconName;
  label: string;
  onPress: () => void;
}

interface QuickActionTileProps extends Omit<QuickAction, 'key'> {
  /** Fixed width so every tile in a grid stays identical. */
  width?: DimensionValue;
}

/**
 * Ivory rounded-square quick action: outlined brown icon on top, 2-line
 * caption underneath. Use inside `QuickActionGrid` so every tile is the SAME
 * size — the previous flex-wrap layout stretched the last tile to full width
 * when a row was not full.
 */
export const QuickActionTile: React.FC<QuickActionTileProps> = ({
  icon,
  label,
  onPress,
  width,
}) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[
        styles.tile,
        Shadows.soft,
        { backgroundColor: colors.surface, borderColor: colors.border },
        width !== undefined ? { width } : undefined,
      ]}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon name={icon} size={22} color={colors.primary} />
      <Text style={[styles.label, { color: colors.text }]} numberOfLines={2}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

/**
 * Left-aligned, fixed-column grid.
 *
 * Every tile gets an IDENTICAL explicit width, computed from the real content
 * width (screen width capped at the app column). That fixes the previous
 * `flex: 1` behaviour where a lone tile in the last row stretched to full
 * width, and keeps the last row left-aligned.
 */
export const QuickActionGrid: React.FC<{
  actions: QuickAction[];
  columns?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ actions, columns = 3, gap = 12, style }) => {
  // Match the centred web column so tiles never overflow it.
  const columnWidth = Math.min(Dimensions.get('window').width, Layout.contentMaxWidth);
  // On web `AppShell` draws 1px side borders on the centred column, so its
  // inner grid is 2px narrower than `contentMaxWidth`. Without this allowance
  // 3 columns land on a 0.33px overflow and the row wraps to 2. Native phones
  // have no such borders, so their maths is unchanged.
  const borderAllowance = Platform.OS === 'web' ? 2 : 0;
  const available =
    columnWidth - borderAllowance - Layout.screenPadding * 2;
  const tileWidth = Math.floor((available - gap * (columns - 1)) / columns);

  return (
    <View
      style={[
        styles.grid,
        { gap, paddingHorizontal: Layout.screenPadding },
        style,
      ]}
    >
      {actions.map((action) => (
        <QuickActionTile
          key={action.key}
          icon={action.icon}
          label={action.label}
          onPress={action.onPress}
          width={tileWidth}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // Keeps the last row left-aligned rather than centred/stretched.
    justifyContent: 'flex-start',
  },
  tile: {
    borderRadius: Layout.cardRadius,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    minHeight: 86,
  },
  label: {
    fontSize: TypeScale.caption.fontSize,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default QuickActionTile;
