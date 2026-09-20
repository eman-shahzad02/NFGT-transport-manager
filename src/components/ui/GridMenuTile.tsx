import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, Shadows, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

export interface GridMenuEntry {
  key: string;
  icon: IconName;
  label: string;
  onPress: () => void;
}

/**
 * One tile of the Admin "Operations" 3x3 grid: a big outlined brown icon with a
 * centred label underneath, on a soft ivory card.
 */
export const GridMenuTile: React.FC<Omit<GridMenuEntry, 'key'> & { width?: number }> = ({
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
      <Icon name={icon} size={26} color={colors.primary} />
      <Text style={[styles.label, { color: colors.text }]} numberOfLines={2}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

/** Computes an identical tile width for a fixed N-column grid. */
export const gridTileWidth = (screenWidth: number, columns = 3, gap = 12): number => {
  const available =
    Math.min(screenWidth, Layout.contentMaxWidth) - Layout.screenPadding * 2;
  return Math.floor((available - gap * (columns - 1)) / columns);
};

const styles = StyleSheet.create({
  tile: {
    borderRadius: Layout.cardRadius,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 84,
  },
  label: {
    fontSize: TypeScale.caption.fontSize,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default GridMenuTile;
