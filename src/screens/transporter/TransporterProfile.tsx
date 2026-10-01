import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { loadTransporterSnapshot, saveTransporterProfile, TransporterSnapshot } from '../../services/transporterService';
import { getEntityRatingSummary } from '../../services/ratingService';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import { StarRating } from '../../components/ui/StarRating';
import { Avatar } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterProfile'>;

const TransporterProfile: React.FC<Props> = ({ navigation }) => {
  const { user, refreshUser } = useAuth();
  const { colors } = useTheme();
  const nav = useNavigation<NativeStackNavigationProp<TransporterStackParamList>>();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  // Computed from the ratings store (not the legacy static `profile.rating`).
  const [rating, setRating] = useState<{ average: number; count: number }>({ average: 0, count: 0 });

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
      const p = snap.profile;
      setName(p?.name ?? user.name);
      setPhone(p?.phone ?? p?.contactPhone ?? '');
      setEmail(p?.email ?? user.email);
      setCity(p?.city ?? '');
      setAddress(p?.address ?? '');
      const entityId = p?.id ?? user.transporterId;
      if (entityId) {
        const summary = await getEntityRatingSummary(entityId, 'transporter');
        setRating({ average: summary.average, count: summary.count });
      }
    } catch (error) { console.error('Error loading profile:', error); }
    finally { setLoading(false); }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleSave = async () => {
    if (!user) return;
    if (!name.trim()) { setError('Business name is required.'); return; }
    setSaving(true); setError(''); setSaved(false);
    try {
      await saveTransporterProfile(user, { name, phone, email, city, address });
      if (refreshUser) await refreshUser();
      setSaved(true);
    } catch (error) { console.error('Failed to save profile:', error); setError('Could not save profile. Please retry.'); }
    finally { setSaving(false); }
  };

  if (loading) {
    return (<View style={[s.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="Profile" /><LoadingState message="Loading profile…" /></View>);
  }

  const profile = snapshot?.profile;

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title="Profile" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[s.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={[s.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Avatar name={name} size={56} />
          <View style={s.profileMain}><Text style={[s.profileName, { color: colors.text }]}>{name}</Text><Text style={[s.profileMeta, { color: colors.textSecondary }]}>{profile?.id ?? user?.transporterId}</Text>
            {rating.count > 0 ? (
              <View style={s.ratingRow}>
                <StarRating stars={rating.average} count={rating.count} size={13} />
              </View>
            ) : null}
          </View>
        </View>

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Business Information</Text>
          <Text style={[s.inputLabel, { color: colors.textSecondary }]}>Business Name *</Text>
          <TextInput style={[s.input, { color: colors.text, borderColor: colors.border }]} value={name} onChangeText={setName} placeholder="e.g. Mussafah Transport LLC" placeholderTextColor={colors.textMuted} />
          <Text style={[s.inputLabel, { color: colors.textSecondary }]}>Phone</Text>
                    <TextInput style={[s.input, { color: colors.text, borderColor: colors.border }]} value={phone} onChangeText={setPhone} placeholder="+971 2 555 7890" placeholderTextColor={colors.textMuted} keyboardType="phone-pad" />
          <Text style={[s.inputLabel, { color: colors.textSecondary }]}>Email</Text>
          <TextInput style={[s.input, { color: colors.text, borderColor: colors.border }]} value={email} onChangeText={setEmail} placeholder="contact@company.com" placeholderTextColor={colors.textMuted} keyboardType="email-address" autoCapitalize="none" />
          <Text style={[s.inputLabel, { color: colors.textSecondary }]}>City</Text>
                    <TextInput style={[s.input, { color: colors.text, borderColor: colors.border }]} value={city} onChangeText={setCity} placeholder="e.g. Abu Dhabi" placeholderTextColor={colors.textMuted} />
          <Text style={[s.inputLabel, { color: colors.textSecondary }]}>Address</Text>
          <TextInput style={[s.inputArea, { color: colors.text, borderColor: colors.border }]} value={address} onChangeText={setAddress} placeholder="Business address" placeholderTextColor={colors.textMuted} multiline numberOfLines={2} />
        </View>

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Account</Text>
          <View style={s.infoRow}><Text style={[s.infoLabel, { color: colors.textSecondary }]}>Status</Text><Text style={[s.infoValue, { color: colors.success }]}>Active</Text></View>
          <View style={s.infoRow}><Text style={[s.infoLabel, { color: colors.textSecondary }]}>Transporter ID</Text><Text style={[s.infoValue, { color: colors.text }]}>{profile?.id ?? user?.transporterId}</Text></View>
          {profile?.documentsExpiry && <View style={s.infoRow}><Text style={[s.infoLabel, { color: colors.textSecondary }]}>License Expires</Text><Text style={[s.infoValue, { color: colors.text }]}>{profile.documentsExpiry}</Text></View>}
          {user?.transporterType && <View style={s.infoRow}><Text style={[s.infoLabel, { color: colors.textSecondary }]}>Owner Type</Text><Text style={[s.infoValue, { color: colors.text }]}>{user.transporterType === 'fleet' ? 'Fleet Owner' : 'Individual Owner'}</Text></View>}
        </View>

        {!!error && <Text style={[s.errorText, { color: colors.error }]}>{error}</Text>}
        {saved && <Text style={[s.savedText, { color: colors.success }]}>Profile saved successfully.</Text>}
        <PrimaryButton title={saving ? 'Saving…' : 'Save Changes'} onPress={handleSave} disabled={saving} style={s.saveBtn} />
        <TouchableOpacity onPress={() => nav.navigate('TransporterSettings')} style={[s.settingsLink, { borderColor: colors.border }]}>
          <Icon name="settings" size={16} color={colors.primary} /><Text style={[s.settingsLinkText, { color: colors.primary }]}>App Settings</Text>
        </TouchableOpacity>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 }, scroll: { paddingBottom: 24, ...SCREEN_WIDTH }, doneText: { fontSize: 14, fontWeight: '700' },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 16, borderWidth: 1, padding: 15, marginHorizontal: 16, marginTop: 12 },
  profileMain: { flex: 1 }, profileName: { fontSize: 17, fontWeight: '800' }, profileMeta: { fontSize: 12.5, marginTop: 2 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  card: { borderRadius: 14, borderWidth: 1, marginHorizontal: 16, marginTop: 12, paddingHorizontal: 14, paddingVertical: 10 },
  cardTitle: { fontSize: 13.5, fontWeight: '800', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputLabel: { fontSize: 12, fontWeight: '700', marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  inputArea: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, minHeight: 60, textAlignVertical: 'top' },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  infoLabel: { fontSize: 13 }, infoValue: { fontSize: 13, fontWeight: '600' },
  errorText: { fontSize: 12.5, marginHorizontal: 16, marginTop: 10 }, savedText: { fontSize: 12.5, fontWeight: '700', marginHorizontal: 16, marginTop: 10 },
  saveBtn: { marginHorizontal: 16, marginTop: 12 },
  settingsLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderRadius: 9, paddingVertical: 11, marginHorizontal: 16, marginTop: 12 },
  settingsLinkText: { fontSize: 13.5, fontWeight: '700' },
});

export default TransporterProfile;
