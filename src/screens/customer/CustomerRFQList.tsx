import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Quotation } from '../../types/data';
import {
  deriveExpiredStatus,
  loadCustomerQuotations,
  quotationServiceLabel,
  quotationStatusLabel,
} from '../../services/quotationService';
import { formatCurrency } from '../../utils/currency';
import { LOCALE } from '../../constants/locale';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import ChipGroup from '../../components/ui/ChipGroup';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerRFQList'>;

type Filter = 'all' | 'open' | 'closed';

const filters: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'Closed', value: 'closed' },
];

const OPEN_STATUSES = ['submitted', 'under_review', 'quoted', 'negotiating'];

function formatDay(value?: string): string {
  if (!value) return '-';
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(LOCALE.localeTag, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const CustomerRFQList: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setQuotations(await loadCustomerQuotations(user));
    } catch (error) {
      console.error('Error loading quotations:', error);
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
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading your quotations" />
      </ScreenContainer>
    );
  }

  const visible = quotations.filter(quotation => {
    if (filter === 'all') return true;
    const status = deriveExpiredStatus(quotation);
    return filter === 'open' ? OPEN_STATUSES.includes(status) : !OPEN_STATUSES.includes(status);
  });

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader
        title="My Quotations"
        subtitle="Project logistics requests and quotes"
        icon="quotation"
        showBackButton
        onBackPress={() => navigation.goBack()}
        safeAreaTop={false}
      />
      <ChipGroup items={filters} selectedValues={[filter]} onChange={values => setFilter(values[0] as Filter)} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {visible.length === 0 ? (
          <EmptyState
            icon="quotation-outline"
            title="No quotations"
            message="You have not raised any project logistics requests yet."
            action={
              <PrimaryButton
                title="Request a Quote"
                onPress={() => navigation.navigate('CustomerRFQRequest')}
                icon="add"
              />
            }
          />
        ) : (
          visible.map(quotation => {
            const status = deriveExpiredStatus(quotation);
            return (
              <TouchableOpacity
                key={quotation.id}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={`Open quotation ${quotation.id}`}
                onPress={() => navigation.navigate('CustomerRFQDetails', { quotationId: quotation.id })}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flex}>
                    <Text style={[styles.id, { color: colors.textMuted }]}>{quotation.id}</Text>
                    <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                      {quotationServiceLabel(quotation.serviceType)}
                    </Text>
                  </View>
                  <StatusBadge status={quotationStatusLabel(status)} />
                </View>
                <Text style={[styles.scope, { color: colors.textSecondary }]} numberOfLines={2}>
                  {quotation.scopeDescription}
                </Text>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Icon name="calendar" size={15} color={colors.textMuted} />
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>
                      {formatDay(quotation.requestedDate)}
                    </Text>
                  </View>
                  <Text style={[styles.amount, { color: colors.primary }]}>
                    {quotation.totalAmount !== undefined ? formatCurrency(quotation.totalAmount) : 'Pending'}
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
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  id: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  scope: { fontSize: 13, lineHeight: 18, marginTop: 8 },
  divider: { height: 1, marginVertical: 11 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  meta: { fontSize: 12 },
  amount: { fontSize: 14, fontWeight: '800' },
});

export default CustomerRFQList;
