import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Document, Vehicle } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import { loadTransporterSnapshot, TransporterSnapshot, truckOperationalState } from '../../services/transporterService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Icon from '../../components/Icon';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterTruckDetails'>;

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (<View style={st.infoRow}><Text style={[st.infoLabel, { color: colors.textSecondary }]}>{label}</Text><Text style={[st.infoValue, { color: colors.text }]}>{value}</Text></View>);
};

const TransporterTruckDetails: React.FC<Props> = ({ route, navigation }) => {
  const { vehicleId } = route.params;
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
      const v = snap.vehicles.find(vh => vh.id === vehicleId) ?? null;
      setVehicle(v);
      setDocuments((await dataRepository.getDocuments()).filter(d => d.entityType === 'vehicle' && d.entityId === vehicleId));
    } catch (error) { console.error('Error loading truck details:', error); }
    finally { setLoading(false); }
  }, [user, vehicleId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onTripPlates = useMemo(() => new Set((snapshot?.orders ?? []).filter(o => o.status === 'in-transit').map(o => o.vehicleNumber).filter(Boolean) as string[]), [snapshot]);
  const opState = vehicle ? truckOperationalState(vehicle, onTripPlates) : null;
  const assignedDriver = snapshot?.drivers.find(d => d.name === vehicle?.driver) ?? null;
  const currentTrip = snapshot?.trips.find(t => t.vehicle === vehicle?.number && t.status === 'in-transit') ?? null;

  if (loading) {
    return (<View style={[st.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="Truck" /><LoadingState message="Loading truck…" /></View>);
  }
  if (!vehicle) {
    return (<View style={[st.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="Truck" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[st.doneText, { color: colors.primary }]}>Close</Text></TouchableOpacity>} /><EmptyState icon="vehicle" title="Truck not found" /></View>);
  }

  return (
    <View style={[st.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title="Truck" subtitle={`${vehicle.number} · ${vehicle.type}`} rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[st.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />

      <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>
        <View style={[st.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={st.heroIcon}><Icon name="vehicle" size={26} color={colors.primary} /></View>
          <View style={st.heroMain}><Text style={[st.heroPlate, { color: colors.text }]}>{vehicle.number}</Text><Text style={[st.heroType, { color: colors.textSecondary }]}>{vehicle.type}</Text></View>
          {opState && (
            <View style={[st.stateChip, { backgroundColor: opState.tone === 'info' ? `${colors.info}1F` : opState.tone === 'warning' ? `${colors.warning}1F` : opState.tone === 'success' ? `${colors.success}1F` : `${colors.textSecondary}1F` }]}>
              <Text style={[st.stateText, { color: opState.tone === 'info' ? colors.info : opState.tone === 'warning' ? colors.warning : opState.tone === 'success' ? colors.success : colors.textSecondary }]}>{opState.label}</Text>
            </View>
          )}
        </View>

        <View style={[st.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[st.cardTitle, { color: colors.text }]}>Assignment</Text>
          <InfoRow label="Driver" value={vehicle.driver || 'Unassigned'} />
          <InfoRow label="Status" value={vehicle.status} />
          {currentTrip && <InfoRow label="Current Trip" value={`${currentTrip.id} · ${currentTrip.pickup} → ${currentTrip.delivery}`} />}
        </View>

        {assignedDriver && (
          <TouchableOpacity style={[st.driverCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => navigation.navigate('TransporterDriverDetails', { driverId: assignedDriver.id })} activeOpacity={0.85}>
            <Icon name="driver" size={18} color={colors.primary} />
            <View style={st.driverMain}><Text style={[st.driverName, { color: colors.text }]}>{assignedDriver.name}</Text><Text style={[st.driverMeta, { color: colors.textSecondary }]}>{assignedDriver.phone} · {assignedDriver.license}</Text></View>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        <View style={[st.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[st.cardTitle, { color: colors.text }]}>Documents ({documents.length})</Text>
          {documents.length === 0 ? (
            <View style={st.emptyDoc}><Icon name="documents" size={20} color={colors.warning} /><Text style={[st.emptyDocText, { color: colors.textSecondary }]}>Registration / insurance papers missing. Upload for compliance.</Text></View>
          ) : documents.map(doc => (
            <View key={doc.id} style={st.docRow}>
              <Icon name="documents" size={16} color={colors.info} />
              <View style={st.docMain}><Text style={[st.docName, { color: colors.text }]}>{doc.type}</Text><Text style={[st.docMeta, { color: colors.textSecondary }]}>{doc.fileName}{doc.expiryDate ? ` · expires ${doc.expiryDate}` : ''}</Text></View>
              {doc.verificationStatus && <Text style={[st.verifyBadge, { color: doc.verificationStatus === 'verified' ? colors.success : colors.warning }]}>{doc.verificationStatus}</Text>}
            </View>
          ))}
        </View>

        {currentTrip && (
          <TouchableOpacity style={[st.trackBtn, { borderColor: colors.primary }]} onPress={() => navigation.navigate('TransporterTracking' as never)}>
            <Icon name="tracking" size={16} color={colors.primary} /><Text style={[st.trackText, { color: colors.primary }]}>Track Live</Text>
          </TouchableOpacity>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
};

const st = StyleSheet.create({
  flex: { flex: 1 }, scroll: { paddingBottom: 24, ...SCREEN_WIDTH }, doneText: { fontSize: 14, fontWeight: '700' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 16, borderWidth: 1, padding: 15, marginHorizontal: 16, marginTop: 12 },
  heroIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(139,69,19,0.10)', alignItems: 'center', justifyContent: 'center' },
  heroMain: { flex: 1 }, heroPlate: { fontSize: 18, fontWeight: '800' }, heroType: { fontSize: 12.5, marginTop: 2 },
  stateChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 }, stateText: { fontSize: 11.5, fontWeight: '800' },
  card: { borderRadius: 14, borderWidth: 1, marginHorizontal: 16, marginTop: 12, paddingHorizontal: 14, paddingVertical: 6 },
  cardTitle: { fontSize: 13.5, fontWeight: '800', marginTop: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  infoLabel: { fontSize: 13, flexShrink: 0 }, infoValue: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  driverCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, padding: 13, marginHorizontal: 16, marginTop: 12 },
  driverMain: { flex: 1 }, driverName: { fontSize: 14, fontWeight: '700' }, driverMeta: { fontSize: 11.5, marginTop: 1 },
  emptyDoc: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }, emptyDocText: { fontSize: 12.5, flex: 1, lineHeight: 17 },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }, docMain: { flex: 1 },
  docName: { fontSize: 13, fontWeight: '700' }, docMeta: { fontSize: 11, marginTop: 1 }, verifyBadge: { fontSize: 10, fontWeight: '800' },
  trackBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderRadius: 9, paddingVertical: 11, marginHorizontal: 16, marginTop: 14 },
  trackText: { fontSize: 13.5, fontWeight: '700' },
});

export default TransporterTruckDetails;
