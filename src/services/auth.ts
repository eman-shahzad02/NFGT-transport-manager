import { UserRole, User } from '../types/user';
import { storageService } from './storage';
import { DEMO_USERS } from '../constants/roles';
import { dataRepository } from './dataRepository';

function getDisplayName(role: UserRole): string {
  const names = {
    admin: 'Platform Owner',
    customer: 'ABC Logistics',
    driver: 'Ali Raza',
    transporter: 'Mussafah Transport LLC',
  };
  return names[role];
}

export const authService = {
  async login(email: string, password: string, role: UserRole): Promise<User> {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Demo authentication
    const demoUser = DEMO_USERS[role];
    if (email === demoUser.email && password === demoUser.password) {
      const user: User = {
        id: `${role}-1`,
        name: getDisplayName(role),
        email,
        role,
        status: 'active',
        permissions: ['*'],
      };

      // Add role-specific fields
      if (role === 'driver') {
        user.driverId = 'DR-001';
      } else if (role === 'customer') {
        user.customerId = 'CU-001';
      } else if (role === 'transporter') {
        user.transporterId = 'TP-001';
      }

      await storageService.saveUser(user);
      await storageService.saveToken('demo-token-' + Date.now());
      
      // Initialize sample data for admin, customer, driver and transporter panels
      if (
        role === 'admin' ||
        role === 'customer' ||
        role === 'driver' ||
        role === 'transporter'
      ) {
        await dataRepository.initializeSampleData();
      }
      
      return user;
    }

    throw new Error('Invalid credentials');
  },

  async logout(): Promise<void> {
    await storageService.clearAuth();
  },

  async getCurrentUser(): Promise<User | null> {
    return await storageService.getUser();
  },
};