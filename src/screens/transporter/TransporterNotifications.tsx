import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Notification } from '../../types/data';
import {
  loadTransporterNotifications,
  markAllTransporterNotificationsRead,
  markTransporterNotificationRead,
  unreadNotificationCount,
} from '../../services/transporterService';
import { timeAgo } from '../../components/ui/ActivityFeed';
import Icon from '../../components/Icon';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type NotificationsProps = NativeStackScreenProps<
  TransporterStackParamList,
  'TransporterNotifications'
>;

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
] as const;

const TYPE_TONE: Record<
  Notification['type'],
  {
    icon: 'info' | 'check-circle' | 'warning' | 'close-circle';
    key: 'info' | 'success' | 'warning' | 'error';
  }
> = {
  info: { icon: 'info', key: 'info' },
  success: { icon: 'check-circle', key: 'success' },
  warning: { icon: 'warning', key: 'warning' },
  error: { icon: 'close-circle', key: 'error' },
};

/**
 * Transporter alert centre. Reads the shared notifications store and only
 * shows records addressed to this transporter; tapping marks them read.
 */
const TransporterNotifications: React.FC<NotificationsProps> = ({
  navigation,
}) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [items, setItems] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setError('');
      setItems(await loadTransporterNotifications(user));
    } catch (e) {
      console.error('Error loading transporter notifications:', e);
      setError('Could not load notifications. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const visible = useMemo(
    () => (filter === 'unread' ? items.filter(n => !n.isRead) : items),
    [items, filter]
  );
  const unread = unreadNotificationCount(items);

  /** Group alerts into Today / Earlier buckets for a scannable feed. */
  const groups = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const today: Notification[] = [];
    const earlier: Notification[] = [];
    visible.forEach(n => {
      const ts = new Date(n.createdAt).getTime();
      (isNaN(ts) || ts >= startOfToday.getTime() ? today : earlier).push(n);
    });
    return [
      { key: 'today', label: 'Today', items: today },
      { key: 'earlier', label: 'Earlier', items: earlier },
    ].filter(g => g.items.length > 0);
  }, [visible]);

  const handlePress = async (n: Notification) => {
    if (n.isRead) return;
    try {
      await markTransporterNotificationRead(n.id);
      setItems(prev =>
        prev.map(x => (x.id === n.id ? { ...x, isRead: true } : x))
      );
    } catch (e) {
      console.error('Failed to mark notification read:', e);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllTransporterNotificationsRead(items);
      setItems(prev => prev.map(x => ({ ...x, isRead: true })));
    } catch (e) {
      console.error('Failed to mark all notifications read:', e);
    }
  };

  const backAction = (
    <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
      <Text style={[styles.backText, { color: colors.primary }]}>Done</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Alerts" rightAction={backAction} />
        <LoadingState message="Loading alerts…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Alerts"
        subtitle={
          unread > 0
            ? `${unread} unread notification${unread === 1 ? '' : 's'}`
            : 'You are all caught up'
        }
        rightAction={backAction}
      />

      <View style={styles.filterRow}>
        {FILTERS.map(f => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: active ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
        {unread > 0 && (
          <TouchableOpacity
            style={styles.markAllBtn}
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={handleMarkAll}
          >
            <Text style={[styles.markAllText, { color: colors.accent }]}>
              Mark all read
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {error ? (
        <View style={styles.errorWrap}>
          <Icon name="warning" size={20} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
          <PrimaryButton title="Retry" onPress={load} style={styles.retryBtn} />
        </View>
      ) : visible.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title={filter === 'unread' ? 'No unread alerts' : 'No alerts yet'}
          message="Bid results, order updates, payment and document alerts will appear here as they happen."
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {groups.map(group => (
            <View key={group.key}>
              <Text style={[styles.groupLabel, { color: colors.textMuted }]}>
                {group.label}
              </Text>
              {group.items.map(n => {
                const tone = TYPE_TONE[n.type] ?? TYPE_TONE.info;
                const toneColor = colors[tone.key];
                return (
                  <TouchableOpacity
                    key={n.id}
                    activeOpacity={0.8}
                    onPress={() => handlePress(n)}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: n.isRead ? colors.border : toneColor,
                      },
                    ]}
                  >
                    <View
                      style={[styles.iconWrap, { backgroundColor: `${toneColor}1A` }]}
                    >
                      <Icon name={tone.icon} size={17} color={toneColor} />
                    </View>
                    <View style={styles.cardMain}>
                      <View style={styles.titleRow}>
                        <Text
                          style={[styles.title, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {n.title}
                        </Text>
                        {!n.isRead && (
                          <View
                            style={[styles.dot, { backgroundColor: colors.accent }]}
                          />
                        )}
                      </View>
                      <Text style={[styles.message, { color: colors.textSecondary }]}>
                        {n.message}
                      </Text>
                      <Text style={[styles.time, { color: colors.textMuted }]}>
                        {timeAgo(new Date(n.createdAt))}
                        {n.entityId ? ` · ${n.entityId}` : ''}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </View>
  );
};

export default TransporterNotifications;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backText: { fontSize: 14, fontWeight: '700' },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 10,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  filterText: { fontSize: 12.5, fontWeight: '700' },
  markAllBtn: { marginLeft: 'auto' },
  markAllText: { fontSize: 12.5, fontWeight: '700' },
  errorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 32,
  },
  errorText: { fontSize: 14, textAlign: 'center' },
  retryBtn: { minWidth: 160 },
  scroll: {
    paddingBottom: 24,
    ...SCREEN_WIDTH,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
  },
  card: {
    flexDirection: 'row',
    gap: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 13,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMain: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 14.5, fontWeight: '800', flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  message: { fontSize: 12.5, lineHeight: 17, marginTop: 3 },
  time: { fontSize: 11, marginTop: 6 },
});
