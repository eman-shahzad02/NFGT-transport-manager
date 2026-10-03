import React, { useCallback, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { RecoveryRequest } from '../../types/data';
import {
  loadCustomerRecoveryRequests,
  RECOVERY_STATUS_FLOW,
  recoveryIssueLabel,
  recoveryStatusLabel,
  recoveryTowLabel,
} from '../../services/recoveryService';
import { LOCALE } from '../../constants/locale';
import { formatCurrency } from '../../utils/currency';
import ShareButton from '../../components/ui/ShareButton';
import { buildRecoveryShareText } from '../../utils/whatsappShare';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerRecoveryTracking'>;

function formatDateTime(value?: string): string {
  if (!value) return '-';
  const parsed = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(LOCALE.localeTag, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const CustomerRecoveryTracking: React.FC<Props> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [request, setRequest] = useState<RecoveryRequest | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    const requests = await loadCustomerRecoveryRequests(user);
    setRequest(requests.find(item => item.id === route.params.requestId) ?? null);
  }, [user, route.params.requestId]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    load().catch(console.error).finally(() => setLoading(false));
  }, [load]));

  if (loading) return <ScreenContainer scrollable={false}><LoadingState message="Loading recovery request…" /></ScreenContainer>;
  if (!request) return <ScreenContainer scrollable={false}><EmptyState icon="warning" title="Recovery request not found" message="This request may belong to another account or was removed." action={<PrimaryButton title="Go back" onPress={() => navigation.goBack()} />} /></ScreenContainer>;

  const currentIndex = request.status === 'cancelled' ? -1 : RECOVERY_STATUS_FLOW.indexOf(request.status as (typeof RECOVERY_STATUS_FLOW)[number]);
  const historyFor = (status: string) => request.statusHistory?.find(event => event.status === status);
  const vehicle = [request.vehicleMake, request.vehicleModel, request.vehiclePlate].filter(Boolean).join(' · ');

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title="Recovery Tracking" subtitle={`${request.id} · ${recoveryIssueLabel(request.issueType)}`} icon="tow-truck" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}><View style={styles.flex}><Text style={[styles.requestId, { color: colors.textMuted }]}>{request.id}</Text><Text style={[styles.statusTitle, { color: colors.text }]}>{recoveryStatusLabel(request.status)}</Text></View><StatusBadge status={recoveryStatusLabel(request.status)} /></View>
          {request.eta && <Text style={[styles.eta, { color: colors.primary }]}>ETA · {request.eta}</Text>}
        </View>

        <ShareButton
          text={buildRecoveryShareText(request)}
          label={`Share recovery ${request.id} on WhatsApp`}
        />

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Recovery details</Text>
          <InfoRow icon="location" label="Pickup" value={request.location.address ?? 'UAE location'} />
          <InfoRow icon="map" label="Destination" value={request.destination?.address ?? 'To be confirmed'} />
          <InfoRow icon="warning" label="Issue" value={recoveryIssueLabel(request.issueType)} />
          <InfoRow icon="fleet" label="Recovery type" value={recoveryTowLabel(request.towType)} />
          <InfoRow icon="vehicle" label="Vehicle" value={vehicle || 'Not provided'} />
          {request.price !== undefined && <InfoRow icon="wallet" label="Estimated price" value={formatCurrency(request.price)} />}
        </View>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Assigned driver</Text>
          {request.assignedDriverName ? (
            <>
              <InfoRow icon="driver" label="Driver" value={request.assignedDriverName} />
              <InfoRow icon="phone" label="Customer phone" value={request.customerPhone} />
            </>
          ) : (
            <Text style={[styles.muted, { color: colors.textSecondary }]}>A driver will be assigned after operations review.</Text>
          )}
        </View>
        {request.issueDescription && <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={[styles.cardTitle, { color: colors.text }]}>Description</Text><Text style={[styles.description, { color: colors.textSecondary }]}>{request.issueDescription}</Text></View>}
        {request.photoUris && request.photoUris.length > 0 && <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={[styles.cardTitle, { color: colors.text }]}>Photos</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{request.photoUris.map(uri => <Image key={uri} source={{ uri }} style={styles.photo} />)}</ScrollView></View>}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Progress</Text>
        <View style={[styles.timelineCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {RECOVERY_STATUS_FLOW.map((status, index) => { const event = historyFor(status); const reached = currentIndex >= index; const isLast = index === RECOVERY_STATUS_FLOW.length - 1; return <View key={status} style={styles.timelineRow}><View style={styles.timelineRail}><View style={[styles.timelineDot, { borderColor: reached ? colors.success : colors.border, backgroundColor: reached ? colors.success : colors.surface }]} />{!isLast && <View style={[styles.timelineLine, { backgroundColor: reached ? colors.success : colors.border }]} />}</View><View style={styles.timelineText}><Text style={[styles.timelineStatus, { color: reached ? colors.text : colors.textMuted }]}>{recoveryStatusLabel(status)}</Text><Text style={[styles.muted, { color: colors.textSecondary }]}>{event ? formatDateTime(event.at) : reached ? formatDateTime(request.createdAt) : 'Pending'}</Text></View></View>; })}
          {request.status === 'cancelled' && <Text style={[styles.cancelled, { color: colors.error }]}>This request was cancelled.</Text>}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const InfoRow: React.FC<{ icon: 'location' | 'map' | 'warning' | 'fleet' | 'vehicle' | 'wallet' | 'driver' | 'phone'; label: string; value: string }> = ({ icon, label, value }) => {
  const { colors } = useTheme();
  return <View style={styles.infoRow}><Icon name={icon} size={17} color={colors.textSecondary} /><Text style={[styles.infoLabel, { color: colors.text }]}>{label}</Text><Text style={[styles.infoValue, { color: colors.textSecondary }]} numberOfLines={2}>{value}</Text></View>;
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 }, flex: { flex: 1 }, rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusCard: { borderWidth: 1, borderRadius: 16, padding: 17, marginBottom: 14 }, requestId: { fontSize: 12, fontWeight: '700' }, statusTitle: { fontSize: 21, fontWeight: '800', marginTop: 5 }, eta: { fontSize: 13, fontWeight: '700', marginTop: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 14 }, cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 }, infoRow: { flexDirection: 'row', alignItems: 'center', minHeight: 36, gap: 8 }, infoLabel: { fontSize: 13, fontWeight: '600', width: 92 }, infoValue: { flex: 1, fontSize: 13, textAlign: 'right' },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, driverIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, driverName: { fontSize: 14, fontWeight: '700' }, muted: { fontSize: 12, marginTop: 2 }, phone: { fontSize: 12, marginTop: 10 }, callButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }, description: { fontSize: 13, lineHeight: 19 }, photo: { width: 92, height: 92, borderRadius: 10, marginRight: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 }, timelineCard: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 }, timelineRow: { flexDirection: 'row', minHeight: 57 }, timelineRail: { width: 24, alignItems: 'center' }, timelineDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, marginTop: 2 }, timelineLine: { width: 2, flex: 1, marginVertical: 3 }, timelineText: { flex: 1, paddingLeft: 10, paddingBottom: 12 }, timelineStatus: { fontSize: 14, fontWeight: '700' }, cancelled: { fontSize: 13, fontWeight: '700', marginTop: 8 },
});

export default CustomerRecoveryTracking;
