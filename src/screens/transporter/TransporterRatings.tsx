import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Rating } from '../../types/data';
import {
  EntityRatingSummary,
  MAX_STARS,
  RATER_ROLE_LABELS,
  getEntityRatingSummary,
  getRatingsForEntity,
} from '../../services/ratingService';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { StarRow } from '../../components/ui/StarRating';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterRatings'>;

const EMPTY_SUMMARY: EntityRatingSummary = { average: 0, count: 0, breakdown: {} };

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
 * Read-only customer ratings for the signed-in transporter: the headline
 * average, the 5-to-1 star breakdown and every individual rating with its
 * comment. Nothing here mutates a record - ratings are only left by a
 * customer on a completed order.
 */
const TransporterRatings: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<EntityRatingSummary>(EMPTY_SUMMARY);
  const [ratings, setRatings] = useState<Rating[]>([]);

  const load = useCallback(async () => {
    if (!user?.transporterId) {
      setSummary(EMPTY_SUMMARY);
      setRatings([]);
      setLoading(false);
      return;
    }
    try {
      const [entitySummary, list] = await Promise.all([
        getEntityRatingSummary(user.transporterId, 'transporter'),
        getRatingsForEntity(user.transporterId, 'transporter'),
      ]);
      setSummary(entitySummary);
      setRatings(list);
    } catch (error) {
      console.error('Error loading transporter ratings:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return (
      <View style={[s.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Ratings" />
        <LoadingState message="Loading ratings…" />
      </View>
    );
  }

  const hasRatings = summary.count > 0;
return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Ratings"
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

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Headline average */}
        <View
          style={[
            s.summaryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[s.summaryLabel, { color: colors.textSecondary }]}>Average rating</Text>
          <View style={s.summaryTopRow}>
            <Text style={[s.summaryValue, { color: colors.text }]}>
              {hasRatings ? summary.average.toFixed(1) : '—'}
            </Text>
            {hasRatings && (
              <Text style={[s.summaryOutOf, { color: colors.textMuted }]}>/ {MAX_STARS}</Text>
            )}
          </View>
          <StarRow stars={hasRatings ? summary.average : 0} size={20} />
          <Text style={[s.summaryCount, { color: colors.textSecondary }]}>
            {hasRatings
              ? `Based on ${summary.count} customer rating${summary.count === 1 ? '' : 's'}`
              : 'Customers can rate you once an order you fulfilled is completed.'}
          </Text>
        </View>

        {!hasRatings ? (
          <EmptyState
            icon="star-outline"
            title="No ratings yet"
            message="Ratings appear here as customers rate completed deliveries you fulfilled."
          />
        ) : (
          <>
            {/* Star breakdown */}
            <View
              style={[
                s.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[s.cardTitle, { color: colors.text }]}>Rating breakdown</Text>
              {[5, 4, 3, 2, 1].map(star => {
                const count = summary.breakdown[star] ?? 0;
                const pct = summary.count > 0 ? (count / summary.count) * 100 : 0;
                return (
                  <View key={star} style={s.breakRow}>
                    <Text style={[s.breakLabel, { color: colors.textSecondary }]}>{star}</Text>
                    <Icon name="star" size={13} color={colors.accent} />
                    <View style={[s.breakTrack, { backgroundColor: colors.background }]}>
                      <View
                        style={[
                          s.breakFill,
                          { backgroundColor: colors.accent, width: `${pct}%` },
                        ]}
                      />
                    </View>
                    <Text style={[s.breakCount, { color: colors.textSecondary }]}>{count}</Text>
                  </View>
                );
              })}
            </View>

            {/* Individual ratings */}
            <Text style={[s.sectionTitle, { color: colors.text }]}>
              All ratings ({summary.count})
            </Text>
            {ratings.map(rating => (
              <View
                key={rating.id}
                style={[
                  s.ratingCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={s.ratingTopRow}>
                  <View style={[s.raterIcon, { backgroundColor: `${colors.accent}1A` }]}>
                    <Icon name="customers-outline" size={16} color={colors.accent} />
                  </View>
                  <View style={s.flex1}>
                    <Text style={[s.raterName, { color: colors.text }]} numberOfLines={1}>
                      {rating.raterName}
                    </Text>
                    <Text
                      style={[s.raterMeta, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {RATER_ROLE_LABELS[rating.raterRole]} · {rating.orderId} ·{' '}
                      {ratingDate(rating.createdAt)}
                    </Text>
                  </View>
                  <Text style={[s.ratingId, { color: colors.textMuted }]}>{rating.id}</Text>
                </View>
                <StarRow stars={rating.stars} size={16} />
                {rating.comment?.trim() ? (
                  <Text style={[s.ratingComment, { color: colors.textSecondary }]}>
                    {rating.comment}
                  </Text>
                ) : (
                  <Text style={[s.ratingNoComment, { color: colors.textMuted }]}>
                    No comment left with this rating.
                  </Text>
                )}
              </View>
            ))}
          </>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
};

export default TransporterRatings;

const s = StyleSheet.create({
  flex: { flex: 1 },
  flex1: { flex: 1 },
  scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  doneText: { fontSize: 14, fontWeight: '700' },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    marginHorizontal: 16,
    marginTop: 12,
    gap: 6,
  },
  summaryLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryTopRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  summaryValue: { fontSize: 40, fontWeight: '800', lineHeight: 46 },
  summaryOutOf: { fontSize: 15, fontWeight: '600', marginBottom: 6 },
  summaryCount: { fontSize: 12.5, marginTop: 4 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 12,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  breakRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 7 },
  breakLabel: { fontSize: 12.5, width: 10, fontWeight: '700' },
  breakTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  breakFill: { height: '100%', borderRadius: 4 },
  breakCount: { fontSize: 12.5, width: 22, textAlign: 'right', fontWeight: '600' },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 8,
  },
  ratingCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    gap: 8,
  },
  ratingTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  raterIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  raterName: { fontSize: 14.5, fontWeight: '800' },
  raterMeta: { fontSize: 11.5, marginTop: 1 },
  ratingId: { fontSize: 11, fontWeight: '700' },
  ratingComment: { fontSize: 13, lineHeight: 18 },
  ratingNoComment: { fontSize: 12.5, fontStyle: 'italic' },
});