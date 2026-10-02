import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Icon from '../Icon';
import { EDDResult, EDDStatus } from '../../utils/eta';

/**
 * Presentation for the calculated EDD (see utils/eta.ts).
 *
 * Lives beside the other shared UI primitives so every panel renders the
 * On Time / Delayed / Early / Scheduled indicator identically instead of each
 * screen re-implementing its own pill.
 */

type ThemeColors = ReturnType<typeof useTheme>['colors'];

/** Tone per state — one source so the badge never drifts between screens. */
const EDD_TONE: Record<EDDStatus, keyof ThemeColors> = {
  'On Time': 'success',
  Delayed: 'warning',
  Early: 'info',
  Scheduled: 'textSecondary',
};

const EDD_ICON: Record<EDDStatus, 'check-circle' | 'warning' | 'trending-up' | 'calendar'> = {
  'On Time': 'check-circle',
  Delayed: 'warning',
  Early: 'trending-up',
  Scheduled: 'calendar',
};

interface EDDBadgeProps {
  status: EDDStatus;
  /** Optional variance suffix, e.g. "1h 12m late". */
  detail?: string;
}

/** Compact On Time / Delayed / Early / Scheduled pill. */
export const EDDBadge: React.FC<EDDBadgeProps> = ({ status, detail }) => {
  const { colors } = useTheme();
  const tone = colors[EDD_TONE[status]];

  return (
    <View
      style={[styles.eddBadge, { backgroundColor: `${tone}1F` }]}
      accessibilityRole="text"
      accessibilityLabel={`Delivery status ${status}${detail ? `, ${detail}` : ''}`}
    >
      <Icon name={EDD_ICON[status]} size={12} color={tone} />
      <Text style={[styles.eddBadgeText, { color: tone }]} numberOfLines={1}>
        {detail ? `${status} · ${detail}` : status}
      </Text>
    </View>
  );
};

interface EDDLineProps {
  edd: EDDResult;
  /** Lead-in shown before the target, e.g. "EDD". Defaults to "EDD". */
  label?: string;
  /** Hide the variance pill (screens with a tighter layout). */
  hideStatus?: boolean;
  /** Show the pill even for `Scheduled` (no variance computed yet). */
  showScheduled?: boolean;
  /** "1h 12m late" / "20m early" suffix for the pill. */
  detail?: string;
}

/** "EDD 10 Sep, 08:30" plus the status pill, for inline detail rows. */
export const EDDLine: React.FC<EDDLineProps> = ({
  edd,
  label = 'EDD',
  hideStatus = false,
  showScheduled = false,
  detail,
}) => {
  const { colors } = useTheme();
  const withBadge = !hideStatus && (showScheduled || edd.status !== 'Scheduled');

  return (
    <View style={styles.eddLineRow}>
      <Icon name="calendar" size={14} color={colors.textSecondary} />
      <Text style={[styles.eddLineText, { color: colors.text }]} numberOfLines={1}>
        {label} {edd.display}
      </Text>
      {withBadge && <EDDBadge status={edd.status} detail={detail} />}
    </View>
  );
};

const styles = StyleSheet.create({
  eddBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  eddBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  eddLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  eddLineText: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
});

export default EDDBadge;