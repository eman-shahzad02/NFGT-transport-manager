import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Notification } from '../../types/data';
import { AdminMoreParamList, AdminStackParamList } from '../../types/navigation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import AppHeader from '../../components/ui/AppHeader';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import Icon, { IconName } from '../../components/Icon';

type MoreNav = NativeStackNavigationProp<AdminMoreParamList>;
type TabNav = NativeStackNavigationProp<AdminStackParamList>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatWhen = (iso: string): string => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (sameDay) return `Today ${hh}:${mm}`;
  const yest = new Date(now.getTime() - 86400000);
  if (d.toDateString() === yest.toDateString()) return `Yesterday ${hh}:${mm}`;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

const AdminNotifications: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<MoreNav>();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const all = await dataRepository.getNotifications();
      setItems(all.filter((n) => n.userId === 'admin' || n.userRole === 'admin'));
    } catch (e) {
      console.error('Error loading notifications:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const unread = items.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    try {
      await dataRepository.markAllNotificationsAsRead('admin');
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
    const id = n.entityId;
    switch (n.entityType) {
      case 'order':
        if (id) navigation.navigate('OrderDetails', { id });
        break;
      case 'load':
        navigation.getParent<TabNav>()?.navigate('Operations', {
          screen: 'Loads',
          params: { status: 'All' },
        });
        break;
      case 'invoice':
        navigation.navigate('Invoices');
        break;
      case 'payment':
        navigation.getParent<TabNav>()?.navigate('Finance', { tab: 'receipts' });
        break;
      case 'document':
        navigation.navigate('Documents');
        break;
      case 'complaint':
      case 'support':
        navigation.navigate('Support');
        break;
      default:
        break;
    }
    load();
  };

  const iconFor = (type: Notification['type']): IconName =>
    type === 'success' ? 'check-circle' : type === 'warning' ? 'warning' : type === 'error' ? 'close-circle' : 'info';

  const renderItem = ({ item }: { item: Notification }) => (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }, !item.isRead && styles.rowUnread]}
      onPress={() => openItem(item)}
      activeOpacity={0.7}
    >
      <View style={[styles.iconWrap, { backgroundColor: item.isRead ? colors.background : `${colors.primary}20` }]}>
        <Icon name={iconFor(item.type)} size={20} color={item.isRead ? colors.textMuted : colors.primary} />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={[styles.rowTitle, { color: colors.text }, !item.isRead && styles.rowTitleUnread]} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={[styles.rowTime, { color: colors.textMuted }]}>{formatWhen(item.createdAt)}</Text>
        </View>
        <Text style={[styles.rowMessage, { color: colors.textSecondary }]} numberOfLines={2}>
          {item.message}
        </Text>
      </View>
      {!item.isRead && <View style={[styles.dot, { backgroundColor: colors.accent }]} />}
    </TouchableOpacity>
  );

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader
        title="Notifications"
        showBackButton
        onBackPress={() => navigation.goBack()}
        rightAction={
          unread > 0 ? (
            <TouchableOpacity onPress={markAllRead} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[styles.markAll, { color: colors.primary }]}>Mark all read</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />
      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState icon="notifications-outline" title="No notifications" message="Business alerts will appear here as they happen." />
      ) : (
        <>
          <View style={styles.summary}>
            <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
              {items.length} notification{items.length === 1 ? '' : 's'} · {unread} unread
            </Text>
          </View>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  markAll: { fontSize: 14, fontWeight: '600' },
  summary: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  summaryText: { fontSize: 13 },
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
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rowBody: { flex: 1 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowTitle: { fontSize: 14, fontWeight: '500', flex: 1, marginRight: 8 },
  rowTitleUnread: { fontWeight: '700' },
  rowTime: { fontSize: 11 },
  rowMessage: { fontSize: 13, marginTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4, marginLeft: 8 },
});

export default AdminNotifications;