import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CompositeScreenProps } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  TransporterStackParamList,
  TransporterTabParamList,
} from '../../types/navigation';
import { Document, Vehicle } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import { loadTransporterSnapshot, TransporterSnapshot, truckOperationalState } from '../../services/transporterService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Icon from '../../components/Icon';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

/**
 * "My Truck" is a bottom tab, but its quick actions open root-stack screens
 * (bids, earnings, tracking) and sibling tabs (loads), so it is typed as a
 * composite of both navigators.
 */
type Props = CompositeScreenProps<
  BottomTabScreenProps<TransporterTabParamList, 'TMyTruck'>,
  NativeStackScreenProps<TransporterStackParamList>
>;

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (<View style={s.infoRow}><Text style={[s.infoLabel, { color: colors.textSecondary }]}>{label}</Text><Text style={[s.infoValue, { color: colors.text }]}>{value}</Text></View>);
};

const TransporterMyTruck: React.FC<Props> = ({ navigation }) => {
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
      const v = snap.vehicles[0] ?? null;
      setVehicle(v);
      setDocuments((await dataRepository.getDocuments()).filter(d => d.entityType === 'vehicle' && d.entityId === (v?.id ?? '')));
    } catch (error) { console.error('Error loading my truck:', error); }
    finally { setLoading(false); }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onTripPlates = useMemo(() => new Set((snapshot?.orders ?? []).filter(o => o.status === 'in-transit').map(o => o.vehicleNumber).filter(Boolean) as string[]), [snapshot]);
  const opState = vehicle ? truckOperationalState(vehicle, onTripPlates) : null;
  const currentTrip = snapshot?.trips.find(t => t.vehicle === vehicle?.number && t.status === 'in-transit') ?? null;
  const assignedDriver = snapshot?.drivers.find(d => d.name === vehicle?.driver) ?? null;

  if (loading) {
    return (<View style={[s.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="My Truck" /><LoadingState message="Loading your truck…" /></View>);
  }

  if (!vehicle) {
    return (
      <View style={[s.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="My Truck" />
        <EmptyState icon="vehicle" title="No truck added yet" message="Add your single truck to start bidding on loads and tracking trips." />
      </View>
    );
  }

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title="My Truck" subtitle={`${vehicle.number} · ${vehicle.type}`} />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={[s.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={s.heroIcon}><Icon name="vehicle" size={28} color={colors.primary} /></View>
          <View style={s.heroMain}><Text style={[s.heroPlate, { color: colors.text }]}>{vehicle.number}</Text><Text style={[s.heroType, { color: colors.textSecondary }]}>{vehicle.type}</Text></View>
          {opState && (
            <View style={[s.stateChip, { backgroundColor: opState.tone === 'info' ? `${colors.info}1F` : opState.tone === 'warning' ? `${colors.warning}1F` : opState.tone === 'success' ? `${colors.success}1F` : `${colors.textSecondary}1F` }]}>
              <Text style={[s.stateText, { color: opState.tone === 'info' ? colors.info : opState.tone === 'warning' ? colors.warning : opState.tone === 'success' ? colors.success : colors.textSecondary }]}>{opState.label}</Text>
            </View>
          )}
        </View>

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Status</Text>
          <InfoRow label="Availability" value={vehicle.status} />
          <InfoRow label="Driver" value={vehicle.driver || 'Not assigned'} />
          {currentTrip && <InfoRow label="Current Trip" value={`${currentTrip.id} · ${currentTrip.pickup} → ${currentTrip.delivery}`} />}
        </View>

        {assignedDriver && (
          <TouchableOpacity style={[s.driverCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => navigation.navigate('TransporterTracking')} activeOpacity={0.85}>
            <Icon name="driver" size={18} color={colors.primary} />
            <View style={s.driverMain}><Text style={[s.driverName, { color: colors.text }]}>{assignedDriver.name}</Text><Text style={[s.driverMeta, { color: colors.textSecondary }]}>{assignedDriver.phone}</Text></View>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Documents ({documents.length})</Text>
          {documents.length === 0 ? (
            <View style={s.emptyDoc}><Icon name="documents" size={20} color={colors.warning} /><Text style={[s.emptyDocText, { color: colors.textSecondary }]}>Upload registration & insurance to stay compliant.</Text></View>
          ) : documents.map(doc => (
            <View key={doc.id} style={s.docRow}>
              <Icon name="documents" size={16} color={colors.info} />
              <View style={s.docMain}><Text style={[s.docName, { color: colors.text }]}>{doc.type}</Text><Text style={[s.docMeta, { color: colors.textSecondary }]}>{doc.fileName}{doc.expiryDate ? ` · expires ${doc.expiryDate}` : ''}</Text></View>
              {doc.verificationStatus && <Text style={[s.verifyBadge, { color: doc.verificationStatus === 'verified' ? colors.success : colors.warning }]}>{doc.verificationStatus}</Text>}
            </View>
          ))}
        </View>

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Quick Actions</Text>
          <View style={s.actionGrid}>
            <TouchableOpacity style={[s.actionTile, { borderColor: colors.border }]} onPress={() => navigation.navigate('TLoads')}>
              <Icon name="loads" size={20} color={colors.primary} /><Text style={[s.actionLabel, { color: colors.text }]}>Find Loads</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.actionTile, { borderColor: colors.border }]} onPress={() => navigation.navigate('TransporterMyBids')}>
              <Icon name="note" size={20} color={colors.primary} /><Text style={[s.actionLabel, { color: colors.text }]}>My Bids</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.actionTile, { borderColor: colors.border }]} onPress={() => navigation.navigate('TransporterTracking')}>
              <Icon name="tracking" size={20} color={colors.primary} /><Text style={[s.actionLabel, { color: colors.text }]}>Tracking</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.actionTile, { borderColor: colors.border }]} onPress={() => navigation.navigate('TransporterEarnings')}>
              <Icon name="earnings" size={20} color={colors.primary} /><Text style={[s.actionLabel, { color: colors.text }]}>Earnings</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 }, scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 16, borderWidth: 1, padding: 15, marginHorizontal: 16, marginTop: 12 },
  heroIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: 'rgba(139,69,19,0.10)', alignItems: 'center', justifyContent: 'center' },
  heroMain: { flex: 1 }, heroPlate: { fontSize: 19, fontWeight: '800' }, heroType: { fontSize: 12.5, marginTop: 2 },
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
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6, marginBottom: 8 },
  actionTile: { width: '47%', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingVertical: 14 },
  actionLabel: { fontSize: 12, fontWeight: '700' },
});

export default TransporterMyTruck;
