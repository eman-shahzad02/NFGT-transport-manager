import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverStackParamList } from '../../types/navigation';
import { RecoveryRequest, Vehicle } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import { captureGpsPosition } from '../../services/driverService';
import { advanceRecoveryStatus, loadDriverRecoveryAssignments, nextRecoveryStatus, recoveryIssueLabel, recoveryStatusLabel, recoveryTowLabel } from '../../services/recoveryService';
import { LOCALE } from '../../constants/locale';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import StatusBadge from '../../components/ui/StatusBadge';
import PrimaryButton from '../../components/ui/PrimaryButton';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import Icon from '../../components/Icon';
import { DriverScreenHeader, InfoRow } from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = NativeStackScreenProps<DriverStackParamList, 'DriverRecoveryJobs'>;

function formatTime(value?: string): string {
  if (!value) return '';
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(LOCALE.localeTag, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const DriverRecoveryJobs: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [requests, setRequests] = useState<RecoveryRequest[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [assigned, fleet] = await Promise.all([loadDriverRecoveryAssignments(user), dataRepository.getVehicles()]);
      setRequests(assigned);
      setVehicles(fleet);
    } catch (error) {
      console.error('Error loading recovery jobs:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const advance = async (request: RecoveryRequest) => {
    const next = nextRecoveryStatus(request.status);
    if (!next) return;
    setBusyId(request.id);
    try {
      const coords = await captureGpsPosition();
      const note = coords ? `GPS check-in: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : 'GPS unavailable; timestamp-only status update';
      await dataRepository.updateRecoveryRequest(request.id, advanceRecoveryStatus(request, next, note));
      await load();
    } catch (error) {
      console.error('Error updating recovery job:', error);
      Alert.alert('Update failed', 'The recovery job could not be updated. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const vehicleFor = (request: RecoveryRequest) => vehicles.find(vehicle => vehicle.id === request.assignedVehicleId);

  return (
    <ScreenContainer scrollable={false}>
      <DriverScreenHeader title="Recovery Jobs" subtitle="Assigned roadside assistance" showBackButton onBackPress={goBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {requests.length === 0 ? <EmptyState icon="tow-truck" title="No recovery assignments" message="Operations-assigned recovery jobs will appear here." /> : requests.map(request => {
          const next = nextRecoveryStatus(request.status);
          const vehicle = vehicleFor(request);
          return <View key={request.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.topRow}><View style={styles.flex}><Text style={[styles.requestId, { color: colors.textMuted }]}>{request.id} · {formatTime(request.createdAt)}</Text><Text style={[styles.title, { color: colors.text }]}>{recoveryIssueLabel(request.issueType)}</Text></View><StatusBadge status={recoveryStatusLabel(request.status)} /></View>
            <Text style={[styles.address, { color: colors.textSecondary }]}>{request.location.address ?? 'UAE location'}</Text>
            {request.destination?.address && <Text style={[styles.address, { color: colors.textSecondary }]}>Drop-off · {request.destination.address}</Text>}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <InfoRow iconName="customers" label="Customer" value={request.customerName} />
            <InfoRow iconName="phone" label="Phone" value={request.customerPhone} />
            <InfoRow iconName="fleet" label="Recovery" value={recoveryTowLabel(request.towType)} />
            <InfoRow iconName="vehicle" label="Vehicle" value={vehicle?.number ?? request.assignedVehicleId ?? 'To be confirmed'} />
            {request.price !== undefined && <InfoRow iconName="wallet" label="Price" value={formatCurrency(request.price)} />}
            {request.issueDescription && <Text style={[styles.description, { color: colors.textSecondary }]}>{request.issueDescription}</Text>}
            {next && <PrimaryButton title={`Accept · ${recoveryStatusLabel(next)}`} onPress={() => advance(request)} loading={busyId === request.id} icon="check" style={styles.action} />}
            {!next && <View style={[styles.doneRow, { backgroundColor: `${colors.success}18` }]}><Icon name="check-circle" size={18} color={colors.success} /><Text style={[styles.doneText, { color: colors.success }]}>Recovery job completed</Text></View>}
          </View>;
        })}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 }, flex: { flex: 1 }, topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }, requestId: { fontSize: 12, fontWeight: '700' }, title: { fontSize: 18, fontWeight: '800', marginTop: 5 }, address: { fontSize: 13, marginTop: 8 }, divider: { height: 1, marginVertical: 10 }, description: { fontSize: 13, lineHeight: 19, marginTop: 8 }, action: { marginTop: 14 }, doneRow: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 10, padding: 11, marginTop: 14 }, doneText: { fontSize: 13, fontWeight: '700' }, card: { borderWidth: 1, borderRadius: 15, padding: 15, marginBottom: 14 },
});

export default DriverRecoveryJobs;
