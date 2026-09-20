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
    description: 'Platform control, finance and operations',
  },
  customer: {
    label: 'Customer',
    title: 'Customer',
    iconName: 'customers-outline',
    description: 'Book, track and pay for shipments',
  },
  driver: {
    label: 'Driver',
    title: 'Driver',
    iconName: 'driver',
    description: 'Jobs, trips, POD and earnings',
  },
  transporter: {
    label: 'Fleet',
    title: 'Transporter / Fleet',
    iconName: 'transporter',
    description: 'Fleet, drivers, quotations and trips',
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