import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminFleetParamList } from '../../types/navigation';
import { dataRepository } from '../../services/dataRepository';
import ScreenContainer from '../../components/ui/ScreenContainer';
import LoadingState from '../../components/ui/LoadingState';
import StatCard from '../../components/ui/StatCard';
import Icon, { IconName } from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';

/** Every route inside the admin Fleet stack except the "Fleet" hub itself. */
type AdminFleetChildRoute = Exclude<keyof AdminFleetParamList, 'Fleet'>;

const Fleet: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<AdminFleetParamList>>();
  const [drivers, setDrivers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [transporters, setTransporters] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFleetData();
  }, []);

  const loadFleetData = async () => {
    try {
      const [driversData, vehiclesData, transportersData, tripsData] = await Promise.all([
        dataRepository.getDrivers(),
        dataRepository.getVehicles(),
        dataRepository.getTransporters(),
        dataRepository.getTrips(),
      ]);
      setDrivers(driversData);
      setVehicles(vehiclesData);
      setTransporters(transportersData);
      setTrips(tripsData);
    } catch (error) {
      console.error('Error loading fleet data:', error);
    } finally {
      setLoading(false);
    }
  };

  const activeDrivers = drivers.filter(d => d.status === 'active').length;
  const availableDrivers = drivers.filter(d => d.status === 'available').length;
  const activeVehicles = vehicles.filter(v => v.status === 'active').length;
  const availableVehicles = vehicles.filter(v => v.status === 'available').length;
  const maintenanceVehicles = vehicles.filter(v => v.status === 'maintenance').length;
  const activeTrips = trips.filter(t => t.status === 'in-transit').length;
  const pendingTrips = trips.filter(t => t.status === 'pending').length;

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading fleet data..." />
      </ScreenContainer>
    );
  }

  const actions: {
    icon: IconName;
    title: string;
    subtitle: string;
    screen: AdminFleetChildRoute;
  }[] = [
    { icon: 'driver', title: 'Manage Drivers', subtitle: 'Add, edit, and manage driver fleet', screen: 'Drivers' },
    { icon: 'vehicle', title: 'Manage Vehicles', subtitle: 'Add, edit, and manage vehicle fleet', screen: 'Vehicles' },
    { icon: 'transporter', title: 'Manage Transporters', subtitle: 'Manage transporter companies', screen: 'Transporters' },
    { icon: 'trips', title: 'Manage Trips', subtitle: 'Manage trips and assignments', screen: 'Trips' },
  ];

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>Fleet Management</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Manage drivers, vehicles, and transporters
          </Text>
        </View>

        {/* Fleet Overview */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Fleet Overview</Text>
          <View style={styles.statsRow}>
            <StatCard iconName="driver" label="Drivers" value={drivers.length} color={colors.primary} />
            <StatCard iconName="vehicle" label="Vehicles" value={vehicles.length} color={colors.secondary} />
            <StatCard iconName="transporter" label="Transporters" value={transporters.length} color={colors.accent} />
          </View>
        </View>

        {/* Driver Status */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Driver Status</Text>
          <View style={styles.statsRow}>
            <StatCard iconName="check-circle" label="Active" value={activeDrivers} color={colors.secondary} />
            <StatCard iconName="time" label="Available" value={availableDrivers} color={colors.accent} />
          </View>
        </View>

        {/* Vehicle Status */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Vehicle Status</Text>
          <View style={styles.statsRow}>
            <StatCard iconName="check-circle" label="Active" value={activeVehicles} color={colors.secondary} />
            <StatCard iconName="time" label="Available" value={availableVehicles} color={colors.accent} />
            <StatCard iconName="maintenance" label="Maintenance" value={maintenanceVehicles} color={colors.error} />
          </View>
        </View>
        {/* Trip Activity */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Trip Activity</Text>
          <View style={styles.statsRow}>
            <StatCard iconName="time" label="Pending" value={pendingTrips} color={colors.warning} />
            <StatCard iconName="trips" label="In Transit" value={activeTrips} color={colors.primary} />
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
          {actions.map((a) => (
            <TouchableOpacity
              key={a.screen}
              style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => navigation.navigate(a.screen)}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: `${colors.primary}15` }]}>
                <Icon name={a.icon} size={22} color={colors.primary} />
              </View>
              <View style={styles.actionContent}>
                <Text style={[styles.actionTitle, { color: colors.text }]}>{a.title}</Text>
                <Text style={[styles.actionSubtitle, { color: colors.textSecondary }]}>{a.subtitle}</Text>
              </View>
              <Icon name="forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
    marginHorizontal: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  actionSubtitle: {
    fontSize: 12,
  },
});

export default Fleet;