import { UserRole } from '../types/user';
import { IconName } from '../components/Icon';

export const ROLES: UserRole[] = ['admin', 'customer', 'driver', 'transporter'];

export const ROLE_META: Record<UserRole, {
  label: string;
  title: string;
  iconName: IconName;
  description: string;
}> = {
  admin: {
    label: 'Owner',
    title: 'Admin / Owner',
    iconName: 'admin',
    description: 'Manage operations, users, finance and reports',
  },
  customer: {
    label: 'Customer',
    title: 'Customer',
    iconName: 'customers-outline',
    description: 'Create loads, track orders and manage shipments',
  },
  driver: {
    label: 'Driver',
    title: 'Driver',
    iconName: 'driver',
    description: 'View trips, track routes and manage earnings',
  },
  transporter: {
    label: 'Fleet',
    title: 'Transporter / Fleet',
    iconName: 'transporter',
    description: 'Bid on loads, manage fleet and grow your business',
  },
};

export const DEMO_USERS = {
  admin: {
    email: 'admin@company.com',
    password: 'admin123',
  },
  customer: {
    email: 'customer@company.com',
    password: 'customer123',
  },
  driver: {
    email: 'driver@company.com',
    password: 'driver123',
  },
  transporter: {
    email: 'fleet@company.com',
    password: 'fleet123',
  },
};