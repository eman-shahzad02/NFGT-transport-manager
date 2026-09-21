import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Expense } from '../../types/data';
import ScreenContainer from '../../components/ui/ScreenContainer';
import SearchBar from '../../components/ui/SearchBar';
import DataCard from '../../components/ui/DataCard';
import StatusBadge from '../../components/ui/StatusBadge';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import ConfirmModal from '../../components/ui/ConfirmModal';
import Fab from '../../components/ui/Fab';
import BottomSheet from '../../components/ui/BottomSheet';
import SecondaryButton from '../../components/ui/SecondaryButton';
import Icon from '../../components/Icon';

const CATEGORIES = ['Fuel', 'Maintenance', 'Toll', 'Driver Payment', 'Insurance', 'Other'];

const Expenses: React.FC = () => {
  const { colors } = useTheme();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [filtered, setFiltered] = useState<Expense[]>([]);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    description: '',
    amount: '',
    category: CATEGORIES[0],
    date: '',
  });

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    applyFilter();
  }, [expenses, search]);

  const load = async () => {
    try {
      setExpenses(await dataRepository.getExpenses());
    } catch (e) {
      console.error('Error loading expenses:', e);
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = () => {
    let list = [...expenses];
    if (search) {
      list = list.filter(
        (x) =>
          x.description.toLowerCase().includes(search.toLowerCase()) ||
          x.category.toLowerCase().includes(search.toLowerCase()) ||
          x.id.toLowerCase().includes(search.toLowerCase())
      );
    }
    setFiltered(list);
  };

  const total = filtered.reduce((sum, x) => sum + Number(x.amount || 0), 0);

  const handleAdd = async () => {
    if (!form.description || !form.amount) {
      Alert.alert('Validation', 'Please fill description and amount');
      return;
    }
    try {
      await dataRepository.addExpense({
        description: form.description,
        amount: Number(form.amount),
        category: form.category,
        date: form.date || new Date().toISOString().slice(0, 10),
        status: 'pending',
      });
      setShowAdd(false);
      setForm({ description: '', amount: '', category: CATEGORIES[0], date: '' });
      load();
    } catch (e) {
      console.error('Error adding expense:', e);
      Alert.alert('Error', 'Failed to add expense');
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await dataRepository.deleteExpense(toDelete);
      setShowDelete(false);
      setToDelete(null);
      load();
    } catch (e) {
      console.error('Error deleting expense:', e);
    }
  };

  const renderItem = ({ item }: { item: Expense }) => (
    <DataCard title={item.description} subtitle={`${item.id} • ${item.date}`}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Category:</Text>
        <Text style={[styles.value, { color: colors.text }]}>{item.category}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Amount:</Text>
        <Text style={[styles.amount, { color: colors.primary }]}>{formatCurrency(Number(item.amount))}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Status:</Text>
        <StatusBadge status={item.status} />
      </View>
      <TouchableOpacity
        style={styles.deleteLink}
        onPress={() => {
          setToDelete(item.id);
          setShowDelete(true);
        }}
      >
        <Icon name="delete" size={18} color={colors.error} />
        <Text style={[styles.deleteLinkText, { color: colors.error }]}>Delete</Text>
      </TouchableOpacity>
    </DataCard>
  );

  return (
    <ScreenContainer scrollable={false}>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search expenses..." onClear={() => setSearch('')} />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total ({filtered.length})</Text>
            <Text style={[styles.summaryValue, { color: colors.primary }]}>{formatCurrency(total)}</Text>
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Icon name="expenses" size={48} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.text }]}>No expenses found</Text>
            </View>
          ) : null
        }
      />
      <Fab icon="add" onPress={() => setShowAdd(true)} accessibilityLabel="Add expense" />

      <BottomSheet visible={showAdd} onClose={() => setShowAdd(false)} title="Add Expense">
        <FormInput label="Description *" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} />
        <FormInput label="Amount (Rs) *" value={form.amount} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="numeric" />
        <Text style={[styles.pickerLabel, { color: colors.text }]}>Category</Text>
        <View style={styles.pickerButtons}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[
                styles.pickerButton,
                { borderColor: colors.border },
                form.category === c && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setForm({ ...form, category: c })}
            >
              <Text style={[styles.pickerButtonText, { color: form.category === c ? '#FFFFFF' : colors.text }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <FormInput label="Date (YYYY-MM-DD)" value={form.date} onChangeText={(v) => setForm({ ...form, date: v })} />
        <PrimaryButton title="Add Expense" onPress={handleAdd} />
        <SecondaryButton title="Cancel" variant="outline" onPress={() => setShowAdd(false)} />
      </BottomSheet>

      <ConfirmModal
        visible={showDelete}
        title="Delete Expense"
        message="Are you sure you want to delete this expense?"
        onCancel={() => setShowDelete(false)}
        onConfirm={handleDelete}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  listContent: { padding: 16, paddingBottom: 96 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  label: { fontSize: 13, flex: 1 },
  value: { fontSize: 14, flex: 2, textAlign: 'right', fontWeight: '500' },
  amount: { fontSize: 15, flex: 2, textAlign: 'right', fontWeight: '700' },
  deleteLink: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 4 },
  deleteLinkText: { fontSize: 14, fontWeight: '600' },
  summary: { padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 18, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 16, marginTop: 12 },
  fab: { position: 'absolute', bottom: 16, right: 20, width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '90%' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },
  pickerLabel: { fontSize: 14, fontWeight: '500', marginBottom: 8 },
  pickerButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  pickerButton: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, borderWidth: 1 },
  pickerButtonText: { fontSize: 13, fontWeight: '500' },
  cancel: { paddingVertical: 16, borderRadius: 8, borderWidth: 1, alignItems: 'center', marginTop: 8 },
  cancelText: { fontSize: 15, fontWeight: '600' },
});

export default Expenses;
