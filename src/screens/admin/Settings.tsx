import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Alert, Modal, ScrollView, FlatList } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AdminMoreParamList } from '../../types/navigation';
import {
  getLanguageDefinition,
  type Language,
} from '../../i18n';
import { dataRepository } from '../../services/dataRepository';
import {
  UAE_DOCUMENT_TYPES,
  formatDocTypeList,
  parseDocTypeList,
  uaeDocumentLabel,
} from '../../services/documentService';
import { LOCALE } from '../../constants/locale';
import { AppSettings, AdminUser, CompanySettings } from '../../types/data';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Icon, { IconName } from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import ConfirmModal from '../../components/ui/ConfirmModal';

// NOTE: the local `Language` union and `LANGUAGES` array that used to live
// here were a THIRD copy of the language list (alongside LanguageContext and
// AppSettings). They are gone: the canonical registry is
// `SUPPORTED_LANGUAGES` in src/i18n/languages.ts, re-exported through
// `src/i18n`. The inline picker below is replaced by a navigation row to the
// dedicated Language screen (see LanguageScreen).

const USER_ROLES: { key: AdminUser['role']; label: string }[] = [
  { key: 'owner', label: 'Owner' },
  { key: 'manager', label: 'Manager' },
  { key: 'dispatcher', label: 'Dispatcher' },
  { key: 'accountant', label: 'Accountant' },
  { key: 'support', label: 'Support' },
];

type SettingsSection = 'preferences' | 'company' | 'users';

/** Form model for the company settings editor (text inputs for every field). */
interface CompanyForm {
  companyName: string;
  shortName: string;
  email: string;
  phone: string;
  address: string;
  /** UAE Tax Registration Number printed on tax invoices. */
  trn: string;
  currency: string;
  commissionPercent: string;
  taxPercent: string;
  minLoadPrice: string;
  paymentTermsDays: string;
  allowBids: boolean;
  bidWindowHours: string;
  loadExpiryDays: string;
  autoAssignTrips: boolean;
  requirePOD: boolean;
  requiredDriverDocs: string;
  requiredVehicleDocs: string;
  documentExpiryAlertDays: string;
  notifyNewLoad: boolean;
  notifyBidReceived: boolean;
  notifyPaymentReceived: boolean;
  notifyComplaintRaised: boolean;
}

const SECTIONS: { key: SettingsSection; label: string; icon: IconName }[] = [
  { key: 'preferences', label: 'Preferences', icon: 'settings-outline' },
  { key: 'company', label: 'Company Settings', icon: 'admin' },
  { key: 'users', label: 'Users & Permissions', icon: 'customers' },
];

const Settings: React.FC<NativeStackScreenProps<AdminMoreParamList, 'Settings'>> = ({ navigation }) => {
  const { colors, isDark, toggleTheme, darkModeEnabled } = useTheme();
  const { language, t } = useLanguage();
  const [section, setSection] = useState<SettingsSection>('preferences');
  const [notifications, setNotifications] = useState(true);
  
  // Company settings
  const [companySettings, setCompanySettings] = useState<CompanySettings | null>(null);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [companyForm, setCompanyForm] = useState<CompanyForm>({
    companyName: '',
    shortName: '',
    email: '',
    phone: '',
    address: '',
    trn: '',
    currency: LOCALE.currencyCode,
    commissionPercent: '',
    taxPercent: '',
    minLoadPrice: '',
    paymentTermsDays: '',
    allowBids: true,
    bidWindowHours: '',
    loadExpiryDays: '',
    autoAssignTrips: false,
    requirePOD: true,
    requiredDriverDocs: '',
    requiredVehicleDocs: '',
    documentExpiryAlertDays: '',
    notifyNewLoad: true,
    notifyBidReceived: true,
    notifyPaymentReceived: true,
    notifyComplaintRaised: true,
  });

  // Users
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showDeleteUserModal, setShowDeleteUserModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    role: 'manager' as AdminUser['role'],
    permissions: ['*'],
  });

  useEffect(() => {
    loadSettings();
    loadCompanySettings();
    loadUsers();
  }, []);

  const loadSettings = async () => {
    try {
      const s = await dataRepository.getSettings();
      setNotifications(s.notifications);
    } catch (e) {
      console.error('Error loading settings:', e);
    }
  };

  const loadCompanySettings = async () => {
    try {
      const cs = await dataRepository.getCompanySettings();
      setCompanySettings(cs);
      if (cs) {
        setCompanyForm({
          companyName: cs.companyName || '',
          shortName: cs.shortName || '',
          email: cs.email || '',
          phone: cs.phone || '',
          address: cs.address || '',
          trn: cs.trn ?? '',
          currency: cs.currency || LOCALE.currencyCode,
          commissionPercent: String(cs.commissionPercent ?? 8),
          taxPercent: String(cs.taxPercent ?? 0),
          minLoadPrice: String(cs.minLoadPrice ?? 5000),
          paymentTermsDays: String(cs.paymentTermsDays ?? 14),
          allowBids: cs.allowBids ?? true,
          bidWindowHours: String(cs.bidWindowHours ?? 48),
          loadExpiryDays: String(cs.loadExpiryDays ?? 7),
          autoAssignTrips: cs.autoAssignTrips ?? false,
          requirePOD: cs.requirePOD ?? true,
          requiredDriverDocs: formatDocTypeList(cs.requiredDriverDocs ?? []),
          requiredVehicleDocs: formatDocTypeList(cs.requiredVehicleDocs ?? []),
          documentExpiryAlertDays: String(cs.documentExpiryAlertDays ?? 30),
          notifyNewLoad: cs.notifyNewLoad ?? true,
          notifyBidReceived: cs.notifyBidReceived ?? true,
          notifyPaymentReceived: cs.notifyPaymentReceived ?? true,
          notifyComplaintRaised: cs.notifyComplaintRaised ?? true,
        });
      }
    } catch (e) {
      console.error('Error loading company settings:', e);
    }
  };

  const loadUsers = async () => {
    try {
      setUsers(await dataRepository.getUsers());
    } catch (e) {
      console.error('Error loading users:', e);
    }
  };

  const saveNotifications = async (value: boolean) => {
    setNotifications(value);
    try {
      const settings: AppSettings = await dataRepository.getSettings();
      await dataRepository.saveSettings({ ...settings, notifications: value });
      Alert.alert(t('adminSettings.settingsSaved'), t('adminSettings.notificationUpdated'));
    } catch (e) {
      console.error('Error saving settings:', e);
    }
  };

  // Persists the choice. `setLanguage` already writes to storage, so this
  // deliberately does NOT write again (the old code double-saved).
  const currentLanguageDefinition = getLanguageDefinition(language);
  const currentLanguageName = currentLanguageDefinition?.nativeName ?? 'English';
  const currentFlag = currentLanguageDefinition?.flag ?? '🇬🇧';

  const saveCompanySettings = async () => {
    try {
      const current = await dataRepository.getCompanySettings();
      const updated: CompanySettings = {
        ...current,
        companyName: companyForm.companyName || current.companyName,
        shortName: companyForm.shortName || current.shortName,
        email: companyForm.email || current.email,
        phone: companyForm.phone || current.phone,
        address: companyForm.address || current.address,
        trn: companyForm.trn.trim() || current.trn,
        currency: companyForm.currency || current.currency,
        commissionPercent: Number(companyForm.commissionPercent) || current.commissionPercent,
        taxPercent: Number(companyForm.taxPercent) || current.taxPercent,
        minLoadPrice: Number(companyForm.minLoadPrice) || current.minLoadPrice,
        paymentTermsDays: Number(companyForm.paymentTermsDays) || current.paymentTermsDays,
        allowBids: companyForm.allowBids,
        bidWindowHours: Number(companyForm.bidWindowHours) || current.bidWindowHours,
        loadExpiryDays: Number(companyForm.loadExpiryDays) || current.loadExpiryDays,
        autoAssignTrips: companyForm.autoAssignTrips,
                requirePOD: companyForm.requirePOD,
        requiredDriverDocs: parseDocTypeList(companyForm.requiredDriverDocs),
        requiredVehicleDocs: parseDocTypeList(companyForm.requiredVehicleDocs),
        documentExpiryAlertDays: Number(companyForm.documentExpiryAlertDays) || current.documentExpiryAlertDays,
        notifyNewLoad: companyForm.notifyNewLoad,
        notifyBidReceived: companyForm.notifyBidReceived,
        notifyPaymentReceived: companyForm.notifyPaymentReceived,
        notifyComplaintRaised: companyForm.notifyComplaintRaised,
      };
      await dataRepository.saveCompanySettings(updated);
      setCompanySettings(updated);
      setShowCompanyModal(false);
      Alert.alert(t('adminSettings.success'), t('adminSettings.companySaved'));
    } catch (e) {
      console.error('Error saving company settings:', e);
      Alert.alert(t('adminSettings.error'), t('adminSettings.companySaveFailed'));
    }
  };

  const addUser = async () => {
    if (!userForm.name || !userForm.email) {
      Alert.alert(t('adminSettings.required'), t('adminSettings.nameEmailRequired'));
      return;
    }
    try {
      await dataRepository.addUser({
        name: userForm.name,
        email: userForm.email,
        role: userForm.role as AdminUser['role'],
        permissions: userForm.permissions,
        status: 'active',
        createdAt: new Date().toISOString(),
      });
      setShowUserModal(false);
      setUserForm({ name: '', email: '', role: 'manager' as AdminUser['role'], permissions: ['*'] });
      loadUsers();
      Alert.alert(t('adminSettings.success'), t('adminSettings.userAdded'));
    } catch (e) {
      console.error('Error adding user:', e);
      Alert.alert(t('adminSettings.error'), t('adminSettings.userAddFailed'));
    }
  };

  const deleteUser = async () => {
    if (!userToDelete) return;
    try {
      await dataRepository.deleteUser(userToDelete);
      setShowDeleteUserModal(false);
      setUserToDelete(null);
      loadUsers();
      Alert.alert(t('adminSettings.success'), t('adminSettings.userDeleted'));
    } catch (e) {
      console.error('Error deleting user:', e);
      Alert.alert(t('adminSettings.error'), t('adminSettings.userDeleteFailed'));
    }
  };

  const renderRow = (
    icon: IconName,
    title: string,
    subtitle: string,
    right?: React.ReactNode
  ) => (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}15` }]}>
        <Icon name={icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.rowContent}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
      </View>
      {right}
    </View>
  );

  const renderUserItem = ({ item }: { item: AdminUser }) => (
    <View style={[styles.userCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.userHeader}>
        <Text style={[styles.userName, { color: colors.text }]}>{item.name}</Text>
        <StatusBadge status={item.status} />
      </View>
      <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{item.email}</Text>
      <View style={styles.userMeta}>
        <Text style={[styles.userRole, { color: colors.primary }]}>{item.role.toUpperCase()}</Text>
        <Text style={[styles.userPermissions, { color: colors.textMuted }]}>
          {item.permissions.includes('*') ? 'All permissions' : `${item.permissions.length} permissions`}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.deleteUserBtn}
        onPress={() => {
          setUserToDelete(item.id);
          setShowDeleteUserModal(true);
        }}
      >
        <Icon name="delete" size={16} color={colors.error} />
        <Text style={[styles.deleteUserText, { color: colors.error }]}>{t('delete')}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <ScreenContainer>
      {/* Section tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sectionScroll} contentContainerStyle={styles.sectionContent}>
        {SECTIONS.map((s) => (
          <TouchableOpacity
            key={s.key}
            style={[styles.sectionChip, { borderColor: colors.border }, section === s.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setSection(s.key)}
          >
            <Text style={[styles.sectionChipText, { color: section === s.key ? '#FFFFFF' : colors.text }]}>
              {s.key === 'preferences' ? t('adminSettings.preferences') : s.key === 'company' ? t('adminSettings.companySettings') : t('adminSettings.usersPermissions')}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {section === 'preferences' && (
        <>
          {/* Hidden while dark mode is disabled in this build. */}
          {darkModeEnabled &&
            renderRow(
              isDark ? 'sunny' : 'moon',
              isDark ? 'Light Mode' : 'Dark Mode',
              'Switch between light and dark theme',
              <TouchableOpacity style={[styles.themeBtn, { backgroundColor: colors.primary }]} onPress={toggleTheme}>
                <Text style={styles.themeBtnText}>{isDark ? 'Light' : 'Dark'}</Text>
              </TouchableOpacity>
            )}

          {renderRow(
            'notifications-outline',
            t('adminSettings.notifications'),
            'Receive alerts for important updates',
            <Switch
              value={notifications}
              onValueChange={saveNotifications}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          )}

          {/*
            Language now lives on its own screen (screens/settings/
            LanguageScreen). This row is the only admin entry point, so the
            two can never drift apart or show conflicting state.
          */}
          {renderRow(
            'language',
            t('adminSettings.language'),
            'Choose your app language',
            <TouchableOpacity
              style={styles.languageValue}
              onPress={() => navigation.navigate('Language')}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${t('adminSettings.language')}, ${currentLanguageName}`}
            >
              <Text style={[styles.languageValueText, { color: colors.text }]}>
                {currentFlag} {currentLanguageName}
              </Text>
              <Icon name="chevron-right" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </>
      )}

      {section === 'company' && (
        <>
          {renderRow(
            'company',
            'Company Name',
            companySettings?.companyName || 'Not set',
            <Text style={[styles.valueText, { color: colors.text }]}>{companySettings?.companyName || '—'}</Text>
          )}
          {renderRow(
            'mail',
            'Email',
            companySettings?.email || 'Not set',
            <Text style={[styles.valueText, { color: colors.text }]}>{companySettings?.email || '—'}</Text>
          )}
          {renderRow(
            'phone',
            'Phone',
            companySettings?.phone || 'Not set',
            <Text style={[styles.valueText, { color: colors.text }]}>{companySettings?.phone || '—'}</Text>
          )}
          {renderRow(
            'wallet',
            'Currency',
            companySettings?.currency || LOCALE.currencyCode,
            <Text style={[styles.valueText, { color: colors.text }]}>{companySettings?.currency || LOCALE.currencyCode}</Text>
          )}
          {renderRow(
            'earnings',
            'Commission Rate',
            `${companySettings?.commissionPercent || 8}%`,
            <Text style={[styles.valueText, { color: colors.text }]}>{companySettings?.commissionPercent || 8}%</Text>
          )}
          {renderRow(
            'time',
            'Payment Terms',
            `${companySettings?.paymentTermsDays || 14} days`,
            <Text style={[styles.valueText, { color: colors.text }]}>{companySettings?.paymentTermsDays || 14} days</Text>
          )}
          {renderRow(
            'check-circle',
            'POD Required',
            companySettings?.requirePOD ? 'Yes' : 'No',
            <StatusBadge status={companySettings?.requirePOD ? 'verified' : 'pending'} />
          )}

          <TouchableOpacity
            style={[styles.editBtn, { backgroundColor: colors.primary }]}
            onPress={() => setShowCompanyModal(true)}
          >
            <Icon name="edit" size={18} color="#FFFFFF" />
            <Text style={styles.editBtnText}>Edit Company Settings</Text>
          </TouchableOpacity>
        </>
      )}

      {section === 'users' && (
        <>
          <TouchableOpacity
            style={[styles.addUserBtn, { backgroundColor: colors.primary }]}
            onPress={() => setShowUserModal(true)}
          >
            <Icon name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addUserBtnText}>Add User</Text>
          </TouchableOpacity>

          <FlatList
            data={users}
            keyExtractor={(item) => item.id}
            renderItem={renderUserItem}
            contentContainerStyle={styles.usersList}
            ListEmptyComponent={
              <View style={styles.emptyUsers}>
                <Icon name="admin" size={48} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.text }]}>No users yet</Text>
                <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>Add admin users to manage permissions</Text>
              </View>
            }
          />
        </>
      )}

      <Text style={[styles.footer, { color: colors.textMuted }]}>Preferences are saved on this device.</Text>

      {/* Company Settings Modal */}
      <Modal visible={showCompanyModal} transparent animationType="slide" onRequestClose={() => setShowCompanyModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Company Settings</Text>
            <ScrollView style={styles.modalScroll}>
              <FormInput label="Company Name" value={companyForm.companyName} onChangeText={(v) => setCompanyForm({ ...companyForm, companyName: v })} />
              <FormInput label="Short Name" value={companyForm.shortName} onChangeText={(v) => setCompanyForm({ ...companyForm, shortName: v })} />
              <FormInput label="Email" value={companyForm.email} onChangeText={(v) => setCompanyForm({ ...companyForm, email: v })} keyboardType="email-address" />
              <FormInput label="Phone" value={companyForm.phone} onChangeText={(v) => setCompanyForm({ ...companyForm, phone: v })} keyboardType="phone-pad" />
              <FormInput label="Address" value={companyForm.address} onChangeText={(v) => setCompanyForm({ ...companyForm, address: v })} />
              <FormInput label="TRN (VAT Registration No.)" value={companyForm.trn} onChangeText={(v) => setCompanyForm({ ...companyForm, trn: v })} placeholder="100XXXXXXXXXXXX" keyboardType="numeric" />
              <FormInput label="Currency" value={companyForm.currency} onChangeText={(v) => setCompanyForm({ ...companyForm, currency: v })} />
              <FormInput label="Commission Rate (%)" value={companyForm.commissionPercent} onChangeText={(v) => setCompanyForm({ ...companyForm, commissionPercent: v })} keyboardType="numeric" />
              <FormInput label="Tax Rate (%)" value={companyForm.taxPercent} onChangeText={(v) => setCompanyForm({ ...companyForm, taxPercent: v })} keyboardType="numeric" />
              <FormInput label="Min Load Price" value={companyForm.minLoadPrice} onChangeText={(v) => setCompanyForm({ ...companyForm, minLoadPrice: v })} keyboardType="numeric" />
              <FormInput label="Payment Terms (days)" value={companyForm.paymentTermsDays} onChangeText={(v) => setCompanyForm({ ...companyForm, paymentTermsDays: v })} keyboardType="numeric" />
              <FormInput label="Bid Window (hours)" value={companyForm.bidWindowHours} onChangeText={(v) => setCompanyForm({ ...companyForm, bidWindowHours: v })} keyboardType="numeric" />
              <FormInput label="Load Expiry (days)" value={companyForm.loadExpiryDays} onChangeText={(v) => setCompanyForm({ ...companyForm, loadExpiryDays: v })} keyboardType="numeric" />
              <FormInput label="Required Driver Docs (comma separated)" value={companyForm.requiredDriverDocs} onChangeText={(v) => setCompanyForm({ ...companyForm, requiredDriverDocs: v })} />
              <FormInput label="Required Vehicle Docs (comma separated)" value={companyForm.requiredVehicleDocs} onChangeText={(v) => setCompanyForm({ ...companyForm, requiredVehicleDocs: v })} />
              <Text style={[styles.docTypeHint, { color: colors.textMuted }]}>
                Accepted types: {UAE_DOCUMENT_TYPES.map(uaeDocumentLabel).join(', ')}. Entries that
                do not match a UAE document type are ignored.
              </Text>
              <FormInput label="Document Expiry Alert (days)" value={companyForm.documentExpiryAlertDays} onChangeText={(v) => setCompanyForm({ ...companyForm, documentExpiryAlertDays: v })} keyboardType="numeric" />
              
              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Allow Bids (Marketplace)</Text>
                <Switch
                  value={companyForm.allowBids}
                  onValueChange={(v) => setCompanyForm({ ...companyForm, allowBids: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>POD Required</Text>
                <Switch
                  value={companyForm.requirePOD}
                  onValueChange={(v) => setCompanyForm({ ...companyForm, requirePOD: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Auto-Assign Trips</Text>
                <Switch
                  value={companyForm.autoAssignTrips}
                  onValueChange={(v) => setCompanyForm({ ...companyForm, autoAssignTrips: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Notify on New Load</Text>
                <Switch
                  value={companyForm.notifyNewLoad}
                  onValueChange={(v) => setCompanyForm({ ...companyForm, notifyNewLoad: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Notify on Bid Received</Text>
                <Switch
                  value={companyForm.notifyBidReceived}
                  onValueChange={(v) => setCompanyForm({ ...companyForm, notifyBidReceived: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Notify on Payment Received</Text>
                <Switch
                  value={companyForm.notifyPaymentReceived}
                  onValueChange={(v) => setCompanyForm({ ...companyForm, notifyPaymentReceived: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Notify on Complaint Raised</Text>
                <Switch
                  value={companyForm.notifyComplaintRaised}
                  onValueChange={(v) => setCompanyForm({ ...companyForm, notifyComplaintRaised: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowCompanyModal(false)}>
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton title={t('adminSettings.save')} onPress={saveCompanySettings} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Add User Modal */}
      <Modal visible={showUserModal} transparent animationType="slide" onRequestClose={() => setShowUserModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Add User</Text>
            <ScrollView style={styles.modalScroll}>
              <FormInput label="Name *" value={userForm.name} onChangeText={(v) => setUserForm({ ...userForm, name: v })} />
              <FormInput label="Email *" value={userForm.email} onChangeText={(v) => setUserForm({ ...userForm, email: v })} keyboardType="email-address" />
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Role</Text>
              <View style={styles.pickerButtons}>
                {USER_ROLES.map((r) => (
                  <TouchableOpacity
                    key={r.key}
                    style={[styles.pickerButton, userForm.role === r.key && styles.pickerButtonActive, { backgroundColor: userForm.role === r.key ? colors.primary : colors.background, borderColor: colors.border }]}
                    onPress={() => setUserForm({ ...userForm, role: r.key })}
                  >
                    <Text style={[styles.pickerButtonText, { color: userForm.role === r.key ? '#FFFFFF' : colors.text }]}>{r.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowUserModal(false)}>
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton title={t('adminSettings.addUser')} onPress={addUser} />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={showDeleteUserModal}
        title={t('adminSettings.deleteUserTitle')}
        message={t('adminSettings.deleteUserMessage')}
        confirmText={t('delete')}
        cancelText="Cancel"
        type="danger"
        onConfirm={deleteUser}
        onCancel={() => {
          setShowDeleteUserModal(false);
          setUserToDelete(null);
        }}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  sectionScroll: { marginTop: 8 },
  sectionContent: { paddingHorizontal: 16, paddingRight: 24, gap: 8 },
  sectionChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  sectionChipText: { fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1, marginHorizontal: 16, marginTop: 16 },
  iconWrap: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  rowContent: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  rowSubtitle: { fontSize: 13 },
  valueText: { fontSize: 14, fontWeight: '500' },
  themeBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  themeBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginHorizontal: 20, marginTop: 24, marginBottom: 10 },
  /** Tappable value area of the Language row (chevron + current language). */
  languageValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  languageValueText: { fontSize: 14, fontWeight: '600' },
  footer: { textAlign: 'center', fontSize: 12, marginTop: 24 },
  editBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, margin: 16, padding: 16, borderRadius: 14 },
  editBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  addUserBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, margin: 16, padding: 16, borderRadius: 14 },
  addUserBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  usersList: { paddingHorizontal: 16, paddingBottom: 96 },
  userCard: { padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 12 },
  userHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  userName: { fontSize: 16, fontWeight: '600' },
  userEmail: { fontSize: 14, marginBottom: 8 },
  userMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  userRole: { fontSize: 12, fontWeight: '700' },
  userPermissions: { fontSize: 11 },
  deleteUserBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 },
  deleteUserText: { fontSize: 14, fontWeight: '600' },
  emptyUsers: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 16, marginTop: 12 },
  emptySubtext: { fontSize: 13, marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '90%' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },
  modalScroll: { marginBottom: 20 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  switchLabel: { fontSize: 14, fontWeight: '500' },
  docTypeHint: { fontSize: 11.5, lineHeight: 16, marginTop: -6, marginBottom: 12 },
  pickerLabel: { fontSize: 14, fontWeight: '500', marginBottom: 8 },
  pickerButtons: { flexDirection: 'row', gap: 8 },
  pickerButton: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  pickerButtonActive: {},
  pickerButtonText: { fontSize: 14, fontWeight: '500' },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { borderWidth: 1, backgroundColor: 'transparent' },
  modalBtnText: { fontSize: 15, fontWeight: '600' },
});

export default Settings;
