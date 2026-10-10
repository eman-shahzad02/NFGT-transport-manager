import React, { useEffect, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import {
  TransporterStackParamList, TransporterTabParamList,
} from '../types/navigation';
import { TransporterType } from '../types/user';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import Icon, { IconName } from '../components/Icon';
import { createTabBarStyles } from './createTabBarStyles';
import { getTransporterType, setTransporterType } from '../services/transporterTypeService';
import TransporterHome from '../screens/transporter/TransporterHome';
import TransporterLoads from '../screens/transporter/TransporterLoads';
import TransporterOrders from '../screens/transporter/TransporterOrders';
import TransporterFleet from '../screens/transporter/TransporterFleet';
import TransporterMore from '../screens/transporter/TransporterMore';
import TransporterMyBids from '../screens/transporter/TransporterMyBids';
import TransporterBookmarks from '../screens/transporter/TransporterBookmarks';
import TransporterReverseLoads from '../screens/transporter/TransporterReverseLoads';
import TransporterDrivers from '../screens/transporter/TransporterDrivers';
import TransporterTracking from '../screens/transporter/TransporterTracking';
import TransporterEarnings from '../screens/transporter/TransporterEarnings';
import TransporterNotifications from '../screens/transporter/TransporterNotifications';
import TransporterCompliance from '../screens/transporter/TransporterCompliance';
import TransporterOnboarding from '../screens/transporter/TransporterOnboarding';
import TransporterLoadDetails from '../screens/transporter/TransporterLoadDetails';
import TransporterBidDetails from '../screens/transporter/TransporterBidDetails';
import TransporterOrderDetails from '../screens/transporter/TransporterOrderDetails';
import TransporterTrips from '../screens/transporter/TransporterTrips';
import TransporterDriverDetails from '../screens/transporter/TransporterDriverDetails';
import TransporterTruckDetails from '../screens/transporter/TransporterTruckDetails';
import TransporterMyTruck from '../screens/transporter/TransporterMyTruck';
import TransporterPayments from '../screens/transporter/TransporterPayments';
import TransporterSupport from '../screens/transporter/TransporterSupport';
import TransporterProfile from '../screens/transporter/TransporterProfile';
import TransporterRatings from '../screens/transporter/TransporterRatings';
import TransporterSettings from '../screens/transporter/TransporterSettings';
import LanguageScreen from '../screens/settings/LanguageScreen';

const Tab = createBottomTabNavigator<TransporterTabParamList>();
const Stack = createNativeStackNavigator<TransporterStackParamList>();

const stackScreenOptions = (
  colors: { surface: string; text: string; border: string },
  _title: string
) => ({
  headerShown: true,
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '700' as const },
  headerShadowVisible: false,
});

interface TabsProps { type: TransporterType; }

const TransporterTabs: React.FC<TabsProps> = ({ type }) => {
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
      <Tab.Screen name="THome" component={TransporterHome} options={{ title: t('nav.home'), tabBarIcon: icon('home-outline', 'home') }} />
      <Tab.Screen name="TLoads" component={TransporterLoads} options={{ title: t('nav.loads'), tabBarIcon: icon('loads-outline', 'loads') }} />
      <Tab.Screen name="TOrders" component={TransporterOrders} options={{ title: t('nav.orders'), tabBarIcon: icon('orders-outline', 'orders') }} />
      {type === 'fleet' ? (
        <Tab.Screen name="TFleet" component={TransporterFleet} options={{ title: t('nav.fleet'), tabBarIcon: icon('fleet-outline', 'fleet') }} />
      ) : (
        <Tab.Screen name="TMyTruck" component={TransporterMyTruck} options={{ title: t('nav.fleet'), tabBarIcon: icon('vehicle-outline', 'vehicle') }} />
      )}
      <Tab.Screen name="TMore" component={TransporterMore} options={{ title: t('nav.more'), tabBarIcon: icon('more-outline', 'more') }} />
    </Tab.Navigator>
  );
};

const TransporterNavigator: React.FC = () => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();
  const [type, setType] = useState<TransporterType | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let mounted = true;
    if (!user) { setChecking(false); return; }
    getTransporterType(user).then(saved => {
      if (!mounted) return;
      setType(saved ?? null);
      setChecking(false);
    });
    return () => { mounted = false; };
  }, [user]);

  const handleOnSelect = async (selected: TransporterType) => {
    if (user) await setTransporterType(user, selected);
    setType(selected);
  };

  if (checking) {
    const Splash = require('../screens/auth/SplashScreen').default;
    return <Splash />;
  }

  return (
    <Stack.Navigator
      initialRouteName={type === null ? 'TransporterOnboarding' : 'TransporterTabs'}
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="TransporterOnboarding">
        {() => <TransporterOnboarding onSelect={handleOnSelect} />}
      </Stack.Screen>
      <Stack.Screen name="TransporterTabs">
        {() => (type ? <TransporterTabs type={type} /> : null)}
      </Stack.Screen>

      <Stack.Screen name="TransporterMyBids" component={TransporterMyBids} options={stackScreenOptions(colors, t('nav.myBids'))} />
      <Stack.Screen name="TransporterBookmarks" component={TransporterBookmarks} options={stackScreenOptions(colors, t('nav.bookmarks'))} />
      <Stack.Screen name="TransporterReverseLoads" component={TransporterReverseLoads} options={stackScreenOptions(colors, t('nav.reverseLoads'))} />
      <Stack.Screen name="TransporterEarnings" component={TransporterEarnings} options={stackScreenOptions(colors, t('nav.earnings'))} />
      <Stack.Screen name="TransporterNotifications" component={TransporterNotifications} options={stackScreenOptions(colors, t('nav.notifications'))} />
      <Stack.Screen name="TransporterCompliance" component={TransporterCompliance} options={stackScreenOptions(colors, t('nav.compliance'))} />
      <Stack.Screen name="TransporterPayments" component={TransporterPayments} options={stackScreenOptions(colors, t('nav.payments'))} />
      <Stack.Screen name="TransporterSupport" component={TransporterSupport} options={stackScreenOptions(colors, t('nav.support'))} />
      <Stack.Screen name="TransporterProfile" component={TransporterProfile} options={stackScreenOptions(colors, t('nav.profile'))} />
      <Stack.Screen name="TransporterRatings" component={TransporterRatings} options={stackScreenOptions(colors, t('nav.ratings'))} />
      <Stack.Screen name="TransporterSettings" component={TransporterSettings} options={stackScreenOptions(colors, t('nav.settings'))} />
      {/* LanguageScreen draws its own ScreenHeader, so the native header is
          hidden here to avoid a duplicated title bar. */}
      <Stack.Screen name="Language" component={LanguageScreen} options={{ headerShown: false }} />
      <Stack.Screen name="TransporterTrips" component={TransporterTrips} options={stackScreenOptions(colors, t('nav.trips'))} />
      <Stack.Screen name="TransporterLoadDetails" component={TransporterLoadDetails} options={stackScreenOptions(colors, t('nav.loadDetails'))} />
      <Stack.Screen name="TransporterBidDetails" component={TransporterBidDetails} options={stackScreenOptions(colors, t('nav.bidDetails'))} />
      <Stack.Screen name="TransporterOrderDetails" component={TransporterOrderDetails} options={stackScreenOptions(colors, t('nav.orderDetails'))} />
      <Stack.Screen name="TransporterDriverDetails" component={TransporterDriverDetails} options={stackScreenOptions(colors, t('nav.driverDetails'))} />
      <Stack.Screen name="TransporterTruckDetails" component={TransporterTruckDetails} options={stackScreenOptions(colors, t('nav.truckDetails'))} />
      {/* Direct registration so More / Home can open driver management from any tab */}
      <Stack.Screen name="TransporterDrivers" component={TransporterDrivers} options={stackScreenOptions(colors, t('nav.drivers'))} />
      <Stack.Screen name="TransporterTracking" component={TransporterTracking} options={stackScreenOptions(colors, t('nav.tracking'))} />
    </Stack.Navigator>
  );
};

export default TransporterNavigator;
