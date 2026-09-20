import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CompositeScreenProps,
} from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  CustomerStackParamList,
  CustomerTabParamList,
} from '../../types/navigation';
import { Load } from '../../types/data';
import SearchBar from '../../components/ui/SearchBar';
import EmptyState from '../../components/ui/EmptyState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import {
  CustomerScreenHeader,
  LoadCard,
  SegmentedTabs,
} from './customerWidgets';
import { loadCustomerSnapshot } from '../../services/customerService';

type LoadsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'CustomerLoads'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

const TABS = ['All', 'Active', 'Pending', 'Completed'] as const;
type LoadTab = (typeof TABS)[number];

function matchesTab(load: Load, tab: LoadTab): boolean {
  switch (tab) {
    case 'All':
      return true;
    case 'Active':
      return load.status === 'Assigned';
    case 'Pending':
      return load.status === 'Submitted';
    case 'Completed':
      return load.status === 'Completed';
  }
}

const CustomerLoads: React.FC<LoadsScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [loads, setLoads] = useState<Load[]>([]);
  const [tab, setTab] = useState<LoadTab>('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!user) return;
    const snap = await loadCustomerSnapshot(user);
    // Newest first
    const sorted = [...snap.loads].sort((a, b) =>
      (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
    );
    setLoads(sorted);
  }, [user]);

  useEffect(() => {
    fetchData()
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [fetchData]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      fetchData().catch(() => undefined);
    });
    return unsub;
  }, [navigation, fetchData]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return loads.filter(load => {
      if (!matchesTab(load, tab)) return false;
      if (!q) return true;
      const haystack = [
        load.id,
        load.from,
        load.to,
        load.cargo,
        load.truckType,
        load.status,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [loads, tab, query]);

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <CustomerScreenHeader title="My Loads" subtitle="Your transport requests" />
      <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} placeholder="Search loads, routes, cargo…" />
      <SegmentedTabs tabs={TABS} value={tab} onChange={setTab} />

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <LoadCard
            load={item}
            onPress={() =>
              navigation.navigate('CustomerLoadDetails', { loadId: item.id })
            }
          />
        )}
        ListEmptyComponent={
          loading ? null : (
            <EmptyState
              icon="loads-outline"
              title="No loads found"
              message={
                query
                  ? 'Try a different search term or filter.'
                  : 'Create your first transport request and it will show up here.'
              }
              action={
                !query ? (
                  <PrimaryButton
                    title="Create Load Request"
                    onPress={() => navigation.navigate('CustomerCreateLoad')}
                  />
                ) : undefined
              }
            />
          )
        }
      />

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.accent }]}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('CustomerCreateLoad')}
        accessibilityRole="button"
        accessibilityLabel="Create load request"
      >
        <Icon name="add" size={26} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
};

export default CustomerLoads;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    paddingBottom: 90,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
});