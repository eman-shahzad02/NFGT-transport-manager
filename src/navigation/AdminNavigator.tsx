import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AdminStackParamList,
  AdminOperationsParamList,
  AdminFleetParamList,
  AdminMoreParamList,
} from '../types/navigation';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { createTabBarStyles } from './createTabBarStyles';
import Icon, { IconName } from '../components/Icon';
import AdminDashboard from '../screens/admin/AdminDashboard';
import Loads from '../screens/admin/Loads';
import Orders from '../screens/admin/Orders';
import AdminRecovery from '../screens/admin/AdminRecovery';
import AdminEquipment from '../screens/admin/AdminEquipment';
import AdminEquipmentRentals from '../screens/admin/AdminEquipmentRentals';
import AdminRFQ from '../screens/admin/AdminRFQ';
import AdminRFQDetails from '../screens/admin/AdminRFQDetails';
import AdminRatings from '../screens/admin/AdminRatings';
import Operations from '../screens/admin/Operations';
import OrderDetails from '../screens/admin/OrderDetails';
import Fleet from '../screens/admin/Fleet';
import Drivers from '../screens/admin/Drivers';
import Vehicles from '../screens/admin/Vehicles';
import Transporters from '../screens/admin/Transporters';
import Trips from '../screens/admin/Trips';
import More from '../screens/admin/More';
import Customers from '../screens/admin/Customers';
import Invoices from '../screens/admin/Invoices';
import Expenses from '../screens/admin/Expenses';
import Finance from '../screens/admin/Finance';
import Reports from '../screens/admin/Reports';
import Documents from '../screens/admin/Documents';
import AdminDocumentExpiry from '../screens/admin/AdminDocumentExpiry';
import Support from '../screens/admin/Support';
import AIAssistant from '../screens/admin/AIAssistant';
import Settings from '../screens/admin/Settings';
import Profile from '../screens/admin/Profile';
import AdminNotifications from '../screens/admin/AdminNotifications';
import AdminSearch from '../screens/admin/AdminSearch';
import LanguageScreen from '../screens/settings/LanguageScreen';

const Tab = createBottomTabNavigator<AdminStackParamList>();
const OperationsStackNav = createNativeStackNavigator<AdminOperationsParamList>();
const FleetStackNav = createNativeStackNavigator<AdminFleetParamList>();
const MoreStackNav = createNativeStackNavigator<AdminMoreParamList>();

const FleetStack: React.FC = () => {
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <FleetStackNav.Navigator
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      <FleetStackNav.Screen
        name="Fleet"
        component={Fleet}
        options={{ title: t('nav.fleetManagement') }}
      />
      <FleetStackNav.Screen
        name="Drivers"
        component={Drivers}
        options={{ title: t('nav.drivers') }}
      />
      <FleetStackNav.Screen
        name="Vehicles"
        component={Vehicles}
        options={{ title: t('nav.vehicles') }}
      />
      <FleetStackNav.Screen
        name="Transporters"
        component={Transporters}
        options={{ title: t('nav.transporters') }}
      />
      <FleetStackNav.Screen
        name="Trips"
        component={Trips}
        options={{ title: t('nav.trips') }}
      />
    </FleetStackNav.Navigator>
  );
};

/**
 * Operations tab stack: the logistics control tower plus the daily work
 * modules (Loads, Orders, Fleet) that were previously top-level tabs.
 */
const OperationsStack: React.FC = () => {
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <OperationsStackNav.Navigator screenOptions={{ headerShown: false }}>
      <OperationsStackNav.Screen
        name="Operations"
        component={Operations}
        options={{
          title: t('nav.operations'),
          headerShown: true,
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
        }}
      />
      <OperationsStackNav.Screen name="Loads" component={Loads} />
      <OperationsStackNav.Screen name="Orders" component={Orders} />
      <OperationsStackNav.Screen name="AdminRecovery" component={AdminRecovery} />
      <OperationsStackNav.Screen name="AdminEquipment" component={AdminEquipment} />
      <OperationsStackNav.Screen name="AdminEquipmentRentals" component={AdminEquipmentRentals} />
      <OperationsStackNav.Screen name="AdminRFQ" component={AdminRFQ} />
      <OperationsStackNav.Screen name="AdminRFQDetails" component={AdminRFQDetails} />
      <OperationsStackNav.Screen name="AdminRatings" component={AdminRatings} />
      <OperationsStackNav.Screen name="Fleet" component={FleetStack} />
    </OperationsStackNav.Navigator>
  );
};

const MoreStack: React.FC = () => {
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <MoreStackNav.Navigator
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <MoreStackNav.Screen name="More" component={More} options={{ title: t('nav.moreOptions') }} />
      <MoreStackNav.Screen
        name="Language"
        component={LanguageScreen}
        options={{ title: t('nav.language'), headerShown: false }}
      />
      <MoreStackNav.Screen name="OrderDetails" component={OrderDetails} options={{ title: t('nav.orderDetails') }} />
      <MoreStackNav.Screen name="Customers" component={Customers} options={{ title: t('nav.customers') }} />
      <MoreStackNav.Screen name="Invoices" component={Invoices} options={{ title: t('nav.invoices') }} />
      <MoreStackNav.Screen name="Expenses" component={Expenses} options={{ title: t('nav.expenses') }} />
      <MoreStackNav.Screen name="Documents" component={Documents} options={{ title: t('nav.documents') }} />
      <MoreStackNav.Screen
        name="AdminDocumentExpiry"
        component={AdminDocumentExpiry}
        options={{ title: t('nav.documentExpiry') }}
      />
      <MoreStackNav.Screen name="Support" component={Support} options={{ title: t('nav.support') }} />
      <MoreStackNav.Screen name="AdminNotifications" component={AdminNotifications} options={{ title: t('nav.notifications') }} />
      <MoreStackNav.Screen name="AdminSearch" component={AdminSearch} options={{ title: t('nav.search') }} />
      <MoreStackNav.Screen name="AIAssistant" component={AIAssistant} options={{ title: t('nav.aiAssistant') }} />
      <MoreStackNav.Screen name="Settings" component={Settings} options={{ title: t('nav.settings') }} />
      <MoreStackNav.Screen name="Profile" component={Profile} options={{ title: t('nav.profile') }} />
    </MoreStackNav.Navigator>
  );
};

const AdminNavigator: React.FC = () => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

  const icon = (name: IconName, focusedName: IconName) =>
    ({ focused, color }: { focused: boolean; color: string }) => (
      <Icon name={focused ? focusedName : name} size={23} color={color} />
    );

  return (
    <Tab.Navigator
      screenOptions={createTabBarStyles(
        {
          primary: colors.primary,
          accent: colors.accent,
          background: colors.background,
          surface: colors.surface,
          chrome: colors.chrome,
          border: colors.border,
          text: colors.text,
          textSecondary: colors.textSecondary,
        },
        insets
      )}
    >
      <Tab.Screen
        name="AdminDashboard"
        component={AdminDashboard}
        options={{
          title: t('nav.home'),
          tabBarIcon: icon('home-outline', 'home'),
        }}
      />
      <Tab.Screen
        name="Operations"
        component={OperationsStack}
        options={{
          title: t('nav.operations'),
          tabBarIcon: icon('route', 'route'),
        }}
      />
      <Tab.Screen
        name="Finance"
        component={Finance}
        options={{
          title: t('nav.finance'),
          tabBarIcon: icon('wallet', 'wallet'),
        }}
      />
      <Tab.Screen
        name="Reports"
        component={Reports}
        options={{
          title: t('nav.reports'),
          tabBarIcon: icon('reports', 'reports'),
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreStack}
        options={{
          title: t('nav.more'),
          tabBarIcon: icon('more-outline', 'more'),
        }}
      />
    </Tab.Navigator>
  );
};

export default AdminNavigator;