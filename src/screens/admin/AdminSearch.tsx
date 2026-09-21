import React, { useCallback, useMemo, useState } from 'react';
import { formatCurrency } from '../../utils/currency';
import { SectionList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import {
  Customer,
  Driver,
  Invoice,
  Load,
  Order,
  Transporter,
  Trip,
  Vehicle,
} from '../../types/data';
import { AdminMoreParamList, AdminStackParamList } from '../../types/navigation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import AppHeader from '../../components/ui/AppHeader';
import SearchBar from '../../components/ui/SearchBar';
import EmptyState from '../../components/ui/EmptyState';
import Icon, { IconName } from '../../components/Icon';

type MoreNav = NativeStackNavigationProp<AdminMoreParamList>;
type TabNav = NativeStackNavigationProp<AdminStackParamList>;

interface SearchHit {
  id: string;
  group: string;
  icon: IconName;
  title: string;
  subtitle: string;
  badge?: string;
  go: () => void;
}

interface Section {
  title: string;
  data: SearchHit[];
}

const AdminSearch: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<MoreNav>();
  const [query, setQuery] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loads, setLoads] = useState<Load[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [c, t, d, v, l, o, tr, i] = await Promise.all([
            dataRepository.getCustomers(),
            dataRepository.getTransporters(),
            dataRepository.getDrivers(),
            dataRepository.getVehicles(),
            dataRepository.getLoads(),
            dataRepository.getOrders(),
            dataRepository.getTrips(),
            dataRepository.getInvoices(),
          ]);
          if (!active) return;
          setCustomers(c);
          setTransporters(t);
          setDrivers(d);
          setVehicles(v);
          setLoads(l);
          setOrders(o);
          setTrips(tr);
          setInvoices(i);
        } catch (e) {
          console.error('Error loading search data:', e);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const tab = navigation.getParent<TabNav>();

  const sections = useMemo<Section[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) return [];
    const hit = (...fields: (string | number | undefined)[]) =>
      fields.some((f) => String(f ?? '').toLowerCase().includes(q));

    const hits: SearchHit[] = [];

    customers.forEach((c) => {
      if (hit(c.id, c.name, c.phone, c.email, c.address)) {
        hits.push({
          id: `customer-${c.id}`,
          group: 'Customers',
          icon: 'customers',
          title: c.name,
          subtitle: `${c.id} · ${c.phone}`,
          badge: c.status,
          go: () => navigation.navigate('Customers'),
        });
      }
    });
    transporters.forEach((t) => {
      if (hit(t.id, t.name, t.contact, t.phone, t.email, t.city)) {
        hits.push({
          id: `transporter-${t.id}`,
          group: 'Transporters',
          icon: 'transporter',
          title: t.name,
          subtitle: `${t.id} · ${t.city}`,
          badge: t.status,
          go: () => tab?.navigate('Operations', { screen: 'Fleet', params: { screen: 'Transporters' } }),
        });
      }
    });
    drivers.forEach((d) => {
      if (hit(d.id, d.name, d.phone, d.license)) {
        hits.push({
          id: `driver-${d.id}`,
          group: 'Drivers',
          icon: 'driver',
          title: d.name,
          subtitle: `${d.id} · ${d.license}`,
          badge: d.status,
          go: () => tab?.navigate('Operations', { screen: 'Fleet', params: { screen: 'Drivers' } }),
        });
      }
    });
    vehicles.forEach((v) => {
      if (hit(v.id, v.number, v.type, v.driver)) {
        hits.push({
          id: `vehicle-${v.id}`,
          group: 'Vehicles',
          icon: 'vehicle',
          title: v.number,
          subtitle: `${v.id} · ${v.type} · ${v.driver || 'Unassigned'}`,
          badge: v.status,
          go: () => tab?.navigate('Operations', { screen: 'Fleet', params: { screen: 'Vehicles' } }),
        });
      }
    });

    loads.forEach((l) => {
      if (hit(l.id, l.cargo, l.from, l.to, l.customerName, l.truckType, l.category)) {
        hits.push({
          id: `load-${l.id}`,
          group: 'Loads',
          icon: 'loads',
          title: `${l.from} → ${l.to}`,
          subtitle: `${l.id} · ${l.cargo}${l.customerName ? ` · ${l.customerName}` : ''}`,
          badge: l.status,
          go: () => tab?.navigate('Operations', { screen: 'Loads', params: { status: 'All' } }),
        });
      }
    });
    orders.forEach((o) => {
      if (hit(o.id, o.customer, o.pickup, o.delivery, o.cargo, o.transporterName)) {
        hits.push({
          id: `order-${o.id}`,
          group: 'Orders',
          icon: 'orders',
          title: o.id,
          subtitle: `${o.customer} · ${o.pickup} → ${o.delivery}`,
          badge: o.status,
          go: () => navigation.navigate('OrderDetails', { id: o.id }),
        });
      }
    });
    trips.forEach((t) => {
      if (hit(t.id, t.customer, t.driver, t.vehicle, t.pickup, t.delivery)) {
        hits.push({
          id: `trip-${t.id}`,
          group: 'Trips',
          icon: 'trips',
          title: t.id,
          subtitle: `${t.customer} · ${t.driver} · ${t.vehicle}`,
          badge: t.status,
          go: () => tab?.navigate('Operations', { screen: 'Fleet', params: { screen: 'Trips' } }),
        });
      }
    });
    invoices.forEach((i) => {
      if (hit(i.id, i.customerName, i.orderId, String(i.amount))) {
        hits.push({
          id: `invoice-${i.id}`,
          group: 'Invoices',
          icon: 'receipt',
          title: i.id,
          subtitle: `${i.customerName} · ${formatCurrency(Number(i.amount))}`,
          badge: i.status,
          go: () => navigation.navigate('Invoices'),
        });
      }
    });

    const groups: Section[] = [];
    hits.forEach((h) => {
      let section = groups.find((g) => g.title === h.group);
      if (!section) {
        section = { title: h.group, data: [] };
        groups.push(section);
      }
      section.data.push(h);
    });
    return groups;
  }, [query, customers, transporters, drivers, vehicles, loads, orders, trips, invoices, navigation, tab]);

  const total = sections.reduce((sum, s) => sum + s.data.length, 0);

  const renderHit = ({ item }: { item: SearchHit }) => (
    <TouchableOpacity
      style={[styles.hit, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onPress={item.go}
      activeOpacity={0.7}
    >
      <View style={[styles.hitIcon, { backgroundColor: `${colors.primary}18` }]}>
        <Icon name={item.icon} size={19} color={colors.primary} />
      </View>
      <View style={styles.hitBody}>
        <Text style={[styles.hitTitle, { color: colors.text }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[styles.hitSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </View>
      {item.badge ? (
        <View style={[styles.badge, { backgroundColor: `${colors.primary}15` }]}>
          <Text style={[styles.badgeText, { color: colors.primary }]}>{item.badge}</Text>
        </View>
      ) : null}
      <Icon name="chevron-right" size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader
        title="Search"
        subtitle="Customers, fleet, loads, orders & finance"
        showBackButton
        onBackPress={() => navigation.goBack()}
      />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, ID, phone, route..."
        onClear={() => setQuery('')}
      />
      {query.trim().length === 0 ? (
        <EmptyState
          icon="search"
          title="Search everything"
          message="Find customers, transporters, drivers, vehicles, loads, orders, trips and invoices across the business."
        />
      ) : total === 0 ? (
        <EmptyState icon="search" title="No results" message={`Nothing matches “${query.trim()}”.`} />
      ) : (
        <>
          <View style={styles.countRow}>
            <Text style={[styles.countText, { color: colors.textSecondary }]}>
              {total} result{total === 1 ? '' : 's'} in {sections.length} section{sections.length === 1 ? '' : 's'}
            </Text>
          </View>
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            renderItem={renderHit}
            renderSectionHeader={({ section }) => (
              <Text style={[styles.sectionHeader, { color: colors.primary }]}>
                {section.title} ({section.data.length})
              </Text>
            )}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            stickySectionHeadersEnabled={false}
          />
        </>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  countRow: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 2 },
  countText: { fontSize: 13 },
  listContent: { paddingBottom: 32 },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  hit: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  hitIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  hitBody: { flex: 1, marginRight: 8 },
  hitTitle: { fontSize: 15, fontWeight: '600' },
  hitSubtitle: { fontSize: 12, marginTop: 2 },
  badge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginRight: 6 },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
});

export default AdminSearch;