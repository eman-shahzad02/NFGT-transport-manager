import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { EquipmentRental } from '../../types/data';
import { loadCustomerRentals, rentalStatusLabel } from '../../services/equipmentService';
import { LOCALE } from '../../constants/locale';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerMyRentals'>;

function formatDay(value?: string): string {
  if (!value) return '-';
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(LOCALE.localeTag, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

const CustomerMyRentals: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [rentals, setRentals] = useState<EquipmentRental[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setRentals(await loadCustomerRentals(user));
    } catch (error) {
      console.error('Error loading my rentals:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading your rentals…" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title="My Rentals" subtitle="Equipment hire history" icon="crane" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {rentals.length === 0 ? (
          <EmptyState
            icon="crane"
            title="No equipment rentals"
            message="You have not hired any equipment yet. Browse the hire fleet to get started."
            action={<PrimaryButton title="Browse Equipment" onPress={() => navigation.navigate('CustomerEquipmentCatalog')} />}
          />
        ) : (
          rentals.map(rental => (
            <TouchableOpacity
              key={rental.id}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Open rental ${rental.id}`}
              onPress={() => navigation.navigate('CustomerRentalTracking', { rentalId: rental.id })}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={[styles.rentalId, { color: colors.textMuted }]}>{rental.id}</Text>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{rental.equipmentName}</Text>
                </View>
                <StatusBadge status={rentalStatusLabel(rental.status)} />
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Icon name="calendar" size={15} color={colors.textMuted} />
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>{formatDay(rental.startDate)} – {formatDay(rental.endDate)}</Text>
                </View>
                <Text style={[styles.amount, { color: colors.primary }]}>
                  {rental.totalAmount !== undefined ? formatCurrency(rental.totalAmount) : 'Pending'}
                </Text>
              </View>
            </TouchableOpacity>
          ))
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
  rentalId: { fontSize: 12, fontWeight: '700' },
  name: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  divider: { height: 1, marginVertical: 11 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  meta: { fontSize: 12 },
  amount: { fontSize: 14, fontWeight: '800' },
});

export default CustomerMyRentals;
