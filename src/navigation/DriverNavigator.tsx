import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DriverStackParamList,
  DriverTabParamList,
} from '../types/navigation';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { createTabBarStyles } from './createTabBarStyles';
import Icon, { IconName } from '../components/Icon';
import DriverHome from '../screens/driver/DriverHome';
import DriverActiveTrip from '../screens/driver/DriverActiveTrip';
import DriverJobs from '../screens/driver/DriverJobs';
import DriverRecoveryJobs from '../screens/driver/DriverRecoveryJobs';
import DriverEquipmentJobs from '../screens/driver/DriverEquipmentJobs';
import DriverEarnings from '../screens/driver/DriverEarnings';
import DriverAccount from '../screens/driver/DriverAccount';
import DriverTripHistory from '../screens/driver/DriverTripHistory';
import DriverExpenses from '../screens/driver/DriverExpenses';
import DriverDocuments from '../screens/driver/DriverDocuments';
import DriverEditProfile from '../screens/driver/DriverEditProfile';
import DriverTracking from '../screens/driver/DriverTracking';
import DriverNotifications from '../screens/driver/DriverNotifications';
import DriverSupport from '../screens/driver/DriverSupport';
import LanguageScreen from '../screens/settings/LanguageScreen';

const Tab = createBottomTabNavigator<DriverTabParamList>();
const Stack = createNativeStackNavigator<DriverStackParamList>();

const DriverTabs: React.FC = () => {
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
        name="DriverHome"
        component={DriverHome}
        options={{ title: t('nav.home'), tabBarIcon: icon('home-outline', 'home') }}
      />
      <Tab.Screen
        name="DriverMyTrip"
        component={DriverActiveTrip}
        options={{ title: t('nav.trips'), tabBarIcon: icon('trips-outline', 'trips') }}
      />
      <Tab.Screen
        name="DriverTracking"
        component={DriverTracking}
        options={{ title: t('nav.tracking'), tabBarIcon: icon('location', 'tracking') }}
      />
      <Tab.Screen
        name="DriverEarnings"
        component={DriverEarnings}
        options={{ title: t('nav.earnings'), tabBarIcon: icon('earnings', 'earnings') }}
      />
      <Tab.Screen
        name="DriverAccount"
        component={DriverAccount}
        options={{ title: t('nav.more'), tabBarIcon: icon('more-outline', 'more') }}
      />
    </Tab.Navigator>
  );
};

const DriverNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DriverTabs" component={DriverTabs} />
      <Stack.Screen name="Language" component={LanguageScreen} />
      <Stack.Screen name="DriverJobs" component={DriverJobs} />
      <Stack.Screen name="DriverRecoveryJobs" component={DriverRecoveryJobs} />
      <Stack.Screen name="DriverEquipmentJobs" component={DriverEquipmentJobs} />
      <Stack.Screen name="DriverTripHistory" component={DriverTripHistory} />
      <Stack.Screen name="DriverExpenses" component={DriverExpenses} />
      <Stack.Screen name="DriverDocuments" component={DriverDocuments} />
      <Stack.Screen name="DriverEditProfile" component={DriverEditProfile} />
      <Stack.Screen name="DriverNotifications" component={DriverNotifications} />
      <Stack.Screen name="DriverSupport" component={DriverSupport} />
    </Stack.Navigator>
  );
};

export default DriverNavigator;