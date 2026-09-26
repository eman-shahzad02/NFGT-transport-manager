import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import {
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { AdminMoreParamList, AdminStackParamList } from '../../types/navigation';
import {
  DOCUMENT_EXPIRY_LABELS,
  DocumentExpiryDashboard,
  DocumentExpiryRow,
  DocumentExpiryState,
  RequiredDocGap,
  expiryStateDetail,
  loadDocumentExpiryDashboard,
  uaeDocumentLabel,
} from '../../services/documentService';
import ScreenContainer from '../../components/ui/ScreenContainer';
import DataCard from '../../components/ui/DataCard';
import ChipGroup, { ChipItem } from '../../components/ui/ChipGroup';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type ExpiryNavigation = NativeStackNavigationProp<AdminMoreParamList, 'AdminDocumentExpiry'>;
type ExpiryTabNavigation = NativeStackNavigationProp<AdminStackParamList>;

type ExpiryFilter = 'all' | DocumentExpiryState | 'gaps';

const STATE_COLOR_KEY: Record<
  DocumentExpiryState,
  'error' | 'warning' | 'success' | 'textMuted'
> = {
  expired: 'error',
  expiring: 'warning',
  valid: 'success',
  none: 'textMuted',
};

/**
 * Document expiry dashboard.
 *
 * UAE compliance view over every tracked document: the company's own papers,
 * fleet vehicle papers (mulkiya / insurance), driver papers (Emirates ID,
 * driving licence) and site-access / HSE passes. Documents are grouped by
 * expiry state — Expired, Expiring soon (window from
 * `CompanySettings.documentExpiryAlertDays`) and Valid — plus the drivers and
 * vehicles still missing a document the company requires.
 */
const AdminDocumentExpiry: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<ExpiryNavigation>();
  const [dashboard, setDashboard] = useState<DocumentExpiryDashboard | null>(null);
  const [filter, setFilter] = useState<ExpiryFilter>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setDashboard(await loadDocumentExpiryDashboard());
    } catch (error) {
      console.error('Error loading document expiry dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const rows = dashboard?.rows ?? [];
  const gaps = dashboard?.gaps ?? [];
  const counts = dashboard?.counts ?? { expired: 0, expiring: 0, valid: 0, none: 0 };

  const filteredRows =
    filter === 'gaps' || filter === 'all' ? rows : rows.filter((row) => row.state === filter);

  const chips: ChipItem[] = [
    { label: 'All', value: 'all', count: rows.length },
    { label: 'Expired', value: 'expired', count: counts.expired },
    { label: 'Expiring soon', value: 'expiring', count: counts.expiring },
    { label: 'Valid', value: 'valid', count: counts.valid },
    { label: 'No expiry', value: 'none', count: counts.none },
    { label: 'Missing', value: 'gaps', count: gaps.length },
  ];

  const openOwner = (entityType: DocumentExpiryRow['entityType'], entityId: string) => {
    const tabs = navigation.getParent<ExpiryTabNavigation>();
    switch (entityType) {
      case 'vehicle':
        tabs?.navigate('Operations', { screen: 'Fleet', params: { screen: 'Vehicles' } });
        break;
      case 'driver':
        tabs?.navigate('Operations', { screen: 'Fleet', params: { screen: 'Drivers' } });
        break;
      case 'transporter':
        tabs?.navigate('Operations', { screen: 'Fleet', params: { screen: 'Transporters' } });
        break;
      case 'customer':
        navigation.navigate('Customers');
        break;
      case 'order':
        navigation.navigate('OrderDetails', { id: entityId });
        break;
      default:
        navigation.navigate('Documents');
    }
  };

  const renderRow = ({ item }: { item: DocumentExpiryRow }) => (
    <DataCard
      title={`${item.typeLabel} · ${item.entityName}`}
      subtitle={`${item.fileName} • ${item.entityType} ${item.entityId}`}
      onPress={() => openOwner(item.entityType, item.entityId)}
    >
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Expiry state:</Text>
        <Text style={[styles.value, { color: colors[STATE_COLOR_KEY[item.state]] }]}>
          {DOCUMENT_EXPIRY_LABELS[item.state]}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Expiry date:</Text>
        <Text style={[styles.value, { color: colors.text }]}>{item.expiryDate ?? '—'}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Timing:</Text>
        <Text style={[styles.value, { color: colors.text }]}>
          {expiryStateDetail(item.state, item.daysLeft)}
        </Text>
      </View>
      {item.source === 'document' && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Verification:</Text>
          <StatusBadge status={item.verificationStatus ?? 'pending'} />
        </View>
      )}
    </DataCard>
  );

  const renderGap = ({ item }: { item: RequiredDocGap }) => (
    <DataCard
      title={`${item.entityName} · ${item.scope === 'driver' ? 'Driver' : 'Vehicle'}`}
      subtitle={`${item.missing.length} required document${item.missing.length === 1 ? '' : 's'} missing`}
      onPress={() => openOwner(item.scope, item.entityId)}
    >
      <View style={styles.tagWrap}>
        {item.missing.map((type) => (
          <View key={type} style={[styles.tag, { backgroundColor: `${colors.error}1A` }]}>
            <Text style={[styles.tagText, { color: colors.error }]}>{uaeDocumentLabel(type)}</Text>
          </View>
        ))}
      </View>
    </DataCard>
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading document expiry…" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.toolbar}>
        <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}15` }]}>
          <Icon name="documents" size={20} color={colors.primary} />
        </View>
        <View style={styles.toolbarText}>
          <Text style={[styles.toolbarTitle, { color: colors.text }]}>Document Expiry</Text>
          <Text style={[styles.toolbarSubtitle, { color: colors.textSecondary }]}>
            UAE papers · alerting {dashboard?.alertDays ?? 30} days before expiry
          </Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        {(['expired', 'expiring', 'valid', 'none'] as DocumentExpiryState[]).map((state) => (
          <View
            key={state}
            style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.statValue, { color: colors[STATE_COLOR_KEY[state]] }]}>
              {counts[state]}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {DOCUMENT_EXPIRY_LABELS[state]}
            </Text>
          </View>
        ))}
      </View>

      <ChipGroup
        items={chips}
        selectedValues={[filter]}
        onChange={(values) => setFilter((values[0] as ExpiryFilter) ?? 'all')}
      />

      {filter === 'gaps' ? (
        gaps.length === 0 ? (
          <EmptyState
            icon="check-circle"
            title="Fully compliant"
            message="Every driver and vehicle has the documents your company requires on file."
          />
        ) : (
          <FlatList
            data={gaps}
            keyExtractor={(item) => `${item.scope}-${item.entityId}`}
            renderItem={renderGap}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon="documents"
          title="No documents in this state"
          message="Papers uploaded from Fleet, My Documents or the admin Documents screen appear here with their expiry state."
        />
      ) : (
        <FlatList
          data={filteredRows}
          keyExtractor={(item) => `${item.source}-${item.id}`}
          renderItem={renderRow}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </ScreenContainer>
  );
};

export default AdminDocumentExpiry;

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12 },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  toolbarText: { flex: 1 },
  toolbarTitle: { fontSize: 20, fontWeight: '700' },
  toolbarSubtitle: { fontSize: 12, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 14 },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 10, marginTop: 2, textAlign: 'center' },
  listContent: { padding: 16, paddingBottom: 96 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  label: { fontSize: 13, flex: 1 },
  value: { fontSize: 14, flex: 2, textAlign: 'right', fontWeight: '500' },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  tag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  tagText: { fontSize: 11, fontWeight: '700' },
});
