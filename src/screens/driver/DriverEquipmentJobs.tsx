import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverStackParamList } from '../../types/navigation';
import { EquipmentRental } from '../../types/data';
import { advanceRentalStatus, nextRentalStatus, rentalStatusLabel } from '../../services/equipmentService';
import { dataRepository } from '../../services/dataRepository';
import { LOCALE } from '../../constants/locale';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import StatusBadge from '../../components/ui/StatusBadge';
import PrimaryButton from '../../components/ui/PrimaryButton';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import Icon from '../../components/Icon';
import { DriverScreenHeader, InfoRow } from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = NativeStackScreenProps<DriverStackParamList, 'DriverEquipmentJobs'>;

function formatTime(value?: string): string {
  if (!value) return '';
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(LOCALE.localeTag, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const DriverEquipmentJobs: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [rentals, setRentals] = useState<EquipmentRental[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const all = await dataRepository.getEquipmentRentals();
      setRentals(
        all
          .filter(rental => !!user.driverId && rental.assignedOperatorId === user.driverId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
    } catch (error) {
      console.error('Error loading equipment jobs:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const advance = async (rental: EquipmentRental) => {
    const next = nextRentalStatus(rental.status);
    if (!next) return;
    setBusyId(rental.id);
    try {
      await advanceRentalStatus(rental, next, `Updated by ${user?.name ?? 'operator'}`);
      await load();
    } catch (error) {
      console.error('Error updating equipment job:', error);
      Alert.alert('Update failed', 'The equipment rental could not be updated. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading equipment jobs…" />
      </ScreenContainer>
    );
  }



  return (
    <ScreenContainer scrollable={false}>
      <DriverScreenHeader title="Equipment Jobs" subtitle="Equipment you operate" showBackButton onBackPress={goBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {rentals.length === 0 ? (
          <EmptyState icon="crane" title="No equipment assignments" message="Equipment rentals assigned to you as operator will appear here." />
        ) : (
          rentals.map(rental => {
            const next = nextRentalStatus(rental.status);
            return (
              <View key={rental.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.topRow}>
                  <View style={styles.flex}>
                    <Text style={[styles.rentalId, { color: colors.textMuted }]}>{rental.id} · {formatTime(rental.createdAt)}</Text>
                    <Text style={[styles.title, { color: colors.text }]}>{rental.equipmentName}</Text>
                  </View>
                  <StatusBadge status={rentalStatusLabel(rental.status)} />
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <InfoRow iconName="customers" label="Customer" value={rental.customerName} />
                <InfoRow iconName="phone" label="Phone" value={rental.customerPhone || 'Not provided'} />
                <InfoRow iconName="calendar" label="Hire period" value={`${rental.startDate} – ${rental.endDate}`} />
                <InfoRow iconName="location" label="Delivery" value={rental.deliveryLocation ?? 'To be confirmed'} />
                {rental.siteContactPhone && <InfoRow iconName="phone" label="Site contact" value={rental.siteContactPhone} />}
                {rental.totalAmount !== undefined && <InfoRow iconName="wallet" label="Rental value" value={formatCurrency(rental.totalAmount)} />}
                {rental.notes && <Text style={[styles.description, { color: colors.textSecondary }]}>{rental.notes}</Text>}
                {next && (
                  <PrimaryButton title={`Mark ${rentalStatusLabel(next)}`} onPress={() => advance(rental)} loading={busyId === rental.id} icon="check" style={styles.action} />
                )}
                {!next && (
                  <View style={[styles.doneRow, { backgroundColor: `${colors.success}18` }]}>
                    <Icon name="check-circle" size={18} color={colors.success} />
                    <Text style={[styles.doneText, { color: colors.success }]}>Equipment rental closed</Text>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </ScreenContainer>
  );
};


const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  flex: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  rentalId: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '800', marginTop: 5 },
  divider: { height: 1, marginVertical: 10 },
  description: { fontSize: 13, lineHeight: 19, marginTop: 8 },
  action: { marginTop: 14 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 10, padding: 11, marginTop: 14 },
  doneText: { fontSize: 13, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: 15, padding: 15, marginBottom: 14 },
});

export default DriverEquipmentJobs;
