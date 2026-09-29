import React, { useCallback, useState } from 'react';
import { formatCurrency } from '../../utils/currency';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Dimensions, Platform, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, TypeScale } from '../../theme/theme';
import { dataRepository } from '../../services/dataRepository';
import { aiSuggestionService } from '../../services/aiSuggestions';
import StatCard from '../../components/ui/StatCard';
import ScreenContainer from '../../components/ui/ScreenContainer';
import LoadingState from '../../components/ui/LoadingState';
import Icon from '../../components/Icon';
import Logo from '../../components/brand/Logo';
import AppHeader from '../../components/ui/AppHeader';
import AppDrawer, { AppDrawerItem } from '../../components/ui/AppDrawer';
import { APP_VERSION } from '../../constants/app';
import { COMPANY_SHORT_NAME } from '../../constants/branding';
import AdminQuickActionModal, { QuickAddEntity } from './AdminQuickActionModal';
import ConfirmModal from '../../components/ui/ConfirmModal';
import {
  AdminFleetParamList,
  AdminMoreParamList,
  AdminOperationsParamList,
  AdminStackParamList,
} from '../../types/navigation';
import {
  Vehicle,
  Driver,
  Order,
  Payment,
  Expense,
  Customer,
  Transporter,
  Load,
  Trip,
  Complaint,
  Document,
  CompanySettings,
  Notification,
} from '../../types/data';

type DashNavigation = NativeStackNavigationProp<AdminStackParamList>;

const AdminDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { colors, toggleTheme, isDark, darkModeEnabled } = useTheme();
  const navigation = useNavigation<DashNavigation>();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [loads, setLoads] = useState<Load[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Quick-action modal state
  const [actionModalVisible, setActionModalVisible] = useState(false);
  const [actionModalEntity, setActionModalEntity] = useState<QuickAddEntity | null>(null);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const [
        vehiclesData, driversData, tripsData, ordersData, paymentsData,
        expensesData, customersData, transportersData, loadsData,
        complaintsData, documentsData, companySettings, notificationsData,
      ] = await Promise.all([
        dataRepository.getVehicles(),
        dataRepository.getDrivers(),
        dataRepository.getTrips(),
        dataRepository.getOrders(),
        dataRepository.getPayments(),
        dataRepository.getExpenses(),
        dataRepository.getCustomers(),
        dataRepository.getTransporters(),
        dataRepository.getLoads(),
        dataRepository.getComplaints(),
        dataRepository.getDocuments(),
        dataRepository.getCompanySettings(),
        dataRepository.getNotifications(),
      ]);

      setVehicles(vehiclesData);
      setDrivers(driversData);
      setTrips(tripsData);
      setOrders(ordersData);
      setPayments(paymentsData);
      setExpenses(expensesData);
      setCustomers(customersData);
      setTransporters(transportersData);
      setLoads(loadsData);
      setComplaints(complaintsData);
      setDocuments(documentsData);
      setSettings(companySettings);
      setNotifications(notificationsData.filter((n) => n.userId === 'admin' || n.userRole === 'admin'));

      // Load AI suggestions
      const aiSuggestions = await aiSuggestionService.generateSuggestions('admin', user?.id);
      setSuggestions(aiSuggestions);

      // Initialize sample data if empty
      await dataRepository.initializeSampleData();
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  // --- computed statistics ------------------------------------------------
  const totalTrucks = vehicles.length;
  const trucksMoving = trips.filter((t) => t.status === 'in-transit').length;
  const activeTransporters = transporters.filter((t) => t.status === 'active').length;
  const activeDrivers = drivers.filter((d) => d.status === 'active').length;
  const maintenanceVehicles = vehicles.filter((v) => v.status === 'maintenance').length;

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysLoads = loads.filter((l) => (l.pickupDate ?? l.date ?? '').slice(0, 10) === todayStr).length;
  const pendingLoads = loads.filter((l) => l.status === 'Available').length;

  const activeOrders = orders.filter(
    (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'in-transit'
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'completed').length;
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled').length;
  const activeTrips = trips.filter((t) => t.status === 'in-transit').length;
  const pendingTrips = trips.filter((t) => t.status === 'pending').length;

  const paidPayments = payments
    .filter((p) => p.status === 'paid' && (p.payeeType ?? 'customer') === 'customer')
    .reduce((total, p) => total + Number(p.amount || 0), 0);
  const pendingPaymentAmount = payments
    .filter((p) => p.status === 'pending' && (p.payeeType ?? 'customer') === 'customer')
    .reduce((total, p) => total + Number(p.amount || 0), 0);
  const totalExpenses = expenses.reduce((total, e) => total + Number(e.amount || 0), 0);
  const totalRevenue = paidPayments;
  const netProfit = totalRevenue - totalExpenses;

  const openComplaints = complaints.filter((c) => c.status === 'open' || c.status === 'in-progress').length;
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;

  // Document expiry alerts
  const alertDays = settings?.documentExpiryAlertDays ?? 30;
  const soon = new Date(Date.now() + alertDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const today = todayStr;
  const expiringDocs = documents.filter(
    (d) => d.expiryDate && d.expiryDate > today && d.expiryDate <= soon
  ).length;
  const expiredDocs = documents.filter((d) => d.expiryDate && d.expiryDate < today).length;
  const pendingDocs = documents.filter((d) => (d.verificationStatus ?? 'pending') === 'pending').length;

  // --- navigation helpers (cross-module deep links) ------------------------
  const goMore = <T extends keyof AdminMoreParamList>(
    screen: T,
    params?: AdminMoreParamList[T]
  ) =>
    navigation.navigate('More', {
      screen,
      params,
    } as NavigatorScreenParams<AdminMoreParamList>);
  const goOperations = <T extends keyof AdminOperationsParamList>(
    screen: T,
    params?: AdminOperationsParamList[T]
  ) =>
    navigation.navigate('Operations', {
      screen,
      params,
    } as NavigatorScreenParams<AdminOperationsParamList>);
  const goFleet = <T extends keyof AdminFleetParamList>(
    screen: T,
    params?: AdminFleetParamList[T]
  ) =>
    navigation.navigate('Operations', {
      screen: 'Fleet',
      params: { screen, params },
    } as NavigatorScreenParams<AdminOperationsParamList>);

  const openFinance = (tab: 'overview' | 'customer' | 'receipts') =>
    navigation.navigate('Finance', { tab });
  const openSupport = () => goMore('Support', { tab: 'complaints' });
  const openDocuments = (filter: string) => goMore('Documents', { filter });

  const handleSuggestionAction = (suggestion: any) => {
    switch (suggestion.action) {
      case 'view_loads':
        goOperations('Loads', { status: 'All' });
        break;
      case 'view_fleet':
        goFleet('Vehicles');
        break;
      case 'view_invoices':
        goMore('Invoices');
        break;
      case 'view_orders':
        goOperations('Orders', { status: 'All' });
        break;
      default:
        Alert.alert('Action', suggestion.title);
    }
  };

  // Quick action handlers
  const openQuickAdd = (entity: QuickAddEntity) => {
    setActionModalEntity(entity);
    setActionModalVisible(true);
  };

  const handleAddCustomer = () => openQuickAdd('customer');
  const handleAddDriver = () => openQuickAdd('driver');
  const handleAddTransporter = () => openQuickAdd('transporter');
  const handleAddVehicle = () => openQuickAdd('vehicle');
  const handleCreateLoad = () => openQuickAdd('load');
  const handleCreateOrder = () => openQuickAdd('order');
  const handleViewTracking = () => goOperations('Loads', { status: 'All' });

  // --- hamburger drawer ----------------------------------------------------
  // Profile / settings / support / logout, plus the two most-used admin
  // screens. Every row reuses the existing navigation helpers above, so the
  // drawer adds no new routing logic.
  const drawerItems: AppDrawerItem[] = [
    { key: 'profile', label: 'My Profile', icon: 'profile-outline', onPress: () => goMore('Profile') },
    { key: 'settings', label: 'Settings', icon: 'settings-outline', onPress: () => goMore('Settings') },
    { key: 'notifications', label: 'Notifications', icon: 'notifications-outline', onPress: () => goMore('AdminNotifications') },
    { key: 'support', label: 'Support', icon: 'support', onPress: openSupport },
    { key: 'logout', label: 'Logout', icon: 'logout', danger: true, onPress: () => setLogoutVisible(true) },
  ];

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message="Loading dashboard..." />
      </ScreenContainer>
    );
  }

  const StatRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <View style={styles.statsRow}>{children}</View>
  );

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader
        title="Admin / Owner"
        subtitle={user?.name}
        showLogo
        showNotification
        onNotificationPress={() => goMore('AdminNotifications')}
        notificationCount={unreadNotifications}
        showSearch
        onSearchPress={() => goMore('AdminSearch')}
        showMenu
        onMenuPress={() => setDrawerVisible(true)}
      />
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={[styles.header, { backgroundColor: colors.surface }]}>
          <View style={styles.logoRow}>
            <Logo size="sm" />
          </View>
          <Text style={[styles.greeting, { color: colors.textSecondary }]}>
            Welcome back,
          </Text>
          <Text style={[styles.userName, { color: colors.text }]}>
            {user?.name}
          </Text>
          <Text style={[styles.userRole, { color: colors.primary }]}>
            Admin / Owner
          </Text>
        </View>

        {/* Business Overview */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Business Overview</Text>
          <StatRow>
            <StatCard iconName="customers" label="Total Customers" value={customers.length} color={colors.primary} onPress={() => goMore('Customers')} />
            <StatCard iconName="transporter" label="Active Transporters" value={activeTransporters} color={colors.warning} onPress={() => goFleet('Transporters')} />
          </StatRow>
          <View style={{ height: 8 }} />
          <StatRow>
            <StatCard iconName="driver" label="Active Drivers" value={activeDrivers} color={colors.info} onPress={() => goFleet('Drivers')} />
            <StatCard iconName="vehicle" label="Total Trucks" value={totalTrucks} color={colors.secondary} onPress={() => goFleet('Vehicles')} />
          </StatRow>
        </View>
{/* Operations Overview */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginHorizontal: 0 }]}>Operations</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Operations', { screen: 'Operations' })}>
              <Text style={[styles.sectionLink, { color: colors.primary }]}>Open Operations →</Text>
            </TouchableOpacity>
          </View>
          <StatRow>
            <StatCard iconName="calendar" label="Today's Loads" value={todaysLoads} color={colors.primary} onPress={() => goOperations('Loads', { date: 'today' })} />
            <StatCard iconName="loads" label="Pending Loads" value={pendingLoads} color={colors.warning} onPress={() => goOperations('Loads', { status: 'Available' })} />
            <StatCard iconName="orders" label="Active Orders" value={activeOrders} color={colors.info} onPress={() => goOperations('Orders', { status: 'All' })} />
          </StatRow>
          <View style={{ height: 8 }} />
          <StatRow>
            <StatCard iconName="check-circle" label="Completed" value={completedOrders} color={colors.success} onPress={() => goOperations('Orders', { status: 'completed' })} />
            <StatCard iconName="close-circle" label="Cancelled" value={cancelledOrders} color={colors.error} onPress={() => goOperations('Orders', { status: 'cancelled' })} />
            <StatCard iconName="trips" label="Active Trips" value={activeTrips} color={colors.accent} onPress={() => goFleet('Trips', { status: 'in-transit' })} />
          </StatRow>
          <View style={{ height: 8 }} />
          <StatRow>
            <StatCard iconName="vehicle" label="Trucks Moving" value={trucksMoving} color={colors.primary} onPress={() => goFleet('Trips', { status: 'in-transit' })} />
            <StatCard iconName="time" label="Awaiting Trip" value={pendingTrips} color={colors.warning} onPress={() => goFleet('Trips', { status: 'pending' })} />
          </StatRow>
        </View>

        {/* Financial Overview */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginHorizontal: 0 }]}>Finance</Text>
            <TouchableOpacity onPress={() => openFinance('overview')}>
              <Text style={[styles.sectionLink, { color: colors.primary }]}>Open Finance →</Text>
            </TouchableOpacity>
          </View>
          <StatRow>
            <StatCard iconName="earnings" label="Revenue" value={`${formatCurrency(totalRevenue)}`} color={colors.success} onPress={() => openFinance('receipts')} />
            <StatCard iconName="expenses" label="Expenses" value={`${formatCurrency(totalExpenses)}`} color={colors.error} onPress={() => goMore('Expenses')} />
          </StatRow>
          <View style={{ height: 8 }} />
          <StatRow>
            <StatCard iconName="trending-up" label="Profit" value={`${formatCurrency(netProfit)}`} color={netProfit >= 0 ? colors.secondary : colors.error} onPress={() => navigation.navigate('Reports', { report: 'profit' })} />
            <StatCard iconName="time" label="Pending Payments" value={`${formatCurrency(pendingPaymentAmount)}`} color={colors.warning} onPress={() => openFinance('customer')} />
          </StatRow>
        </View>

{/* Alerts & Attention */}
        {(maintenanceVehicles > 0 || pendingTrips > 0 || expiringDocs > 0 || expiredDocs > 0 || pendingDocs > 0 || openComplaints > 0) && (
          <View style={[styles.alertsSection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginHorizontal: 0 }]}>Alerts & Attention</Text>
            {maintenanceVehicles > 0 && (
              <TouchableOpacity style={styles.alertItem} onPress={() => goFleet('Vehicles')}>
                <Icon name="maintenance" size={20} color={colors.warning} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: colors.text, flex: 1 }]}>
                  {maintenanceVehicles} vehicle{maintenanceVehicles > 1 ? 's' : ''} in maintenance
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {pendingPaymentAmount > 0 && (
              <TouchableOpacity style={styles.alertItem} onPress={() => openFinance('customer')}>
                <Icon name="earnings" size={20} color={colors.warning} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: colors.text, flex: 1 }]}>
                  {formatCurrency(pendingPaymentAmount)} payments pending
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {pendingTrips > 0 && (
              <TouchableOpacity style={styles.alertItem} onPress={() => goFleet('Trips', { status: 'pending' })}>
                <Icon name="time" size={20} color={colors.warning} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: colors.text, flex: 1 }]}>
                  {pendingTrips} trip{pendingTrips > 1 ? 's' : ''} waiting for assignment
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {expiredDocs > 0 && (
              <TouchableOpacity style={styles.alertItem} onPress={() => openDocuments('expired')}>
                <Icon name="warning" size={20} color={colors.error} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: colors.text, flex: 1 }]}>
                  {expiredDocs} document{expiredDocs > 1 ? 's' : ''} expired
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {expiringDocs > 0 && (
              <TouchableOpacity style={styles.alertItem} onPress={() => openDocuments('expiring')}>
                <Icon name="calendar" size={20} color={colors.warning} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: colors.text, flex: 1 }]}>
                  {expiringDocs} document{expiringDocs > 1 ? 's' : ''} expiring within {alertDays} days
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {pendingDocs > 0 && (
              <TouchableOpacity style={styles.alertItem} onPress={() => openDocuments('pending')}>
                <Icon name="documents" size={20} color={colors.info} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: colors.text, flex: 1 }]}>
                  {pendingDocs} document{pendingDocs > 1 ? 's' : ''} awaiting verification
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {openComplaints > 0 && (
              <TouchableOpacity style={styles.alertItem} onPress={openSupport}>
                <Icon name="support" size={20} color={colors.error} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: colors.text, flex: 1 }]}>
                  {openComplaints} open complaint{openComplaints > 1 ? 's' : ''} / dispute{openComplaints > 1 ? 's' : ''}
                </Text>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        )}
{/* Quick Actions */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
          <View style={styles.quickActionsGrid}>
            <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={handleAddCustomer}
              accessibilityRole="button"
              accessibilityLabel="Add customer"
            >
              <Icon name="user-plus" size={24} color={colors.primary} />
              <Text style={[styles.quickActionText, { color: colors.text }]}>Add Customer</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.quickActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={handleAddDriver}>
              <Icon name="driver-plus" size={24} color={colors.primary} />
              <Text style={[styles.quickActionText, { color: colors.text }]}>Add Driver</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.quickActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={handleAddTransporter}>
              <Icon name="transporter-plus" size={24} color={colors.primary} />
              <Text style={[styles.quickActionText, { color: colors.text }]}>Add Transporter</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.quickActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={handleAddVehicle}>
              <Icon name="vehicle-plus" size={24} color={colors.primary} />
              <Text style={[styles.quickActionText, { color: colors.text }]}>Add Vehicle</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={handleCreateLoad}
              accessibilityRole="button"
              accessibilityLabel="Create load"
            >
              <Icon name="load-plus" size={24} color={colors.primary} />
              <Text style={[styles.quickActionText, { color: colors.text }]}>Create Load</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={handleCreateOrder}
              accessibilityRole="button"
              accessibilityLabel="Create order"
            >
              <Icon name="order-plus" size={24} color={colors.primary} />
              <Text style={[styles.quickActionText, { color: colors.text }]}>Create Order</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={handleViewTracking}
              accessibilityRole="button"
              accessibilityLabel="View loads"
            >
              <Icon name="map" size={24} color={colors.primary} />
              <Text style={[styles.quickActionText, { color: colors.text }]}>View Loads</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* AI Suggestions */}
        {suggestions.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 16, marginHorizontal: 16 }]}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginHorizontal: 0 }]}>AI Suggestions</Text>
            {suggestions.map((suggestion, index) => (
              <TouchableOpacity
                key={suggestion.id || index}
                style={[styles.suggestionItem, { backgroundColor: colors.background, borderColor: colors.border }]}
                onPress={() => handleSuggestionAction(suggestion)}
              >
                <View style={[styles.suggestionIcon, { backgroundColor: `${colors.primary}20` }]}>
                  <Icon
                    name={suggestion.type === 'load' ? 'loads' : suggestion.type === 'vehicle' ? 'vehicle' : suggestion.type === 'invoice' ? 'receipt' : 'info'}
                    size={20}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.suggestionContent}>
                  <Text style={[styles.suggestionTitle, { color: colors.text }]}>{suggestion.title}</Text>
                  <Text style={[styles.suggestionDescription, { color: colors.textSecondary }]}>{suggestion.description}</Text>
                </View>
                <Icon name="chevron-right" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Settings */}
        <View style={styles.section}>
          {/* Dark mode is disabled in this build - the toggle is kept behind
              `darkModeEnabled` so it can be switched back on with one flag. */}
          {darkModeEnabled && (
            <TouchableOpacity style={[styles.themeButton, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={toggleTheme}>
              <Text style={[styles.themeButtonText, { color: colors.text }]}>
                Toggle Theme ({isDark ? 'Dark' : 'Light'})
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.logoutButton, { backgroundColor: colors.error }]}
            onPress={() => setLogoutVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Log out"
          >
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      <AppDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        items={drawerItems}
        userName={user?.name}
        userRoleLabel="Admin / Owner"
        footerText={`${COMPANY_SHORT_NAME} Admin Panel · v${APP_VERSION}`}
      />

      <ConfirmModal
        visible={logoutVisible}
        title="Log out?"
        message="You will need to sign in again to manage operations."
        confirmText="Logout"
        onConfirm={logout}
        onCancel={() => setLogoutVisible(false)}
      />

      <AdminQuickActionModal
        visible={actionModalVisible}
        entity={actionModalEntity}
        onClose={() => setActionModalVisible(false)}
        onSaved={() => {
          setActionModalVisible(false);
          setActionModalEntity(null);
          loadDashboardData();
        }}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 20, marginBottom: 16 },
  logoRow: { alignItems: 'flex-start', marginBottom: 16 },
  greeting: { fontSize: 14, marginBottom: 4, fontWeight: '500' },
  userName: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  userRole: { fontSize: 12, fontWeight: '600' },
  section: { marginBottom: 24 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 8 },
  sectionLink: { fontSize: 13, fontWeight: '600' },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 12, marginHorizontal: 16 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  alertsSection: { margin: 16, padding: 16, borderRadius: 12, borderWidth: 1 },
  alertItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  alertIcon: { fontSize: 20, marginRight: 12 },
  alertText: { fontSize: 14 },
  themeButton: { marginHorizontal: 16, padding: 16, borderRadius: 8, alignItems: 'center', borderWidth: 1, marginBottom: 12 },
  themeButtonText: { fontSize: 14, fontWeight: '500' },
  logoutButton: { marginHorizontal: 16, padding: 16, borderRadius: 8, alignItems: 'center', marginBottom: 24 },
  logoutButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  quickActionsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8 },
  quickActionButton: {
    // Clamp to the centred web column (480px) instead of the browser width.
    // The web AppShell column includes 2x1px side borders, so its inner grid
    // is 478px — subtract those 2px on web so exactly two tiles fit per row.
    // Native phones are unchanged: ((w - 48) / 2) exactly as before.
    width:
      (Math.min(Dimensions.get('window').width, Layout.contentMaxWidth) -
        (Platform.OS === 'web' ? 2 : 0) -
        48) /
      2,
    margin: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
  },
  quickActionText: { fontSize: 13, fontWeight: '600', marginTop: 8, textAlign: 'center' },
  suggestionItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8, borderWidth: 1, marginBottom: 8 },
  suggestionIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  suggestionContent: { flex: 1 },
  suggestionTitle: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  suggestionDescription: { fontSize: 12, lineHeight: 16 },
});

export default AdminDashboard;