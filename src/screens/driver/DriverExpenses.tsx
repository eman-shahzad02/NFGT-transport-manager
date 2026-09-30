import React, { useCallback, useMemo, useState } from 'react';
import { formatCurrency } from '../../utils/currency';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TouchableOpacity,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverStackParamList } from '../../types/navigation';
import { Expense, Trip } from '../../types/data';
import { LOCALE } from '../../constants/locale';
import {
  addExpense,
  EXPENSE_CATEGORIES,
  formatTimestamp,
  loadDriverSnapshot,
} from '../../services/driverService';
import Icon, { IconName } from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import {
  ChipGroup,
  DriverScreenHeader,
  SectionHeader,
} from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type ExpensesProps = NativeStackScreenProps<DriverStackParamList, 'DriverExpenses'>;

const CATEGORY_ICONS: Record<string, IconName> = {
  Fuel: 'vehicle',
  Tolls: 'route',
  Maintenance: 'maintenance',
  Meals: 'info',
  Other: 'receipt',
};

const FILTERS = [
  { key: 'all', label: 'All' },
  ...EXPENSE_CATEGORIES.map(c => ({ key: c, label: c })),
];

const DriverExpenses: React.FC<ExpensesProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [filter, setFilter] = useState('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );
  const [category, setCategory] = useState<string>('Fuel');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [tripId, setTripId] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snapshot = await loadDriverSnapshot(user);
      setExpenses(
        [...snapshot.expenses].sort((a, b) => b.date.localeCompare(a.date))
      );
      setTrips(snapshot.trips);
    } catch (error) {
      console.error('Error loading expenses:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const filtered = useMemo(
    () =>
      filter === 'all'
        ? expenses
        : expenses.filter(e => e.category === filter),
    [expenses, filter]
  );

  const monthTotal = useMemo(() => {
    const prefix = formatTimestamp().slice(0, 7); // YYYY-MM
    return expenses
      .filter(e => e.date.startsWith(prefix) && e.status !== 'rejected')
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [expenses]);

  const pendingCount = expenses.filter(e => e.status === 'pending').length;

  const resetForm = () => {
    setCategory('Fuel');
    setAmount('');
    setDescription('');
    setTripId('');
    setFormError('');
  };

  const handleSave = async () => {
    if (!user) return;
    const value = Number(amount);
    if (!amount || isNaN(value) || value <= 0) {
      setFormError('Enter a valid amount greater than zero.');
      return;
    }
    if (!description.trim()) {
      setFormError('Describe what the expense was for.');
      return;
    }
    setSaving(true);
    try {
      await addExpense({
        description: description.trim(),
        amount: value,
        category,
        tripId: tripId || undefined,
        user,
      });
      setModalVisible(false);
      resetForm();
      await load();
    } catch (error) {
      console.error('Failed to save expense:', error);
      setFormError('Could not save the expense. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        title="Expenses"
        subtitle="Fuel, tolls & trip costs"
        showBackButton
        onBackPress={goBack}
        rightAction={
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.accent }]}
            onPress={() => {
              resetForm();
              setModalVisible(true);
            }}
          >
            <Icon name="add" size={20} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        }
      />

      {/* Month summary */}
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryLeft}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            This month
          </Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {formatCurrency(monthTotal)}
          </Text>
        </View>
        <View
          style={[
            styles.pendingChip,
            { backgroundColor: pendingCount > 0 ? `${colors.warning}1A` : `${colors.secondary}1A` },
          ]}
        >
          <Icon
            name={pendingCount > 0 ? 'time' : 'check-circle'}
            size={15}
            color={pendingCount > 0 ? colors.warning : colors.secondary}
          />
          <Text
            style={[
              styles.pendingText,
              { color: pendingCount > 0 ? colors.warning : colors.secondary },
            ]}
          >
            {pendingCount} awaiting approval
          </Text>
        </View>
      </View>

      <ChipGroup options={FILTERS} value={filter} onChange={setFilter} />

      {loading ? (
        <LoadingState message="Loading expenses…" />
      ) : filtered.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState
            icon="expenses"
            title="No expenses recorded"
            message={
              filter === 'all'
                ? 'Track fuel, tolls and maintenance here. They are deducted from your earnings overview.'
                : `Nothing logged under ${filter} yet.`
            }
          />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {filtered.map(expense => {
            const linkedTrip = trips.find(t => t.id === expense.tripId);
            return (
              <View
                key={expense.id}
                style={[
                  styles.rowCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.iconWrap,
                    { backgroundColor: `${colors.primary}14` },
                  ]}
                >
                  <Icon
                    name={CATEGORY_ICONS[expense.category] ?? 'receipt'}
                    size={19}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.rowMain}>
                  <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                    {expense.description}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                    {expense.category} · {expense.date}
                    {linkedTrip ? ` · ${linkedTrip.id}` : ' · General'}
                  </Text>
                  <StatusBadge status={expense.status} />
                </View>
                <Text style={[styles.rowAmount, { color: colors.error }]}>
                  - {formatCurrency(Number(expense.amount))}
                </Text>
              </View>
            );
          })}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      {/* Add expense modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Log Expense
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <SectionHeader title="Category" />
              <ChipGroup
                options={EXPENSE_CATEGORIES.map(c => ({ key: c, label: c }))}
                value={category}
                onChange={setCategory}
              />
              <FormInput
                label={`Amount (${LOCALE.currencyCode}) *`}
                value={amount}
                onChangeText={setAmount}
                placeholder="e.g. 8500"
                keyboardType="number-pad"
                error={formError && !amount ? formError : undefined}
              />
              <FormInput
                label="Description *"
                value={description}
                onChangeText={setDescription}
                placeholder="e.g. Diesel top-up at Kot Addu"
                multiline
                numberOfLines={2}
                error={formError && amount ? formError : undefined}
              />
              <SectionHeader title="Link to trip (optional)" />
              <View style={styles.tripPickerWrap}>
                <TouchableOpacity
                  style={[
                    styles.tripChip,
                    {
                      backgroundColor:
                        tripId === '' ? colors.primary : colors.background,
                      borderColor: tripId === '' ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setTripId('')}
                >
                  <Text
                    style={[
                      styles.tripChipText,
                      { color: tripId === '' ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    General
                  </Text>
                </TouchableOpacity>
                {trips.map(t => (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.tripChip,
                      {
                        backgroundColor:
                          tripId === t.id ? colors.primary : colors.background,
                        borderColor:
                          tripId === t.id ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setTripId(t.id)}
                  >
                    <Text
                      style={[
                        styles.tripChipText,
                        {
                          color:
                            tripId === t.id ? '#FFFFFF' : colors.textSecondary,
                        },
                      ]}
                    >
                      {t.id} · {t.pickup} → {t.delivery}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                title={saving ? 'Saving…' : 'Save Expense'}
                onPress={handleSave}
                disabled={saving}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 24,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 12,
  },
  summaryLeft: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  pendingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  pendingText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 13,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMain: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowMeta: {
    fontSize: 11.5,
  },
  rowAmount: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 4,
  },
  tripPickerWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  tripChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    maxWidth: '100%',
  },
  tripChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
  },
});

export default DriverExpenses;




