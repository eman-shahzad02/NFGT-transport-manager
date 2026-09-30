import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import { ChipSelect } from './customerWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';
import { dataRepository } from '../../services/dataRepository';

type CreateLoadProps = NativeStackScreenProps<
  CustomerStackParamList,
  'CustomerCreateLoad'
>;

const CARGO_TYPES = [
  'General Goods',
  'Electronics',
  'Textiles',
  'Building Materials',
  'Food Items',
  'Chemicals',
  'Vehicles',
  'Other',
] as const;

const TRUCK_TYPES = [
  'Flatbed',
  'Box Truck',
  'Curtain Sider',
  'Refrigerated',
  'Lowbed',
  'Tanker',
] as const;

interface FormState {
  pickupCity: string;
  deliveryCity: string;
  pickupDate: string;
  cargoType: string;
  cargoDescription: string;
  weightTons: string;
  truckType: string;
  trucks: string;
  notes: string;
}

const INITIAL: FormState = {
  pickupCity: '',
  deliveryCity: '',
  pickupDate: '',
  cargoType: '',
  cargoDescription: '',
  weightTons: '',
  truckType: '',
  trucks: '1',
  notes: '',
};

type FormErrors = Partial<Record<keyof FormState, string>>;

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  if (!form.pickupCity.trim()) errors.pickupCity = 'Pickup city is required';
  if (!form.deliveryCity.trim()) errors.deliveryCity = 'Delivery city is required';
  else if (form.deliveryCity.trim().toLowerCase() === form.pickupCity.trim().toLowerCase()) {
    errors.deliveryCity = 'Delivery city must differ from pickup city';
  }
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (!form.pickupDate.trim()) errors.pickupDate = 'Pickup date is required';
  else if (!dateRe.test(form.pickupDate.trim()) || isNaN(new Date(form.pickupDate).getTime())) {
    errors.pickupDate = 'Use the format YYYY-MM-DD';
  }
  if (!form.cargoType) errors.cargoType = 'Select a cargo type';
  if (!form.cargoDescription.trim()) errors.cargoDescription = 'Describe your cargo';
  const weight = Number(form.weightTons);
  if (!form.weightTons.trim() || isNaN(weight) || weight <= 0) {
    errors.weightTons = 'Enter a valid weight in tons';
  } else if (weight > 100) {
    errors.weightTons = 'Weight looks too large (max 100 t)';
  }
  if (!form.truckType) errors.truckType = 'Select a truck type';
  const trucks = Number(form.trucks);
  if (!form.trucks.trim() || isNaN(trucks) || !Number.isInteger(trucks) || trucks < 1) {
    errors.trucks = 'At least 1 truck is required';
  } else if (trucks > 50) {
    errors.trucks = 'Max 50 trucks per request — contact support for more';
  }
  return errors;
}

const CustomerCreateLoad: React.FC<CreateLoadProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const goBack = useBackNavigation(() =>
    navigation.navigate('CustomerTabs', { screen: 'CustomerHome' })
  );
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const set = (key: keyof FormState) => (value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
    // clear the field error as the user fixes it
    setErrors(prev => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const isValid = useMemo(
    () => Object.keys(validate(form)).length === 0,
    [form]
  );

  const handleSubmit = async () => {
    const nextErrors = validate(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    if (!user) return;
    setSubmitting(true);
    try {
      const saved = await dataRepository.addLoad({
        from: form.pickupCity.trim(),
        to: form.deliveryCity.trim(),
        date: new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
        }),
        price: 'Pending Quote',
        minPrice: 0,
        truckType: form.truckType,
        trucks: Number(form.trucks),
        cargo: form.cargoDescription.trim(),
        category: 'Domestic',
        state: form.pickupCity.trim(),
        status: 'Submitted',
        customerId: user.customerId,
        customerName: user.name,
        pickupDate: form.pickupDate.trim(),
        weightTons: Number(form.weightTons),
        notes: form.notes.trim() || undefined,
        createdAt: new Date().toISOString(),
      });
      setCreatedId(saved.id);
    } catch (err) {
      console.error('Failed to save load request', err);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdId) {
    return (
      <View
        style={[
          styles.flex,
          styles.center,
          { backgroundColor: colors.background, paddingTop: insets.top },
        ]}
      >
        <View style={[styles.successIcon, { backgroundColor: `${colors.success}1A` }]}>
          <Text style={{ fontSize: 34, color: colors.success }}>✓</Text>
        </View>
        <Text style={[styles.successTitle, { color: colors.text }]}>
          Request Submitted
        </Text>
        <Text style={[styles.successMessage, { color: colors.textSecondary }]}>
          Your load request{' '}
          <Text style={{ fontWeight: '700', color: colors.text }}>{createdId}</Text>{' '}
          has been received. Our operations team will confirm the vehicle and share
          a quotation shortly.
        </Text>
        <View style={styles.successActions}>
          <PrimaryButton
            title="View My Loads"
            onPress={() => {
              navigation.goBack();
              navigation.navigate('CustomerTabs', { screen: 'CustomerLoads' });
            }}
          />
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: colors.border }]}
            onPress={() => {
              setForm(INITIAL);
              setCreatedId(null);
            }}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
              New Request
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={[styles.formHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity
            onPress={goBack}
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Icon name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.formTitle, { color: colors.text }]}>New Load Request</Text>
          <View style={{ width: 48 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                    <FormInput label="Pickup City *" value={form.pickupCity} onChangeText={set('pickupCity')} placeholder="e.g. Mussafah" error={errors.pickupCity} />
          <FormInput label="Delivery City *" value={form.deliveryCity} onChangeText={set('deliveryCity')} placeholder="e.g. Jebel Ali" error={errors.deliveryCity} />
          <FormInput label="Pickup Date (YYYY-MM-DD) *" value={form.pickupDate} onChangeText={set('pickupDate')} placeholder="2026-09-01" keyboardType="numbers-and-punctuation" error={errors.pickupDate} />

          <View style={styles.chipSection}>
            <Text style={[styles.fieldLabel, { color: errors.cargoType ? colors.error : colors.text }]}>Cargo Type *</Text>
            <ChipSelect options={CARGO_TYPES} value={form.cargoType} onChange={v => set('cargoType')(v)} error={!!errors.cargoType} />
            {errors.cargoType ? <Text style={[styles.errorLine, { color: colors.error }]}>{errors.cargoType}</Text> : null}
          </View>

          <FormInput label="Cargo Description *" value={form.cargoDescription} onChangeText={set('cargoDescription')} placeholder="e.g. Fabric bales, palletized" multiline numberOfLines={3} error={errors.cargoDescription} />

          <FormInput label="Weight (tons) *" value={form.weightTons} onChangeText={set('weightTons')} placeholder="e.g. 12" keyboardType="decimal-pad" error={errors.weightTons} />

          <View style={styles.chipSection}>
            <Text style={[styles.fieldLabel, { color: errors.truckType ? colors.error : colors.text }]}>Required Truck Type *</Text>
            <ChipSelect options={TRUCK_TYPES} value={form.truckType} onChange={v => set('truckType')(v)} error={!!errors.truckType} />
            {errors.truckType ? <Text style={[styles.errorLine, { color: colors.error }]}>{errors.truckType}</Text> : null}
          </View>

          <FormInput label="Number of Trucks *" value={form.trucks} onChangeText={set('trucks')} placeholder="1" keyboardType="number-pad" error={errors.trucks} />
          <FormInput label="Additional Notes" value={form.notes} onChangeText={set('notes')} placeholder="Loading window, dock info, special handling…" multiline numberOfLines={3} />

          <PrimaryButton
            title={submitting ? 'Submitting…' : 'Submit Request'}
            onPress={handleSubmit}
            loading={submitting}
            disabled={!isValid && submitting}
            style={styles.submitBtn}
          />
          <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
            Your request is saved locally and sent to the NFGT operations team for
            confirmation and quotation.
          </Text>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
};

export default CustomerCreateLoad;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  successIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
  },
  successMessage: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 23,
  },
  successActions: {
    width: '100%',
    marginTop: 32,
    gap: 12,
  },
  secondaryBtn: {
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  scroll: {
    padding: 20,
    paddingBottom: 48,
  },
  chipSection: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
  },
  errorLine: {
    fontSize: 13,
    marginTop: -8,
  },
  submitBtn: {
    marginTop: 12,
    borderRadius: 12,
  },
  disclaimer: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 20,
  },
});