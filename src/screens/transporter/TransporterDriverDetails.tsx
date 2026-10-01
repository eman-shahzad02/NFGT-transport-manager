import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Driver, DriverDocument } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import { driverOperationalStatus, loadTransporterSnapshot, onTripDriverNames, TransporterSnapshot } from '../../services/transporterService';
import { getEntityRatingSummary } from '../../services/ratingService';
import { StarRating } from '../../components/ui/StarRating';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Icon from '../../components/Icon';
import { Avatar } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterDriverDetails'>;

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (<View style={s.infoRow}><Text style={[s.infoLabel, { color: colors.textSecondary }]}>{label}</Text><Text style={[s.infoValue, { color: colors.text }]}>{value}</Text></View>);
};

const TransporterDriverDetails: React.FC<Props> = ({ route, navigation }) => {
  const { driverId } = route.params;
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [docs, setDocs] = useState<DriverDocument[]>([]);
  // Computed from the ratings store, not the legacy static `driver.rating`.
  const [rating, setRating] = useState<{ average: number; count: number }>({ average: 0, count: 0 });

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
      const d = snap.drivers.find(dr => dr.id === driverId) ?? null;
      setDriver(d);
      setDocs(snap.driverDocs.filter(doc => doc.driverId === driverId));
      const summary = await getEntityRatingSummary(driverId, 'driver');
      setRating({ average: summary.average, count: summary.count });
    } catch (error) { console.error('Error loading driver details:', error); }
    finally { setLoading(false); }
  }, [user, driverId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onTripNames = useMemo(() => onTripDriverNames(snapshot?.orders ?? []), [snapshot]);
  const opStatus = driver ? driverOperationalStatus(driver, onTripNames) : null;
  const assignedVehicle = snapshot?.vehicles.find(v => v.driver === driver?.name) ?? null;
  const currentTrip = snapshot?.trips.find(t => t.driver === driver?.name && t.status === 'in-transit') ?? null;

  if (loading) {
    return (<View style={[s.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="Driver" /><LoadingState message="Loading driver…" /></View>);
  }

  if (!driver) {
    return (<View style={[s.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="Driver" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[s.doneText, { color: colors.primary }]}>Close</Text></TouchableOpacity>} /><EmptyState icon="driver" title="Driver not found" /></View>);
  }

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title="Driver" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[s.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={[s.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Avatar uri={driver.photoUri} name={driver.name} size={56} />
          <View style={s.profileMain}>
            <Text style={[s.profileName, { color: colors.text }]}>{driver.name}</Text>
            <Text style={[s.profileMeta, { color: colors.textSecondary }]}>{driver.id} · {driver.license}</Text>
          </View>
          {opStatus && (
            <View style={[s.stateChip, { backgroundColor: opStatus.tone === 'info' ? `${colors.info}1F` : opStatus.tone === 'success' ? `${colors.success}1F` : `${colors.textSecondary}1F` }]}>
              <Text style={[s.stateText, { color: opStatus.tone === 'info' ? colors.info : opStatus.tone === 'success' ? colors.success : colors.textSecondary }]}>{opStatus.label}</Text>
            </View>
          )}
        </View>

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Contact</Text>
          <InfoRow label="Phone" value={driver.phone} />
          {driver.address ? <InfoRow label="Address" value={driver.address} /> : null}
          {rating.count > 0 ? <InfoRow label="Rating" value={`${rating.average.toFixed(1)} / 5 (${rating.count})`} /> : null}
        </View>

        {rating.count > 0 && (
          <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[s.cardTitle, { color: colors.text }]}>Customer Feedback</Text>
            <StarRating stars={rating.average} count={rating.count} size={16} />
          </View>
        )}

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Assignment</Text>
          <InfoRow label="Assigned Truck" value={assignedVehicle ? `${assignedVehicle.number} (${assignedVehicle.type})` : 'Unassigned'} />
          <InfoRow label="Current Trip" value={currentTrip ? `${currentTrip.id} · ${currentTrip.pickup} → ${currentTrip.delivery}` : 'No active trip'} />
          <InfoRow label="Availability" value={driver.status} />
        </View>

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Documents ({docs.length})</Text>
          {docs.length === 0 ? (
            <View style={s.emptyDoc}><Icon name="documents" size={20} color={colors.warning} /><Text style={[s.emptyDocText, { color: colors.textSecondary }]}>No license / ID uploaded. Upload documents for instant payments.</Text></View>
          ) : docs.map(doc => (
            <View key={doc.id} style={s.docRow}>
              <Icon name="documents" size={16} color={colors.info} />
              <View style={s.docMain}><Text style={[s.docName, { color: colors.text }]}>{doc.type}</Text><Text style={[s.docMeta, { color: colors.textSecondary }]}>{doc.fileName ?? doc.type} · {new Date(doc.uploadedAt).toLocaleDateString()}</Text></View>
            </View>
          ))}
        </View>

        {currentTrip && (
          <TouchableOpacity style={[s.tripBtn, { borderColor: colors.primary }]} onPress={() => navigation.navigate('TransporterTracking')}>
            <Icon name="tracking" size={16} color={colors.primary} /><Text style={[s.tripText, { color: colors.primary }]}>Track Active Trip</Text>
          </TouchableOpacity>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 }, scroll: { paddingBottom: 24, ...SCREEN_WIDTH }, doneText: { fontSize: 14, fontWeight: '700' },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 16, borderWidth: 1, padding: 15, marginHorizontal: 16, marginTop: 12 },
  profileMain: { flex: 1 }, profileName: { fontSize: 17, fontWeight: '800' }, profileMeta: { fontSize: 12.5, marginTop: 2 },
  stateChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 }, stateText: { fontSize: 11.5, fontWeight: '800' },
  card: { borderRadius: 14, borderWidth: 1, marginHorizontal: 16, marginTop: 12, paddingHorizontal: 14, paddingVertical: 6 },
  cardTitle: { fontSize: 13.5, fontWeight: '800', marginTop: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  infoLabel: { fontSize: 13, flexShrink: 0 }, infoValue: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  emptyDoc: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  emptyDocText: { fontSize: 12.5, flex: 1, lineHeight: 17 },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  docMain: { flex: 1 }, docName: { fontSize: 13, fontWeight: '700' }, docMeta: { fontSize: 11, marginTop: 1 },
  tripBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderRadius: 9, paddingVertical: 11, marginHorizontal: 16, marginTop: 14 },
  tripText: { fontSize: 13.5, fontWeight: '700' },
});

export default TransporterDriverDetails;
