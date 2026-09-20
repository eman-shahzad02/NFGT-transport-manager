import React from 'react';
import { NavigationContainer, LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../contexts/AuthContext';
import { RootStackParamList } from '../types/navigation';
import SplashScreen from '../screens/auth/SplashScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import AdminNavigator from './AdminNavigator';
import CustomerNavigator from './CustomerNavigator';
import DriverNavigator from './DriverNavigator';
import TransporterNavigator from './TransporterNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Deep-link foundation. The `nfgt://` scheme is registered in app.json and
 * covers the most important entities per panel (loads, orders, tracking,
 * notifications). Universal links / a web domain can later be added to
 * `prefixes` without touching the navigators.
 */
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['nfgt://'],
  config: {
    screens: {
      Login: 'login',
      Admin: {
        screens: {
          AdminDashboard: 'admin/home',
          Operations: {
            screens: {
              Operations: 'admin/operations',
              Loads: 'admin/loads',
              Orders: 'admin/orders',
            },
          },
          Finance: 'admin/finance',
          Reports: 'admin/reports',
          More: {
            screens: {
              AdminNotifications: 'admin/notifications',
              AdminSearch: 'admin/search',
              OrderDetails: 'admin/order/:id',
              Support: 'admin/support',
              Invoices: 'admin/invoices',
            },
          },
        },
      },
      Customer: {
        screens: {
          CustomerTabs: {
            screens: {
              CustomerHome: 'customer/home',
              CustomerLoads: 'customer/loads',
              CustomerOrders: 'customer/orders',
              CustomerTracking: 'customer/tracking',
              CustomerAccount: 'customer/more',
            },
          },
          CustomerLoadDetails: 'customer/load/:loadId',
          CustomerTrackShipment: 'customer/track/:orderId',
          CustomerNotifications: 'customer/notifications',
          CustomerSupport: 'customer/support',
        },
      },
      Driver: {
        screens: {
          DriverTabs: {
            screens: {
              DriverHome: 'driver/home',
              DriverMyTrip: 'driver/trips',
              DriverTracking: 'driver/tracking',
              DriverEarnings: 'driver/earnings',
              DriverAccount: 'driver/more',
            },
          },
          DriverJobs: 'driver/jobs',
          DriverNotifications: 'driver/notifications',
          DriverSupport: 'driver/support',
        },
      },
      Transporter: {
        screens: {
          TransporterTabs: {
            screens: {
              THome: 'transporter/home',
              TLoads: 'transporter/loads',
              TOrders: 'transporter/orders',
              TMore: 'transporter/more',
              TFleet: {
                screens: {
                  TFleet: 'transporter/fleet',
                  TransporterTracking: 'transporter/tracking',
                },
              },
            },
          },
          TransporterLoadDetails: 'transporter/load/:loadId',
          TransporterOrderDetails: 'transporter/order/:orderId',
          TransporterNotifications: 'transporter/notifications',
          TransporterSupport: 'transporter/support',
        },
      },
    },
  },
};

const AppNavigator: React.FC = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
        }}
      >
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            {user.role === 'admin' && (
              <Stack.Screen name="Admin" component={AdminNavigator} />
            )}
            {user.role === 'customer' && (
              <Stack.Screen name="Customer" component={CustomerNavigator} />
            )}
            {user.role === 'driver' && (
              <Stack.Screen name="Driver" component={DriverNavigator} />
            )}
            {user.role === 'transporter' && (
              <Stack.Screen name="Transporter" component={TransporterNavigator} />
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;