import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

/**
 * Shared back handler for every pushed (non-tab-root) screen.
 *
 * The header back button and the Android hardware back button run the exact
 * same logic while the screen is focused:
 *
 *  - `navigation.canGoBack()` → `navigation.goBack()`
 *  - otherwise (screen reached with nothing below it, e.g. a deep link) →
 *    `goHome()`, which jumps to the panel's home tab so the user is never
 *    stranded outside the panel.
 *
 * @param goHome Fallback run when there is nothing to go back to.
 * @returns The handler to wire into a header's `onBackPress`.
 */
export function useBackNavigation(goHome: () => void): () => void {
  const navigation = useNavigation();

  // Keep the latest fallback without re-subscribing the hardware listener.
  const goHomeRef = useRef(goHome);
  goHomeRef.current = goHome;

  const handleBack = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      goHomeRef.current();
    }
    return true;
  }, [navigation]);

  // Registered while focused so it takes over React Navigation's default
  // Android back handling (listeners run last-registered-first) and mirrors
  // the header button exactly.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        handleBack
      );
      return () => subscription.remove();
    }, [handleBack])
  );

  return handleBack;
}
