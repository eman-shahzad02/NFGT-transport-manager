import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Equipment, EquipmentRental } from '../../types/data';
import {
  calculateRentalTotal,
  checkAvailability,
  createRentalRequest,
  equipmentCategoryLabel,
  rentalDuration,
  rentalRate,
} from '../../services/equipmentService';
import { dataRepository } from '../../services/dataRepository';
import { formatCurrency } from '../../utils/currency';
import { validateDate, validateDateOrder, validatePhone } from '../../utils/validation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import ChipGroup from '../../components/ui/ChipGroup';
import FormInput from '../../components/forms/FormInput';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerEquipmentDetails'>;

const billingOptions: { value: EquipmentRental['billingPeriod']; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

function plusDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

const DetailRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );
};

const CustomerEquipmentDetails: React.FC<Props> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [startDate, setStartDate] = useState(plusDays(0));
  const [endDate, setEndDate] = useState(plusDays(6));
  const [billingPeriod, setBillingPeriod] = useState<EquipmentRental['billingPeriod']>('daily');
  const [operatorNeeded, setOperatorNeeded] = useState(true);
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [siteContactPhone, setSiteContactPhone] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await dataRepository.getEquipment();
      setEquipment(list.find(item => item.id === route.params.equipmentId) ?? null);
    } catch (error) {
      console.error('Error loading equipment details:', error);
    } finally {
      setLoading(false);
    }
  }, [route.params.equipmentId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading equipment" />
      </ScreenContainer>
    );
  }

  if (!equipment) {
    return (
      <ScreenContainer scrollable={false}>
        <EmptyState
          icon="crane"
          title="Equipment not found"
          message="This equipment may have been removed from the hire fleet."
          action={<PrimaryButton title="Go back" onPress={() => navigation.goBack()} />}
        />
      </ScreenContainer>
    );
  }

  const rate = rentalRate(equipment, billingPeriod);
  const duration = rentalDuration(startDate, endDate, billingPeriod);
  const total = calculateRentalTotal(rate, startDate, endDate, billingPeriod);
  const available = equipment.status === 'available';
  const periodUnit = billingPeriod === 'daily' ? 'day' : billingPeriod === 'weekly' ? 'week' : 'month';
  const durationUnit = billingPeriod === 'daily' ? 'day(s)' : billingPeriod === 'weekly' ? 'week(s)' : 'month(s)';

  const submit = async () => {
    if (!user) return;
    const startError = validateDate(startDate, 'Start date');
    if (startError) { Alert.alert('Check your dates', startError); return; }
    const endError = validateDate(endDate, 'End date');
    if (endError) { Alert.alert('Check your dates', endError); return; }
    const orderError = validateDateOrder(startDate, endDate);
    if (orderError) { Alert.alert('Check your dates', orderError); return; }
    if (siteContactPhone.trim()) {
      const phoneError = validatePhone(siteContactPhone);
      if (phoneError) { Alert.alert('Check the site phone', phoneError); return; }
    }
    if (equipment.operatorRequired && !operatorNeeded) {
      Alert.alert('Operator required', `${equipment.name} can only be hired with a certified operator.`);
      return;
    }

    setSubmitting(true);
    try {
      const isAvailable = await checkAvailability(equipment.id, startDate, endDate);
      if (!isAvailable) {
        Alert.alert('Equipment not available', 'This equipment is already booked for the selected dates. Please choose another period or another machine.');
        return;
      }
      const rental = await createRentalRequest(user, equipment.id, {
        startDate,
        endDate,
        billingPeriod,
        operatorIncluded: operatorNeeded,
        deliveryLocation: deliveryLocation.trim() || undefined,
        siteContactPhone: siteContactPhone.trim() || undefined,
      });
      navigation.replace('CustomerRentalTracking', { rentalId: rental.id });
    } catch (error) {
      console.error('Error creating rental request:', error);
      Alert.alert('Request not sent', 'Please check the details and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title={equipment.name} subtitle={`${equipment.id} / ${equipmentCategoryLabel(equipment.category)}`} icon="crane" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Equipment details</Text>
            <StatusBadge status={available ? 'Available' : 'Rented'} />
          </View>
          <DetailRow label="Category" value={equipmentCategoryLabel(equipment.category)} />
          <DetailRow label="Capacity" value={equipment.capacity ?? 'On request'} />
          <DetailRow label="Plate / serial" value={equipment.plateOrSerial ?? 'Not provided'} />
          <DetailRow label="Operator" value={equipment.operatorRequired ? 'Certified operator required' : 'Self-operated hire'} />
          <DetailRow label="Daily rate" value={formatCurrency(equipment.dailyRate)} />
          {equipment.weeklyRate !== undefined ? <DetailRow label="Weekly rate" value={formatCurrency(equipment.weeklyRate)} /> : null}
          {equipment.monthlyRate !== undefined ? <DetailRow label="Monthly rate" value={formatCurrency(equipment.monthlyRate)} /> : null}
          {equipment.notes ? <Text style={[styles.notes, { color: colors.textSecondary }]}>{equipment.notes}</Text> : null}
        </View>

        <FormInput label="Start date" required value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" helperText="Hire start date (YYYY-MM-DD)." />
        <FormInput label="End date" required value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" helperText="Return date (YYYY-MM-DD)." />
        <Text style={[styles.fieldLabel, { color: colors.text }]}>Billing period</Text>
        <ChipGroup items={billingOptions} selectedValues={[billingPeriod]} onChange={values => setBillingPeriod(values[0] as EquipmentRental['billingPeriod'])} />
        <View style={[styles.toggleRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="driver" size={19} color={colors.textSecondary} />
          <View style={styles.flex}>
            <Text style={[styles.toggleLabel, { color: colors.text }]}>Operator needed</Text>
            <Text style={[styles.toggleHint, { color: colors.textSecondary }]}>{equipment.operatorRequired ? 'Required for this machine' : 'Optional for this machine'}</Text>
          </View>
          <Switch
            value={equipment.operatorRequired ? true : operatorNeeded}
            onValueChange={setOperatorNeeded}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>
        <FormInput label="Delivery location" value={deliveryLocation} onChangeText={setDeliveryLocation} placeholder="e.g. ICAD Yard 3, Abu Dhabi" autoCapitalize="words" helperText="Where the equipment should be delivered or collected." />
        <FormInput label="Site contact phone" value={siteContactPhone} onChangeText={setSiteContactPhone} placeholder="e.g. 050-1234567" keyboardType="phone-pad" helperText="Site contact reachable on the hire dates." />

        <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Rate</Text>
            <Text style={[styles.summaryValue, { color: colors.text }]}>{`${formatCurrency(rate)} / ${periodUnit}`}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Duration</Text>
            <Text style={[styles.summaryValue, { color: colors.text }]}>{`${duration} ${durationUnit}`}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.rowBetween}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>Estimated total</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(total)}</Text>
          </View>
        </View>

        <View style={[styles.note, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="info" size={18} color={colors.info} />
          <Text style={[styles.noteText, { color: colors.textSecondary }]}>Operations reviews every request, confirms the machine and assigns a certified operator where required.</Text>
        </View>

        <PrimaryButton title="Request Equipment" onPress={submit} loading={submitting} icon="check" style={styles.submit} />
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 16 },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 34, marginTop: 6 },
  detailLabel: { fontSize: 13 },
  detailValue: { flex: 1, fontSize: 13, fontWeight: '700', textAlign: 'right', marginLeft: 12 },
  notes: { fontSize: 12, lineHeight: 18, marginTop: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 10 },
  fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 13, marginBottom: 16, marginTop: 16 },
  toggleLabel: { fontSize: 14, fontWeight: '700' },
  toggleHint: { fontSize: 12, marginTop: 2 },
  summary: { borderWidth: 1, borderRadius: 14, padding: 15, marginTop: 4, gap: 8 },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 13, fontWeight: '700' },
  divider: { height: 1, marginVertical: 4 },
  totalLabel: { fontSize: 15, fontWeight: '800' },
  totalValue: { fontSize: 17, fontWeight: '800' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 14 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 17 },
  submit: { marginTop: 16 },
  flex: { flex: 1 },
});

export default CustomerEquipmentDetails;
