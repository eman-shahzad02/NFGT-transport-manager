import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AppNavigator from './navigation/AppNavigator';
import AppShell from './components/ui/AppShell';

// Keep the native splash screen visible until the app content is ready.
// Per Expo docs this must be called in global scope, without awaiting,
// so it runs before the splash screen has a chance to auto-hide.
SplashScreen.preventAutoHideAsync().catch(() => {
  // noop - splash may already be hidden in some environments
});

/**
 * Mounts once the ThemeProvider has finished loading stored preferences
 * (it gates its children while loading). We then wait for the auth
 * session to restore before hiding the splash screen, so the user never
 * sees a white flash or a theme flicker.
 */
const Root: React.FC = () => {
  const { isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {
        // noop - nothing to hide
      });
    }
  }, [isLoading]);

  return (
    <AppShell>
      <StatusBar style="dark" />
      <AppNavigator />
    </AppShell>
  );
};

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LanguageProvider>
          <ThemeProvider>
            <AuthProvider>
              <Root />
            </AuthProvider>
          </ThemeProvider>
        </LanguageProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}