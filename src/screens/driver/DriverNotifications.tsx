import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverStackParamList, DriverTabParamList } from '../../types/navigation';
import { dataRepository } from '../../services/dataRepository';
import { Notification } from '../../types/data';
import { timeAgo } from '../../components/ui/ActivityFeed';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { DriverScreenHeader } from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = CompositeScreenProps<
  NativeStackScreenProps<DriverStackParamList, 'DriverNotifications'>,
  BottomTabScreenProps<DriverTabParamList>
>;

const iconFor = (type: Notification['type']) =>
  type === 'success'
    ? 'check-circle'
    : type === 'warning'
      ? 'warning'
      : type === 'error'
        ? 'close-circle'
        : 'info';

/**
 * Driver in-app notification centre.
 *
 * In-app only — NFGT does not send push notifications in this release.
 * Records come from the shared notifications store filtered for the
 * logged-in driver; tapping a row marks it read and jumps to the
 * related screen where one exists.
 */
const DriverNotifications: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Notification[]>([]);
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const all = await dataRepository.getNotifications();
      setItems(all.filter(n => n.userRole === 'driver' || n.userId === user.id));
    } catch (e) {
      console.error('Error loading driver notifications:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const unread = items.filter(n => !n.isRead).length;

  const markAllRead = async () => {
    try {
      await dataRepository.markAllNotificationsAsRead(user?.id ?? '');
      load();
    } catch (e) {
      console.error('Error marking notifications read:', e);
    }
  };

  const openItem = async (n: Notification) => {
    if (!n.isRead) {
      try {
        await dataRepository.markNotificationAsRead(n.id);
      } catch (e) {
        console.error('Error marking notification read:', e);
      }
    }
    switch (n.entityType) {
      case 'load':
        navigation.navigate('DriverJobs');
        break;
      case 'order':
        navigation.navigate('DriverMyTrip');
        break;
      case 'document':
        navigation.navigate('DriverDocuments');
        break;
      default:
        break;
    }
    load();
  };
  const renderItem = ({ item }: { item: Notification }) => (
    <TouchableOpacity
      style={[
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border },
        !item.isRead && styles.rowUnread,
      ]}
      onPress={() => openItem(item)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.message}`}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: item.isRead ? colors.background : `${colors.primary}20` },
        ]}
      >
        <Icon
          name={iconFor(item.type)}
          size={20}
          color={item.isRead ? colors.textMuted : colors.primary}
        />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text
            style={[
              styles.rowTitle,
              { color: colors.text },
              !item.isRead && styles.rowTitleUnread,
            ]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text style={[styles.rowTime, { color: colors.textMuted }]}>
            {timeAgo(new Date(item.createdAt))}
          </Text>
        </View>
        <Text style={[styles.rowMessage, { color: colors.textSecondary }]} numberOfLines={2}>
          {item.message}
        </Text>
      </View>
      {!item.isRead && <View style={[styles.dot, { backgroundColor: colors.accent }]} />}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        title="Notifications"
        subtitle={loading ? undefined : `${unread} unread`}
        showBackButton
        onBackPress={goBack}
        rightAction={
          unread > 0 ? (
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={markAllRead}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications read"
            >
              <Text style={[styles.markAll, { color: colors.primary }]}>Mark all read</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      {loading ? (
        <LoadingState message="Loading notifications…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="No notifications"
          message="Job assignments and document reminders will appear here."
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  markAll: { fontSize: 14, fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  rowUnread: { borderWidth: 2 },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowBody: { flex: 1 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowTitle: { fontSize: 14, fontWeight: '500', flex: 1, marginRight: 8 },
  rowTitleUnread: { fontWeight: '700' },
  rowTime: { fontSize: 11 },
  rowMessage: { fontSize: 13, marginTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4, marginLeft: 8 },
});

export default DriverNotifications;
