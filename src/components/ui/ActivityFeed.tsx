import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Icon, { IconName } from '../Icon';
import EmptyState from './EmptyState';

export type ActivityTone = 'default' | 'success' | 'warning' | 'info';

export interface ActivityItem {
  key: string;
  icon: IconName;
  title: string;
  subtitle?: string;
  at: Date | null;
  tone?: ActivityTone;
}

/** Compact human-readable relative time ("just now", "2h ago", "2026-08-01"). */
export function timeAgo(date: Date | null): string {
  if (!date || isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toISOString().slice(0, 10);
}

interface ActivityFeedProps {
  items: ActivityItem[];
  emptyTitle?: string;
  emptyMessage?: string;
  maxItems?: number;
}

const TONE_COLOR_KEY: Record<ActivityTone, 'textSecondary' | 'success' | 'warning' | 'info'> = {
  default: 'textSecondary',
  success: 'success',
  warning: 'warning',
  info: 'info',
};

/**
 * Shared recent-activity timeline. Feed entries are built by each panel's
 * service from real store records (status events, bids, uploads...).
 */
const ActivityFeed: React.FC<ActivityFeedProps> = ({
  items,
  emptyTitle = 'No activity yet',
  emptyMessage,
  maxItems = 6,
}) => {
  const { colors } = useTheme();

  if (items.length === 0) {
    return <EmptyState icon="notifications-outline" title={emptyTitle} message={emptyMessage} />;
  }

  const visible = items.slice(0, maxItems);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {visible.map((item, index) => {
        const toneColor =
          colors[TONE_COLOR_KEY[item.tone ?? 'default']] ?? colors.textSecondary;
        const isLast = index === visible.length - 1;
        return (
          <View key={item.key} style={styles.row}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: toneColor }]}>
                <Icon name={item.icon} size={11} color="#FFFFFF" />
              </View>
              {!isLast && <View style={[styles.line, { backgroundColor: colors.border }]} />}
            </View>
            <View style={styles.texts}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              {!!item.subtitle && (
                <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              )}
            </View>
            <Text style={[styles.time, { color: colors.textMuted }]}>{timeAgo(item.at)}</Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginHorizontal: 16,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  rail: {
    width: 26,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  line: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    marginVertical: 2,
  },
  texts: {
    flex: 1,
    paddingLeft: 10,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 1,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11.5,
  },
  time: {
    fontSize: 11,
    paddingTop: 13,
  },
});

export default ActivityFeed;
