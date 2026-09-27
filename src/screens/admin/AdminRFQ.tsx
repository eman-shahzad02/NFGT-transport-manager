import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { AdminOperationsParamList } from '../../types/navigation';
import { Quotation, QuotationStatus } from '../../types/data';
import {
  QUOTATION_STATUS_LABELS,
  deriveExpiredStatus,
  loadAllQuotations,
  quotationServiceLabel,
  quotationStatusLabel,
} from '../../services/quotationService';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import ChipGroup from '../../components/ui/ChipGroup';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<AdminOperationsParamList, 'AdminRFQ'>;

type Filter = 'all' | QuotationStatus;

const filters: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' },
  // QUOTATION_STATUS_LABELS is keyed by status, so Object.entries() yields
  // [status, label] pairs once the key side is narrowed to QuotationStatus.
  ...(Object.entries(QUOTATION_STATUS_LABELS) as [QuotationStatus, string][]).map(
    ([value, label]) => ({ label, value })
  ),
];

const AdminRFQ: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setQuotations(await loadAllQuotations());
    } catch (error) {
      console.error('Error loading quotations:', error);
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
        <LoadingState message="Loading quotation requests" />
      </ScreenContainer>
    );
  }

  const visible = quotations.filter(
    quotation => filter === 'all' || deriveExpiredStatus(quotation) === filter
  );
  const awaiting = quotations.filter(quotation => {
    const status = deriveExpiredStatus(quotation);
    return status === 'submitted' || status === 'under_review';
  }).length;
  const openValue = quotations
    .filter(quotation => deriveExpiredStatus(quotation) === 'quoted')
    .reduce((sum, quotation) => sum + (quotation.totalAmount ?? 0), 0);

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader
        title="Quotations / RFQ"
        subtitle="Project logistics, lifting and relocation"
        icon="quotation"
        showBackButton
        onBackPress={() => navigation.goBack()}
        safeAreaTop={false}
      />
      <View style={styles.statRow}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.statValue, { color: colors.text }]}>{awaiting}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>To review</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.statValue, { color: colors.text }]}>{quotations.length}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total requests</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.statValue, { color: colors.primary }]}>{formatCurrency(openValue, { compact: true })}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Open value</Text>
        </View>
      </View>
      <ChipGroup items={filters} selectedValues={[filter]} onChange={values => setFilter(values[0] as Filter)} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {visible.length === 0 ? (
          <EmptyState
            icon="quotation-outline"
            title="No quotation requests"
            message="Customer requests for project logistics, lifting and relocation will appear here."
          />
        ) : (
          visible.map(quotation => {
            const status = deriveExpiredStatus(quotation);
            return (
              <TouchableOpacity
                key={quotation.id}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Open quotation ${quotation.id}`}
                onPress={() => navigation.navigate('AdminRFQDetails', { quotationId: quotation.id })}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flex}>
                    <Text style={[styles.id, { color: colors.textMuted }]}>{quotation.id}</Text>
                    <Text style={[styles.title, { color: colors.text }]}>
                      {quotationServiceLabel(quotation.serviceType)}
                    </Text>
                  </View>
                  <StatusBadge status={quotationStatusLabel(status)} />
                </View>
                <Text style={[styles.customer, { color: colors.textSecondary }]}>
                  {`${quotation.companyName ?? quotation.customerName} / ${quotation.customerPhone || 'no phone'}`}
                </Text>
                <Text style={[styles.scope, { color: colors.textMuted }]} numberOfLines={2}>
                  {quotation.scopeDescription}
                </Text>
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Icon name="location" size={15} color={colors.textMuted} />
                    <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
                      {quotation.siteLocation ?? 'Site to be confirmed'}
                    </Text>
                  </View>
                  <Text style={[styles.meta, { color: colors.primary }]}>
                    {quotation.totalAmount !== undefined ? formatCurrency(quotation.totalAmount) : 'Not quoted'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  statRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12 },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12 },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 2 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  id: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  customer: { fontSize: 13, marginTop: 9 },
  scope: { fontSize: 12, lineHeight: 17, marginTop: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 10 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  meta: { fontSize: 12, fontWeight: '600' },
});

export default AdminRFQ;
