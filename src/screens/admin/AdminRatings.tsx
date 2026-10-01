import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { AdminOperationsParamList } from '../../types/navigation';
import { Rating } from '../../types/data';
import {
  RATER_ROLE_LABELS,
  RatedEntityType,
  ratedEntityLabel,
  loadAllRatings,
} from '../../services/ratingService';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import ChipGroup from '../../components/ui/ChipGroup';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import SearchBar from '../../components/ui/SearchBar';
import StatCard from '../../components/ui/StatCard';
import { StarRow } from '../../components/ui/StarRating';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<AdminOperationsParamList, 'AdminRatings'>;

type Filter = 'all' | RatedEntityType;

const filters: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Drivers', value: 'driver' },
  { label: 'Transporters', value: 'transporter' },
];

/** "12 Aug 2026" from an ISO timestamp (stored ratings carry a full ISO date). */
function ratingDate(value: string): string {
  const parsed = new Date(value);
  if (isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Read-only delivery ratings across the whole platform.
 *
 * Filter by entity type and search by entity name so operations can spot
 * consistently low-rated drivers / transporters quickly. Nothing is editable
 * from here - a rating can only come from a completed order.
 */
const AdminRatings: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setRatings(await loadAllRatings());
    } catch (error) {
      console.error('Error loading ratings:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading ratings" />
      </ScreenContainer>
    );
  }

  const term = search.trim().toLowerCase();
  const visible = ratings.filter(rating => {
    if (filter !== 'all' && rating.ratedEntityType !== filter) return false;
    if (!term) return true;
    return (
      rating.ratedEntityName.toLowerCase().includes(term) ||
      rating.ratedEntityId.toLowerCase().includes(term) ||
      rating.orderId.toLowerCase().includes(term)
    );
  });

  const driverCount = ratings.filter(r => r.ratedEntityType === 'driver').length;
  const transporterCount = ratings.length - driverCount;
  const lowCount = ratings.filter(rating => rating.stars <= 3).length;
return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader
        title="Ratings"
        subtitle="Delivery feedback on completed orders"
        icon="star"
        showBackButton
        onBackPress={() => navigation.goBack()}
        safeAreaTop={false}
      />
      <View style={styles.statRow}>
        <StatCard
          iconName="driver-outline"
          label="Driver ratings"
          value={driverCount}
          color={colors.primary}
        />
        <StatCard
          iconName="transporter"
          label="Transporter ratings"
          value={transporterCount}
          color={colors.accent}
        />
        <StatCard
          iconName="warning"
          label="3 stars or less"
          value={lowCount}
          color={colors.warning}
        />
      </View>
      <ChipGroup
        items={filters}
        selectedValues={[filter]}
        onChange={values => setFilter(values[0] as Filter)}
      />
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search entity or order…"
        onClear={() => setSearch('')}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {visible.length === 0 ? (
          <EmptyState
            icon="star-outline"
            title={term || filter !== 'all' ? 'No matching ratings' : 'No ratings yet'}
            message={
              term || filter !== 'all'
                ? 'Adjust the filter or clear the search to see more.'
                : 'Ratings appear here once customers rate completed deliveries.'
            }
          />
        ) : (
          visible.map(rating => (
            <View
              key={rating.id}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <View style={styles.entityRow}>
                    <Icon
                      name={rating.ratedEntityType === 'driver' ? 'driver-outline' : 'transporter'}
                      size={16}
                      color={colors.accent}
                    />
                    <Text style={[styles.entityName, { color: colors.text }]} numberOfLines={1}>
                      {rating.ratedEntityName}
                    </Text>
                    <View style={[styles.typeChip, { backgroundColor: `${colors.primary}15` }]}>
                      <Text style={[styles.typeChipText, { color: colors.primary }]}>
                        {ratedEntityLabel(rating.ratedEntityType)}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
                    {rating.ratedEntityId} · {rating.orderId} ·{' '}
                    {RATER_ROLE_LABELS[rating.raterRole]}
                  </Text>
                </View>
                <View style={styles.starsCol}>
                  <StarRow stars={rating.stars} size={14} />
                  <Text
                    style={[
                      styles.starsValue,
                      { color: rating.stars <= 3 ? colors.warning : colors.textSecondary },
                    ]}
                  >
                    {rating.stars}.0
                  </Text>
                </View>
              </View>
              {rating.comment?.trim() ? (
                <Text style={[styles.comment, { color: colors.textSecondary }]}>
                  {rating.comment}
                </Text>
              ) : (
                <Text style={[styles.noComment, { color: colors.textMuted }]}>
                  No comment left with this rating.
                </Text>
              )}
              <Text style={[styles.footer, { color: colors.textMuted }]}>
                {rating.raterName} · {ratingDate(rating.createdAt)} · {rating.id}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

export default AdminRatings;
const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  statRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  entityRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  entityName: { fontSize: 15.5, fontWeight: '700', flexShrink: 1 },
  typeChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  typeChipText: { fontSize: 10.5, fontWeight: '800' },
  meta: { fontSize: 12.5, marginTop: 4 },
  starsCol: { alignItems: 'flex-end', gap: 4 },
  starsValue: { fontSize: 12, fontWeight: '700' },
  comment: { fontSize: 13, lineHeight: 18, marginTop: 10 },
  noComment: { fontSize: 12.5, fontStyle: 'italic', marginTop: 10 },
  footer: { fontSize: 11.5, marginTop: 10 },
});