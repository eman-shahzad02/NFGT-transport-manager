import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Equipment } from '../../types/data';
import { EquipmentCategory, equipmentCategoryLabel, listAvailableEquipment } from '../../services/equipmentService';
import { LOCALE } from '../../constants/locale';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import ChipGroup from '../../components/ui/ChipGroup';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerEquipmentCatalog'>;

type CategoryFilter = 'all' | EquipmentCategory;

const filters: { label: string; value: CategoryFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Cranes', value: 'crane' },
  { label: 'Lowbeds', value: 'lowbed' },
  { label: 'Trailers', value: 'trailer' },
  { label: 'Forklifts', value: 'forklift' },
  { label: 'Flatbeds', value: 'flatbed' },
];

const CustomerEquipmentCatalog: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setEquipment(await listAvailableEquipment());
    } catch (error) {
      console.error('Error loading equipment catalog:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visible = useMemo(
    () => (category === 'all' ? equipment : equipment.filter(item => item.category === category)),
    [equipment, category]
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading equipment…" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title="Equipment Rental" subtitle="Cranes, lowbeds, trailers and forklifts" icon="crane" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <ChipGroup items={filters} selectedValues={[category]} onChange={values => setCategory(values[0] as CategoryFilter)} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {visible.length === 0 ? (
          <EmptyState icon="crane" title="No equipment available" message="All hire equipment is currently on rent. Please check back later or contact operations." />
        ) : (
          visible.map(item => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`View ${item.name}`}
              onPress={() => navigation.navigate('CustomerEquipmentDetails', { equipmentId: item.id })}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.topRow}>
                <View style={[styles.iconWrap, { backgroundColor: `${colors.accent}15` }]}>
                  <Icon name={item.category === 'forklift' ? 'forklift' : 'crane'} size={24} color={colors.accent} />
                </View>
                <View style={styles.titleBox}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                  <Text style={[styles.category, { color: colors.textSecondary }]}>
                    {equipmentCategoryLabel(item.category)}{item.capacity ? ` · ${item.capacity}` : ''}
                  </Text>
                </View>
                <StatusBadge status={item.status === 'rented' ? 'Rented' : 'Available'} />
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.bottomRow}>
                <Text style={[styles.rate, { color: colors.text }]}>
                  {formatCurrency(item.dailyRate)}
                  <Text style={[styles.rateSuffix, { color: colors.textSecondary }]}> / day</Text>
                </Text>
                <Text style={[styles.operator, { color: colors.textSecondary }]}>{item.operatorRequired ? 'Operator required' : 'Self-operated'}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
        <Text style={[styles.footnote, { color: colors.textMuted }]}>
          Hire equipment is staged at Mussafah, ICAD and Khalifa Port. Availability is confirmed by operations for {LOCALE.country} project sites.
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
};


const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  titleBox: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800' },
  category: { fontSize: 13, marginTop: 3 },
  divider: { height: 1, marginVertical: 12 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rate: { fontSize: 16, fontWeight: '800' },
  rateSuffix: { fontSize: 13, fontWeight: '500' },
  operator: { fontSize: 12, fontWeight: '600' },
  footnote: { fontSize: 12, lineHeight: 18, marginTop: 6 },
});

export default CustomerEquipmentCatalog;
