import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { User } from '../../types/user';
import { setTransporterType } from '../../services/transporterTypeService';
import ConfirmModal from '../../components/ui/ConfirmModal';
import Icon from '../../components/Icon';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterSettings'>;

const TransporterSettings: React.FC<Props> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { colors, toggleTheme, isDark, darkModeEnabled } = useTheme();
  const nav = useNavigation<NativeStackNavigationProp<TransporterStackParamList>>();
  const [ownerType, setOwnerType] = useState<User['transporterType']>(user?.transporterType);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const handleSwitchType = async (type: 'fleet' | 'individual') => {
    if (!user) return;
    try {
      await setTransporterType(user, type);
      setOwnerType(type);
      nav.navigate('TransporterOnboarding', { change: true });
    } catch (error) { console.error('Failed to switch owner type:', error); }
  };

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title="Settings" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[s.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[s.sectionTitle, { color: colors.text }]}>Owner Type</Text>
        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={s.row}><Icon name={ownerType === 'fleet' ? 'fleet' : 'vehicle'} size={18} color={colors.primary} /><View style={s.rowMain}><Text style={[s.rowLabel, { color: colors.text }]}>{ownerType === 'fleet' ? 'Fleet Owner' : ownerType === 'individual' ? 'Individual Owner' : 'Not selected'}</Text><Text style={[s.rowSub, { color: colors.textSecondary }]}>{ownerType === 'fleet' ? 'Multiple trucks & drivers' : 'Single vehicle operation'}</Text></View></View>
          <TouchableOpacity style={[s.changeBtn, { borderColor: colors.border }]} onPress={() => nav.navigate('TransporterOnboarding', { change: true})}>
            <Text style={[s.changeText, { color: colors.primary }]}>Change</Text>
          </TouchableOpacity>
        </View>

        {/* Appearance - the dark mode switch is hidden while dark mode is off. */}
        {darkModeEnabled && (
          <>
            <Text style={[s.sectionTitle, { color: colors.text }]}>Appearance</Text>
            <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={s.row}><Icon name={isDark ? 'moon' : 'sunny'} size={18} color={colors.primary} /><View style={s.rowMain}><Text style={[s.rowLabel, { color: colors.text }]}>Dark Mode</Text></View><Switch value={isDark} onValueChange={toggleTheme} trackColor={{ true: colors.primary }} /></View>
            </View>
          </>
        )}

        <Text style={[s.sectionTitle, { color: colors.text }]}>Account</Text>
        <TouchableOpacity style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => nav.navigate('TransporterProfile')}>
          <View style={s.row}><Icon name="profile" size={18} color={colors.primary} /><View style={s.rowMain}><Text style={[s.rowLabel, { color: colors.text }]}>Edit Profile</Text><Text style={[s.rowSub, { color: colors.textSecondary }]}>Business name, contact, address</Text></View></View><Icon name="chevron-right" size={16} color={colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => nav.navigate('TransporterCompliance')}>
          <View style={s.row}><Icon name="documents" size={18} color={colors.primary} /><View style={s.rowMain}><Text style={[s.rowLabel, { color: colors.text }]}>Documents & Compliance</Text><Text style={[s.rowSub, { color: colors.textSecondary }]}>Trade license, vehicle & driver papers</Text></View></View><Icon name="chevron-right" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={[s.sectionTitle, { color: colors.text }]}>Support</Text>
        <TouchableOpacity style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => nav.navigate('TransporterSupport')}>
          <View style={s.row}><Icon name="support" size={18} color={colors.primary} /><View style={s.rowMain}><Text style={[s.rowLabel, { color: colors.text }]}>Help Center</Text><Text style={[s.rowSub, { color: colors.textSecondary }]}>FAQs, tickets, contact us</Text></View></View><Icon name="chevron-right" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={[s.sectionTitle, { color: colors.text }]}>About</Text>
        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={s.row}><Icon name="info" size={18} color={colors.primary} /><View style={s.rowMain}><Text style={[s.rowLabel, { color: colors.text }]}>NFGT Fleet Partner</Text><Text style={[s.rowSub, { color: colors.textSecondary }]}>Version 1.0.0</Text></View></View>
        </View>

        <TouchableOpacity style={[s.logoutBtn, { borderColor: colors.error }]} onPress={() => setLogoutVisible(true)}>
          <Icon name="logout" size={17} color={colors.error} /><Text style={[s.logoutText, { color: colors.error }]}>Log out</Text>
        </TouchableOpacity>
        <Text style={[s.footerNote, { color: colors.textMuted }]}>New Faisalabad General Transport and Car Recovery - LLC</Text>
        <View style={{ height: 24 }} />
      </ScrollView>

      <ConfirmModal visible={logoutVisible} title="Log out?" message="You will need to sign in again to manage your fleet." confirmText="Logout" onCancel={() => setLogoutVisible(false)} onConfirm={logout} />
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 }, scroll: { paddingBottom: 24, ...SCREEN_WIDTH }, doneText: { fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 13.5, fontWeight: '800', marginHorizontal: 16, marginTop: 18, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.6 },
  card: { borderRadius: 14, borderWidth: 1, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowMain: { flex: 1 }, rowLabel: { fontSize: 14, fontWeight: '600' }, rowSub: { fontSize: 11.5, marginTop: 1 },
  changeBtn: { borderWidth: 1.5, borderRadius: 9, paddingHorizontal: 14, paddingVertical: 8, alignSelf: 'flex-start', marginTop: 8, marginBottom: 4 },
  changeText: { fontSize: 13, fontWeight: '700' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderRadius: 12, paddingVertical: 13, marginHorizontal: 16, marginTop: 22 },
  logoutText: { fontSize: 15, fontWeight: '700' },
  footerNote: { fontSize: 10.5, textAlign: 'center', marginTop: 16, letterSpacing: 0.4 },
});

export default TransporterSettings;
