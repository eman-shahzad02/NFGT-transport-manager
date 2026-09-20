import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, Shadows, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

/**
 * Small icon-tile tints. These are the ONLY place a semantic colour is used in
 * the activity list — the surrounding card stays warm ivory/brown.
 */
export type ActivityTone = 'brand' | 'order' | 'payment' | 'success' | 'muted';

interface ActivityRowProps {
  icon: IconName;
  title: string;
  subtitle?: string;
  /** Pre-formatted relative time, e.g. "2h ago". */
  timeAgo?: string;
  tone?: ActivityTone;
  last?: boolean;
  onPress?: () => void;
}

/**
 * A "Recent Activity" row: tinted rounded-square icon tile, bold title, muted
 * subtitle and the time-ago on the far right.
 */
export const ActivityRow: React.FC<ActivityRowProps> = ({
  icon,
  title,
  subtitle,
  timeAgo,
  tone = 'brand',
  last = false,
  onPress,
}) => {
  const { colors } = useTheme();

  const toneMap: Record<ActivityTone, { bg: string; fg: string }> = {
    // New load posted → soft brown-orange
    brand: { bg: colors.tintWarning, fg: colors.primary },
    // Order updated → soft blue-grey
    order: { bg: colors.tintInfo, fg: colors.info },
    // Payment received → soft green
    payment: { bg: colors.tintSuccess, fg: colors.success },
    success: { bg: colors.tintSuccess, fg: colors.success },
    muted: { bg: colors.surfaceLight, fg: colors.textSecondary },
  };
  const { bg, fg } = toneMap[tone];

  const content = (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: 1, borderBottomColor: colors.border },
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: bg }]}>
        <Icon name={icon} size={18} color={fg} />
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {!!timeAgo && (
        <Text style={[styles.time, { color: colors.textMuted }]}>{timeAgo}</Text>
      )}
    </View>
  );

  return (
    <View style={[styles.card, Shadows.soft, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {onPress ? (
        <TouchableOpacity onPress={onPress} activeOpacity={0.8} accessibilityRole="button">
          {content}
        </TouchableOpacity>
      ) : (
        content
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Layout.screenPadding,
    marginBottom: 8,
    borderRadius: Layout.cardRadius,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: Layout.iconTileRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: TypeScale.body.fontSize,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: TypeScale.caption.fontSize,
  },
  time: {
    fontSize: TypeScale.caption.fontSize,
    fontWeight: '500',
  },
});

export default ActivityRow;
