import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import {
  findReverseLoads,
  loadTransporterSnapshot,
  ReverseLoadMatch,
  TransporterSnapshot,
} from '../../services/transporterService';
import SearchBar from '../../components/ui/SearchBar';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { ChipGroup } from '../driver/driverWidgets';
import Icon from '../../components/Icon';
import { ReverseLoadCard, SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type ReverseProps = NativeStackScreenProps<
  TransporterStackParamList,
  'TransporterReverseLoads'
>;

/** Same filter shape as the TransporterLoads marketplace board. */
const CATEGORY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'Domestic', label: 'Domestic' },
  { key: 'Cross Border', label: 'Cross Border' },
];

const DESTINATION_FILTERS = [
  { key: 'all', label: 'All Destinations' },
  { key: 'Sharjah', label: 'Sharjah' },
  { key: 'Fujairah', label: 'Fujairah' },
  { key: 'Dubai', label: 'Dubai' },
  { key: 'Abu Dhabi', label: 'Abu Dhabi' },
];

const SORT_OPTIONS = [
  { key: 'price', label: 'Sort: Highest Price' },
  { key: 'trucks', label: 'Sort: Truck Count' },
  { key: 'id', label: 'Sort: Newest' },
];

/**
 * Every return-leg match for the signed-in transporter — the full list behind
 * the dashboard's top-2 "Reverse Loads" preview.
 *
 * Read-only: a match is advisory. The action is opening the load and bidding,
 * which happens on TransporterLoadDetails like any other marketplace load.
 */
const TransporterReverseLoads: React.FC<ReverseProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [destination, setDestination] = useState('all');
  const [sort, setSort] = useState('price');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setSnapshot(await loadTransporterSnapshot(user));
    } catch (error) {
      console.error('Error loading reverse loads:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const allMatches = useMemo<ReverseLoadMatch[]>(() => {
    if (!snapshot) return [];
    return findReverseLoads(snapshot.loads, snapshot.orders);
  }, [snapshot]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allMatches.filter(match => {
      const { load: l } = match;
      if (category !== 'all' && l.category !== category) return false;
      if (
        destination !== 'all' &&
        !l.to.toLowerCase().includes(destination.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      return (
        l.id.toLowerCase().includes(q) ||
        l.from.toLowerCase().includes(q) ||
        l.to.toLowerCase().includes(q) ||
        l.cargo.toLowerCase().includes(q) ||
        match.matchedOrderId.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sort === 'trucks') return b.load.trucks - a.load.trucks;
      if (sort === 'id') return b.load.id.localeCompare(a.load.id);
      return b.load.minPrice - a.load.minPrice;
    });
  }, [allMatches, query, category, destination, sort]);

  if (loading) {
    return (
      <View style={[s.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Reverse Loads" />
        <LoadingState message="Loading return-leg loads…" />
      </View>
    );
  }

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Reverse Loads"
        subtitle="Return-leg freight from cities you delivered into"
        rightAction={
          <TouchableOpacity
            hitSlop={{ top: 8 }}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Text style={[s.doneText, { color: colors.primary }]}>Done</Text>
          </TouchableOpacity>
        }
      />

      <SearchBar
        value={query}
        onChangeText={setQuery}
        onClear={() => setQuery('')}
        placeholder="Search routes, cargo, orders…"
      />
      <ChipGroup options={CATEGORY_FILTERS} value={category} onChange={setCategory} />
      <ChipGroup
        options={DESTINATION_FILTERS}
        value={destination}
        onChange={setDestination}
      />
      <ChipGroup options={SORT_OPTIONS} value={sort} onChange={setSort} />

      {visible.length === 0 ? (
        <EmptyState
          icon="route"
          title={allMatches.length === 0 ? 'No return-leg loads' : 'No matching loads'}
          message={
            allMatches.length === 0
              ? 'Loads posted from a city you recently delivered into will appear here, so your truck does not run back empty.'
              : 'Adjust the filters or search to see more return-leg opportunities.'
          }
        />
      ) : (
        <ScrollView
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              s.summaryRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Icon name="route" size={18} color={colors.accent} />
            <Text style={[s.summaryText, { color: colors.textSecondary }]}>
              {visible.length} return-leg load{visible.length === 1 ? '' : 's'} available
            </Text>
          </View>
          {visible.map(match => (
            <ReverseLoadCard
              key={match.load.id}
              match={match}
              onPress={() =>
                navigation.navigate('TransporterLoadDetails', { loadId: match.load.id })
              }
            />
          ))}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </View>
  );
};

export default TransporterReverseLoads;

const s = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  doneText: { fontSize: 14, fontWeight: '700' },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 10,
  },
  summaryText: { fontSize: 12.5, fontWeight: '600', flex: 1 },
});