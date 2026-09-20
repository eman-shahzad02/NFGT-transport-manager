import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { ROLE_META } from '../../constants/roles';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Icon from '../../components/Icon';

const Profile: React.FC = () => {
  const { colors } = useTheme();
  const { user, logout } = useAuth();

  const roleMeta = user ? ROLE_META[user.role] : null;

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const fields: { label: string; value: string }[] = user
    ? [
        { label: 'Name', value: user.name },
        { label: 'Email', value: user.email },
        { label: 'Role', value: roleMeta ? roleMeta.title : user.role },
        { label: 'Account ID', value: user.id },
        { label: 'Status', value: user.status.charAt(0).toUpperCase() + user.status.slice(1) },
      ]
    : [];

  return (
    <ScreenContainer>
      <View style={[styles.avatarCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Icon name="profile" size={40} color="#FFFFFF" />
        </View>
        <Text style={[styles.name, { color: colors.text }]}>{user?.name}</Text>
        <Text style={[styles.role, { color: colors.primary }]}>{roleMeta?.title}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {fields.map((f) => (
          <View key={f.label} style={styles.fieldRow}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{f.label}</Text>
            <Text style={[styles.fieldValue, { color: colors.text }]}>{f.value}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: colors.error }]} onPress={handleLogout}>
        <Icon name="logout" size={18} color="#FFFFFF" />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  avatarCard: { margin: 16, padding: 24, borderRadius: 16, borderWidth: 1, alignItems: 'center' },
  avatar: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  name: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  role: { fontSize: 14, fontWeight: '600' },
  card: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8 },
  fieldRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E0DCD5' },
  fieldLabel: { fontSize: 14 },
  fieldValue: { fontSize: 14, fontWeight: '600', flex: 1, textAlign: 'right' },
  logoutBtn: { margin: 16, padding: 16, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  logoutText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});

export default Profile;
