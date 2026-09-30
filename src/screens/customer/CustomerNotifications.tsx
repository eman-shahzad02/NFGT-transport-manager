import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { dataRepository } from '../../services/dataRepository';
import { Notification } from '../../types/data';
import { timeAgo } from '../../components/ui/ActivityFeed';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerNotifications'>;

const iconFor = (type: Notification['type']) =>
  type === 'success'
    ? 'check-circle'
    : type === 'warning'
      ? 'warning'
      : type === 'error'
        ? 'close-circle'
        : 'info';

/**
 * Customer in-app notification centre.
 *
 * In-app only — NFGT does not send push notifications in this release.
 * Records come from the shared notifications store filtered for the
 * logged-in customer; tapping a row marks it read and jumps to the
 * related load / order / support screen where one exists.
 */
const CustomerNotifications: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const goBack = useBackNavigation(() =>
    navigation.navigate('CustomerTabs', { screen: 'CustomerHome' })
  );
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Notification[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const all = await dataRepository.getNotifications();
      setItems(
        all.filter(
          n =>
            n.userRole === 'customer' ||
            n.userId === user.id ||
            (user.customerId != null && n.userId === user.customerId)
        )
      );
    } catch (e) {
      console.error('Error loading customer notifications:', e);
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
        if (n.entityId) navigation.navigate('CustomerLoadDetails', { loadId: n.entityId });
        break;
      case 'order':
        if (n.entityId) navigation.navigate('CustomerTrackShipment', { orderId: n.entityId });
        break;
      case 'complaint':
      case 'support':
        navigation.navigate('CustomerSupport');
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
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Icon name="back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Notifications</Text>
          {unread > 0 ? (
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={markAllRead}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications read"
            >
              <Text style={[styles.markAll, { color: colors.primary }]}>Mark all read</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
        {!loading && (
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            {unread} unread · in-app alerts only
          </Text>
        )}
      </View>

      {loading ? (
        <LoadingState message="Loading notifications…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="No notifications"
          message="Bid activity and shipment updates will appear here."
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
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', flex: 1, textAlign: 'center' },
  headerSubtitle: { fontSize: 12.5, marginTop: 4 },
  markAll: { fontSize: 13.5, fontWeight: '700' },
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

export default CustomerNotifications;
