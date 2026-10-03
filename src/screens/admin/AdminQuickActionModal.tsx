import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { COARSE_BY_WORKFLOW } from '../../constants/orderStatus';
import { LOCALE } from '../../constants/locale';
import Icon, { IconName } from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';

/**
 * Quick-add modal used by the Admin / Owner Dashboard action cards.
 * Each supported entity renders a targeted form and persists through the
 * shared dataRepository, which APPENDS the new record to the existing array
 * in AsyncStorage (keys: customers / drivers / transporters / vehicles /
 * transportLoads / orders).
 */

export type QuickAddEntity =
  | 'customer'
  | 'driver'
  | 'transporter'
  | 'vehicle'
  | 'load'
  | 'order';

interface QuickAddField {
  key: string;
  label: string;
  placeholder: string;
  keyboardType?:
    | 'default'
    | 'number-pad'
    | 'decimal-pad'
    | 'email-address'
    | 'phone-pad'
    | 'numbers-and-punctuation';
  required?: boolean;
  /**
   * Money field. Any character that cannot belong to a number is stripped as
   * the user types, and the value is stored as a number — so an order can
   * never be created with a free-text amount like "AED 5,100" or a range.
   */
  numeric?: boolean;
}

interface QuickAddConfig {
  title: string;
  icon: IconName;
  fields: QuickAddField[];
  statusOptions?: { key: string; label: string }[];
  statusDefault?: string;
  categoryOptions?: { key: string; label: string }[];
  categoryDefault?: string;
}
const CONFIGS: Record<QuickAddEntity, QuickAddConfig> = {
  customer: {
    title: 'Add Customer',
    icon: 'customers',
    fields: [
      { key: 'name', label: 'Customer Name *', placeholder: 'e.g. ABC Logistics', required: true },
      { key: 'phone', label: 'Phone *', placeholder: 'e.g. 050-1234567', keyboardType: 'phone-pad', required: true },
      { key: 'email', label: 'Email *', placeholder: 'e.g. ops@abclogistics.ae', keyboardType: 'email-address', required: true },
      { key: 'address', label: 'Address', placeholder: 'e.g. M-4, Mussafah, Abu Dhabi' },
    ],
    statusOptions: [
      { key: 'active', label: 'Active' },
      { key: 'inactive', label: 'Inactive' },
    ],
    statusDefault: 'active',
  },
  driver: {
    title: 'Add Driver',
    icon: 'driver',
    fields: [
      { key: 'name', label: 'Driver Name *', placeholder: 'e.g. Usman Khan', required: true },
      { key: 'phone', label: 'Phone *', placeholder: 'e.g. 052-7654321', keyboardType: 'phone-pad', required: true },
      { key: 'license', label: 'License Number *', placeholder: 'e.g. DL-56789012', required: true },
    ],
    statusOptions: [
      { key: 'active', label: 'Active' },
      { key: 'available', label: 'Available' },
      { key: 'inactive', label: 'Inactive' },
    ],
    statusDefault: 'active',
  },
  transporter: {
    title: 'Add Transporter',
    icon: 'transporter',
    fields: [
      { key: 'name', label: 'Company Name *', placeholder: 'e.g. Mussafah Transport LLC', required: true },
      { key: 'contact', label: 'Contact Person', placeholder: 'e.g. Rashid Al Marzooqi' },
      { key: 'phone', label: 'Phone *', placeholder: 'e.g. 055-1112233', keyboardType: 'phone-pad', required: true },
      { key: 'email', label: 'Email', placeholder: 'e.g. dispatch@mussafahtransport.ae', keyboardType: 'email-address' },
      { key: 'city', label: 'City', placeholder: 'e.g. Abu Dhabi' },
      { key: 'documents', label: 'Trade License / Documents', placeholder: 'e.g. TL-9921-AUH' },
    ],
    statusOptions: [
      { key: 'active', label: 'Active' },
      { key: 'inactive', label: 'Inactive' },
    ],
    statusDefault: 'active',
  },
vehicle: {
    title: 'Add Vehicle',
    icon: 'vehicle',
    fields: [
      { key: 'number', label: 'Plate / Number *', placeholder: 'e.g. AD-2045', required: true },
      { key: 'type', label: 'Vehicle Type', placeholder: 'e.g. Truck / Flatbed / Reefer' },
      { key: 'driver', label: 'Assigned Driver', placeholder: 'e.g. Usman Khan' },
    ],
    statusOptions: [
      { key: 'active', label: 'Active' },
      { key: 'available', label: 'Available' },
      { key: 'maintenance', label: 'Maintenance' },
    ],
    statusDefault: 'available',
  },
  load: {
    title: 'Create Load',
    icon: 'loads',
    fields: [
      { key: 'from', label: 'Pickup Location *', placeholder: 'e.g. Mussafah', required: true },
      { key: 'to', label: 'Destination *', placeholder: 'e.g. Jebel Ali', required: true },
      { key: 'date', label: 'Pickup Date', placeholder: 'e.g. 2026-09-05', keyboardType: 'numbers-and-punctuation' },
      { key: 'price', label: `Price (${LOCALE.currencyCode}) *`, placeholder: 'e.g. 8500', keyboardType: 'number-pad', required: true },
      { key: 'truckType', label: 'Truck Type', placeholder: 'e.g. Box Truck (22 ft)' },
      { key: 'trucks', label: 'Number of Trucks', placeholder: '1', keyboardType: 'number-pad' },
      { key: 'cargo', label: 'Cargo Description', placeholder: 'e.g. Packaged consumer goods' },
      { key: 'state', label: 'Region', placeholder: 'e.g. Abu Dhabi' },
      { key: 'customerName', label: 'Customer (Optional)', placeholder: 'e.g. ABC Logistics' },
    ],
    categoryOptions: [
      { key: 'Domestic', label: 'Domestic' },
      { key: 'Cross Border', label: 'Cross Border' },
    ],
    categoryDefault: 'Domestic',
  },
  order: {
    title: 'Create Order',
    icon: 'orders',
    fields: [
      { key: 'customer', label: 'Customer *', placeholder: 'e.g. ABC Logistics', required: true },
      { key: 'pickup', label: 'Pickup Location *', placeholder: 'e.g. Mussafah', required: true },
      { key: 'delivery', label: 'Destination *', placeholder: 'e.g. Ruwais', required: true },
      { key: 'cargo', label: 'Cargo Description', placeholder: 'e.g. Steel coils' },
      { key: 'quantity', label: 'Quantity', placeholder: 'e.g. 20 tons / 3 trucks' },
      {
        key: 'amount',
        label: `Amount (${LOCALE.currencyCode}) *`,
        placeholder: 'e.g. 4850',
        keyboardType: 'decimal-pad',
        required: true,
        numeric: true,
      },
      { key: 'orderDate', label: 'Order Date', placeholder: 'e.g. 2026-08-30', keyboardType: 'numbers-and-punctuation' },
    ],
    statusOptions: [
      { key: 'pending', label: 'Pending' },
      { key: 'confirmed', label: 'Confirmed' },
    ],
    statusDefault: 'pending',
  },
};
interface AdminQuickActionModalProps {
  visible: boolean;
  entity: QuickAddEntity | null;
  onClose: () => void;
  /** Fired after a successful save so the dashboard can refresh its stats. */
  onSaved: () => void;
}

const emptyForm = (config: QuickAddConfig): Record<string, string> => {
  const form: Record<string, string> = {};
  config.fields.forEach(f => {
    form[f.key] = '';
  });
  return form;
};

const AdminQuickActionModal: React.FC<AdminQuickActionModalProps> = ({
  visible,
  entity,
  onClose,
  onSaved,
}) => {
  const { colors } = useTheme();
  const config = entity ? CONFIGS[entity] : null;

  const [form, setForm] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && config) {
      setForm(emptyForm(config));
      setStatus(config.statusDefault ?? '');
      setCategory(config.categoryDefault ?? '');
      setError('');
      setSaving(false);
    }
    // NOTE: the old `// eslint-disable-next-line react-hooks/exhaustive-deps`
    // here was dead (that rule is not enabled) and tripped
    // `eslint --max-warnings 0`. Removed. Re-add the directive alongside the
    // rule if exhaustive-deps is ever switched on.
  }, [visible, entity]);

  if (!config) return null;

  const trimmed = (key: string) => (form[key] ?? '').trim();

  /**
   * Keeps only characters that can belong to a decimal number (one leading
   * minus, digits, one decimal point). Applied on every keystroke for fields
   * flagged `numeric`, so an operator typing "AED 5,100" ends up with "5100"
   * rather than a corrupted amount reaching the store.
   */
  const sanitizeNumeric = (text: string): string => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const [whole, ...rest] = cleaned.split('.');
    // Keep only the first decimal point; drop empty trailing parts.
    const decimal = rest.length ? `.${rest.join('').replace(/\./g, '')}` : '';
    return `${whole}${decimal}`;
  };

  /** Numeric form value, already sanitized — returns NaN when unusable. */
  const numericValue = (key: string): number => Number(sanitizeNumeric(trimmed(key)));

  const validate = (): string[] | null => {
    const missing = config.fields.filter(f => f.required && !trimmed(f.key));
    if (missing.length > 0) {
      return missing.map(f => f.label.replace(/\s*\*$/, ''));
    }
    // A money field must resolve to a real number, not NaN ("." / "1.2.3").
    const badNumber = config.fields.find(
      f => f.numeric && !Number.isFinite(numericValue(f.key))
    );
    if (badNumber) {
      return [badNumber.label.replace(/\s*\*$/, '')];
    }
    return null;
  };

  const buildPayload = (): Record<string, unknown> => {
    switch (entity) {
      case 'customer':
        return {
          name: trimmed('name'),
          phone: trimmed('phone'),
          email: trimmed('email'),
          address: trimmed('address'),
          status: status || 'active',
        };
      case 'driver':
        return {
          name: trimmed('name'),
          phone: trimmed('phone'),
          license: trimmed('license'),
          status: status || 'active',
        };
      case 'transporter':
        return {
          name: trimmed('name'),
          contact: trimmed('contact'),
          phone: trimmed('phone'),
          email: trimmed('email'),
          city: trimmed('city'),
          documents: trimmed('documents'),
          status: status || 'active',
        };
      case 'vehicle':
        return {
          number: trimmed('number'),
          type: trimmed('type') || 'Truck',
          driver: trimmed('driver'),
          status: status || 'available',
        };
      case 'load': {
        const priceRaw = Number(trimmed('price').replace(/[^0-9.]/g, '')) || 0;
        const nTrucks = parseInt(trimmed('trucks'), 10) || 1;
        const today = new Date().toISOString().slice(0, 10);
        return {
          from: trimmed('from'),
          to: trimmed('to'),
          date: trimmed('date') || today,
          price: trimmed('price'),
          minPrice: priceRaw,
          truckType: trimmed('truckType') || 'Truck',
          trucks: nTrucks,
          cargo: trimmed('cargo'),
          category: (category || 'Domestic') as 'Domestic' | 'Cross Border',
          state: trimmed('state') || 'Abu Dhabi',
          status: 'Available' as const,
          customerName: trimmed('customerName') || undefined,
        };
      }
            case 'order': {
        const today = new Date().toISOString().slice(0, 10);
        return {
          customer: trimmed('customer'),
          orderDate: trimmed('orderDate') || today,
          pickup: trimmed('pickup'),
          delivery: trimmed('delivery'),
          cargo: trimmed('cargo'),
          quantity: trimmed('quantity'),
          amount: numericValue('amount'),
          // A quick-added order always starts at 'Order Created', and `status`
          // is its derived coarse projection (Risk 9). The admin can still pick
          // 'confirmed' — that maps to 'Vehicle Assigned' on the fine axis.
          status: status === 'confirmed'
            ? COARSE_BY_WORKFLOW['Vehicle Assigned']
            : COARSE_BY_WORKFLOW['Order Created'],
          workflowStatus:
            status === 'confirmed' ? 'Vehicle Assigned' : 'Order Created',
          statusHistory: [],
          paymentStatus: 'pending' as const,
        };
      }
      default:
        return {};
    }
  };

  const handleSubmit = async () => {
    const missing = validate();
    if (missing) {
      setError(`Please fill in: ${missing.join(', ')}`);
      return;
    }
    if (!entity) return;
    setSaving(true);
    setError('');
    try {
      const payload = buildPayload() as any;
      let savedId = '';
      switch (entity) {
        case 'customer': {
          const res = await dataRepository.addCustomer(payload);
          savedId = res.id;
          break;
        }
        case 'driver': {
          const res = await dataRepository.addDriver(payload);
          savedId = res.id;
          break;
        }
        case 'transporter': {
          const res = await dataRepository.addTransporter(payload);
          savedId = res.id;
          break;
        }
        case 'vehicle': {
          const res = await dataRepository.addVehicle(payload);
          savedId = res.id;
          break;
        }
        case 'load': {
          const res = await dataRepository.addLoad(payload);
          savedId = res.id;
          break;
        }
        case 'order': {
          const res = await dataRepository.addOrder(payload);
          savedId = res.id;
          break;
        }
      }
      setSaving(false);
      Alert.alert(
        'Saved',
        `${config.title} created as ${savedId} and stored on this device.`
      );
      onClose();
      onSaved();
    } catch (e) {
      console.error('Error saving quick-add record:', e);
      setSaving(false);
      setError('Could not save. Please try again.');
    }
  };
return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.headerRow}>
            <View
              style={[styles.headerIcon, { backgroundColor: `${colors.primary}1A` }]}
            >
              <Icon name={config.icon} size={20} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              {config.title}
            </Text>
            <TouchableOpacity hitSlop={{ top: 8, bottom: 8 }} onPress={onClose}>
              <Icon name="close" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {config.fields.map(field => (
              <FormInput
                key={field.key}
                label={field.label}
                value={form[field.key] ?? ''}
                onChangeText={text =>
                  setForm(prev => ({
                    ...prev,
                    [field.key]: field.numeric ? sanitizeNumeric(text) : text,
                  }))
                }
                placeholder={field.placeholder}
                keyboardType={field.keyboardType}
              />
            ))}

            {config.categoryOptions && (
              <View style={styles.chipBlock}>
                <Text style={[styles.chipLabel, { color: colors.text }]}>
                  Category
                </Text>
                <View style={styles.chipRow}>
                  {config.categoryOptions.map(opt => {
                    const active = category === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary : colors.surfaceLight,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                        onPress={() => setCategory(opt.key)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? '#FFFFFF' : colors.textSecondary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {config.statusOptions && (
              <View style={styles.chipBlock}>
                <Text style={[styles.chipLabel, { color: colors.text }]}>
                  Status
                </Text>
                <View style={styles.chipRow}>
                  {config.statusOptions.map(opt => {
                    const active = status === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary : colors.surfaceLight,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                        onPress={() => setStatus(opt.key)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? '#FFFFFF' : colors.textSecondary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {!!error && (
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            )}

            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={onClose}
                disabled={saving}
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  { backgroundColor: colors.primary },
                  saving && styles.saveBtnDisabled,
                ]}
                onPress={handleSubmit}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    maxHeight: '75%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 8,
    alignSelf: 'center',
    marginVertical: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  form: {
    paddingVertical: 8,
  },
  chipBlock: {
    marginBottom: 16,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 12,
    marginBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '500',
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 96,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default AdminQuickActionModal;
