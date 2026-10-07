import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CustomerStackParamList,
  CustomerTabParamList,
} from '../types/navigation';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { createTabBarStyles } from './createTabBarStyles';
import Icon, { IconName } from '../components/Icon';
import CustomerDashboard from '../screens/customer/CustomerDashboard';
import CustomerLoads from '../screens/customer/CustomerLoads';
import CustomerCreateLoad from '../screens/customer/CustomerCreateLoad';
import CustomerOrders from '../screens/customer/CustomerOrders';
import CustomerTracking from '../screens/customer/CustomerTracking';
import CustomerTrackShipment from '../screens/customer/CustomerTrackShipment';
import CustomerRecoveryRequest from '../screens/customer/CustomerRecoveryRequest';
import CustomerRecoveryTracking from '../screens/customer/CustomerRecoveryTracking';
import CustomerEquipmentCatalog from '../screens/customer/CustomerEquipmentCatalog';
import CustomerEquipmentDetails from '../screens/customer/CustomerEquipmentDetails';
import CustomerRentalTracking from '../screens/customer/CustomerRentalTracking';
import CustomerMyRentals from '../screens/customer/CustomerMyRentals';
import CustomerRFQRequest from '../screens/customer/CustomerRFQRequest';
import CustomerRFQList from '../screens/customer/CustomerRFQList';
import CustomerRFQDetails from '../screens/customer/CustomerRFQDetails';
import CustomerLoadDetails from '../screens/customer/CustomerLoadDetails';
import CustomerAccount from '../screens/customer/CustomerAccount';
import CustomerNotifications from '../screens/customer/CustomerNotifications';
import CustomerSupport from '../screens/customer/CustomerSupport';
import LanguageScreen from '../screens/settings/LanguageScreen';

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const Stack = createNativeStackNavigator<CustomerStackParamList>();

const CustomerTabs: React.FC = () => {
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
        name="CustomerHome"
        component={CustomerDashboard}
        options={{ title: t('nav.home'), tabBarIcon: icon('home-outline', 'home') }}
      />
      <Tab.Screen
        name="CustomerLoads"
        component={CustomerLoads}
        options={{ title: t('nav.loads'), tabBarIcon: icon('loads-outline', 'loads') }}
      />
      <Tab.Screen
        name="CustomerOrders"
        component={CustomerOrders}
        options={{ title: t('nav.orders'), tabBarIcon: icon('orders-outline', 'orders') }}
      />
      <Tab.Screen
        name="CustomerTracking"
        component={CustomerTracking}
        options={{ title: t('nav.tracking'), tabBarIcon: icon('location', 'tracking') }}
      />
      <Tab.Screen
        name="CustomerAccount"
        component={CustomerAccount}
        options={{ title: t('nav.more'), tabBarIcon: icon('more-outline', 'more') }}
      />
    </Tab.Navigator>
  );
};

const CustomerNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CustomerTabs" component={CustomerTabs} />
      <Stack.Screen name="Language" component={LanguageScreen} />
      <Stack.Screen
        name="CustomerCreateLoad"
        component={CustomerCreateLoad}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="CustomerTrackShipment" component={CustomerTrackShipment} />
      <Stack.Screen
        name="CustomerRecoveryRequest"
        component={CustomerRecoveryRequest}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="CustomerRecoveryTracking" component={CustomerRecoveryTracking} />
      <Stack.Screen name="CustomerEquipmentCatalog" component={CustomerEquipmentCatalog} />
      <Stack.Screen name="CustomerEquipmentDetails" component={CustomerEquipmentDetails} />
      <Stack.Screen name="CustomerRentalTracking" component={CustomerRentalTracking} />
      <Stack.Screen name="CustomerMyRentals" component={CustomerMyRentals} />
      <Stack.Screen
        name="CustomerRFQRequest"
        component={CustomerRFQRequest}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="CustomerRFQList" component={CustomerRFQList} />
      <Stack.Screen name="CustomerRFQDetails" component={CustomerRFQDetails} />
      <Stack.Screen
        name="CustomerLoadDetails"
        component={CustomerLoadDetails}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="CustomerNotifications" component={CustomerNotifications} />
      <Stack.Screen name="CustomerSupport" component={CustomerSupport} />
    </Stack.Navigator>
  );
};

export default CustomerNavigator;