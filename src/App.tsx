import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider } from './contexts/AuthContext';
import AppNavigator from './navigation/AppNavigator';
import AppShell from './components/ui/AppShell';

// Keep the native splash screen visible until the in-app splash
// (managed by AppNavigator, which enforces a minimum ~2s display)
// is ready to hand off.
SplashScreen.preventAutoHideAsync().catch(() => {
  // noop - splash may already be hidden in some environments
});

/**
 * Mounts the whole provider tree. SplashScreen timing (min 2s + auth ready)
 * is handled by AppNavigator so the native and in-app splashes hand off
 * seamlessly.
 */
const Root: React.FC = () => {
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