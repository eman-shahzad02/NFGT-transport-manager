import React, { useCallback, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { EquipmentRental } from '../../types/data';
import { RENTAL_STATUS_FLOW, loadCustomerRentals, rentalStatusLabel } from '../../services/equipmentService';
import { LOCALE } from '../../constants/locale';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';
import ShareButton from '../../components/ui/ShareButton';
import { buildRentalShareText } from '../../utils/whatsappShare';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerRentalTracking'>;

function formatDateTime(value?: string): string {
  if (!value) return '-';
  const parsed = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(LOCALE.localeTag, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const DetailRow: React.FC<{ icon: 'crane' | 'calendar' | 'receipt' | 'location' | 'phone' | 'driver'; label: string; value: string }> = ({ icon, label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Icon name={icon} size={17} color={colors.textSecondary} />
      <Text style={[styles.infoLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.textSecondary }]} numberOfLines={2}>{value}</Text>
    </View>
  );
};

const CustomerRentalTracking: React.FC<Props> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [rental, setRental] = useState<EquipmentRental | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    const rentals = await loadCustomerRentals(user);
    setRental(rentals.find(item => item.id === route.params.rentalId) ?? null);
  }, [user, route.params.rentalId]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    load().catch(console.error).finally(() => setLoading(false));
  }, [load]));

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading rental" />
      </ScreenContainer>
    );
  }

  if (!rental) {
    return (
      <ScreenContainer scrollable={false}>
        <EmptyState
          icon="crane"
          title="Rental not found"
          message="This rental may belong to another account or was removed."
          action={<PrimaryButton title="Go back" onPress={() => navigation.goBack()} />}
        />
      </ScreenContainer>
    );
  }

  const currentIndex = rental.status === 'cancelled'
    ? -1
    : RENTAL_STATUS_FLOW.indexOf(rental.status as (typeof RENTAL_STATUS_FLOW)[number]);
  const historyFor = (status: string) => rental.statusHistory?.find(event => event.status === status);
  const periodLabel = rental.billingPeriod === 'daily' ? 'Daily' : rental.billingPeriod === 'weekly' ? 'Weekly' : 'Monthly';

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title="Rental Tracking" subtitle={`${rental.id} / ${rental.equipmentName}`} icon="crane" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <View style={styles.flex}>
              <Text style={[styles.rentalId, { color: colors.textMuted }]}>{rental.id}</Text>
              <Text style={[styles.statusTitle, { color: colors.text }]}>{rentalStatusLabel(rental.status)}</Text>
            </View>
            <StatusBadge status={rentalStatusLabel(rental.status)} />
          </View>
          <Text style={[styles.total, { color: colors.primary }]}>
            {rental.totalAmount !== undefined ? formatCurrency(rental.totalAmount) : 'To be confirmed'}
          </Text>
          <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>Total rental amount</Text>
        </View>

        <ShareButton
          text={buildRentalShareText(rental)}
          label={`Share rental ${rental.id} on WhatsApp`}
        />

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Equipment</Text>
          <DetailRow icon="crane" label="Equipment" value={rental.equipmentName} />
          <DetailRow icon="calendar" label="Start date" value={rental.startDate} />
          <DetailRow icon="calendar" label="End date" value={rental.endDate} />
          <DetailRow icon="receipt" label="Billing" value={`${periodLabel} / ${formatCurrency(rental.rate)}`} />
          <DetailRow icon="location" label="Delivery" value={rental.deliveryLocation ?? 'To be confirmed'} />
          <DetailRow icon="phone" label="Site contact" value={rental.siteContactPhone ?? 'Not provided'} />
          <DetailRow icon="driver" label="Operator" value={rental.operatorIncluded ? 'Included' : 'Not included'} />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Assigned operator</Text>
          {rental.assignedOperatorName ? (
            <>
              <View style={styles.operatorRow}>
                <View style={[styles.operatorIcon, { backgroundColor: `${colors.primary}15` }]}>
                  <Icon name="driver" size={20} color={colors.primary} />
                </View>
                <Text style={[styles.operatorName, { color: colors.text }]}>{rental.assignedOperatorName}</Text>
              </View>
              {rental.siteContactPhone ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`tel:${rental.siteContactPhone}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`Call site contact ${rental.siteContactPhone}`}
                  style={styles.callRow}
                >
                  <Icon name="phone" size={17} color={colors.primary} />
                  <Text style={[styles.callText, { color: colors.primary }]}>{rental.siteContactPhone}</Text>
                </TouchableOpacity>
              ) : null}
            </>
          ) : (
            <Text style={[styles.muted, { color: colors.textSecondary }]}>An operator will be assigned once operations confirms the rental.</Text>
          )}
        </View>

        {rental.notes ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Notes</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>{rental.notes}</Text>
          </View>
        ) : null}

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Progress</Text>
        <View style={[styles.timelineCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {RENTAL_STATUS_FLOW.map((status, index) => {
            const event = historyFor(status);
            const reached = currentIndex >= index;
            const isLast = index === RENTAL_STATUS_FLOW.length - 1;
            return (
              <View key={status} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View style={[styles.timelineDot, { borderColor: reached ? colors.success : colors.border, backgroundColor: reached ? colors.success : colors.surface }]} />
                  {!isLast ? <View style={[styles.timelineLine, { backgroundColor: reached ? colors.success : colors.border }]} /> : null}
                </View>
                <View style={styles.timelineText}>
                  <Text style={[styles.timelineStatus, { color: reached ? colors.text : colors.textMuted }]}>{rentalStatusLabel(status)}</Text>
                  <Text style={[styles.muted, { color: colors.textSecondary }]}>
                    {event ? formatDateTime(event.at) : reached ? formatDateTime(rental.createdAt) : 'Pending'}
                  </Text>
                </View>
              </View>
            );
          })}
          {rental.status === 'cancelled' ? <Text style={[styles.cancelled, { color: colors.error }]}>This rental was cancelled.</Text> : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusCard: { borderWidth: 1, borderRadius: 16, padding: 17, marginBottom: 14 },
  rentalId: { fontSize: 12, fontWeight: '700' },
  statusTitle: { fontSize: 21, fontWeight: '800', marginTop: 5 },
  total: { fontSize: 22, fontWeight: '800', marginTop: 14 },
  totalLabel: { fontSize: 12, marginTop: 3 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', minHeight: 36, gap: 8 },
  infoLabel: { fontSize: 13, fontWeight: '600', width: 92 },
  infoValue: { flex: 1, fontSize: 13, textAlign: 'right' },
  operatorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  operatorIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  operatorName: { fontSize: 14, fontWeight: '700' },
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  callText: { fontSize: 13, fontWeight: '700' },
  muted: { fontSize: 12, marginTop: 2 },
  description: { fontSize: 13, lineHeight: 19 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  timelineCard: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  timelineRow: { flexDirection: 'row', minHeight: 57 },
  timelineRail: { width: 24, alignItems: 'center' },
  timelineDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, marginTop: 2 },
  timelineLine: { width: 2, flex: 1, marginVertical: 3 },
  timelineText: { flex: 1, paddingLeft: 10, paddingBottom: 12 },
  timelineStatus: { fontSize: 14, fontWeight: '700' },
  cancelled: { fontSize: 13, fontWeight: '700', marginTop: 8 },
});

export default CustomerRentalTracking;
