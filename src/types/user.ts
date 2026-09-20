export type UserRole = 'admin' | 'customer' | 'driver' | 'transporter';

/**
 * Transporter role variant inside the Transporter / Fleet panel.
 *  - fleet:      business with multiple vehicles + drivers.
 *  - individual: single-truck owner-operator.
 * Optional on User so existing sessions remain valid until onboarding runs.
 */
export type TransporterType = 'fleet' | 'individual';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
  permissions?: string[];
  // Role-specific fields
  driverId?: string;
  customerId?: string;
  transporterId?: string;
  /** Owner type chosen during transporter onboarding (undefined = not asked). */
  transporterType?: TransporterType;
}

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string, role: UserRole) => Promise<User>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  /** Reload the cached session from storage (e.g. after a profile rename). */
  refreshUser?: () => Promise<void>;
}