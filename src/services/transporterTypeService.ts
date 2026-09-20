import AsyncStorage from '@react-native-async-storage/async-storage';
import { TransporterType, User } from '../types/user';
import { dataRepository } from './dataRepository';
import { storageService } from './storage';

/**
 * Persists the transporter owner type ("Fleet Owner" vs "Individual Owner")
 * selected during onboarding. Stored per user so a second transporter demo
 * account can pick a different variant, and mirrored onto the transporter
 * profile row for future backend integration.
 */

const KEY_PREFIX = '@transporter_owner_type';

function keyFor(user: User): string {
  return `${KEY_PREFIX}:${user.transporterId ?? user.id}`;
}

export async function getTransporterType(user: User): Promise<TransporterType | null> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(user));
    if (raw === 'fleet' || raw === 'individual') return raw;
    // Fall back to a type stamped on the profile row (e.g. set by support).
    if (user.transporterType === 'fleet' || user.transporterType === 'individual') {
      return user.transporterType;
    }
    return null;
  } catch (error) {
    console.error('Error reading transporter type:', error);
    return user.transporterType ?? null;
  }
}

export async function setTransporterType(
  user: User,
  type: TransporterType
): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(user), type);
  } catch (error) {
    console.error('Error saving transporter type:', error);
    throw error;
  }

  // Mirror onto the cached auth session so it survives restarts instantly.
  try {
    await storageService.saveUser({ ...user, transporterType: type });
  } catch (error) {
    console.error('Error stamping transporter type on session:', error);
  }

  // Mirror onto the transporter profile row (shared with the admin panel).
  if (user.transporterId) {
    try {
      await dataRepository.updateTransporter(user.transporterId, {
        ownerType: type,
      });
    } catch (error) {
      // Non-fatal: profile stamping is best-effort.
      console.error('Error stamping transporter type on profile:', error);
    }
  }
}

/** Allows the owner to switch variant later from Settings → Owner Type. */
export async function clearTransporterType(user: User): Promise<void> {
  try {
    await AsyncStorage.removeItem(keyFor(user));
  } catch (error) {
    console.error('Error clearing transporter type:', error);
  }
}
