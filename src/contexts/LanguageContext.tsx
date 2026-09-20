import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dataRepository } from '../services/dataRepository';

type Language = 'en' | 'ur' | 'ar';
type Direction = 'ltr' | 'rtl';

interface LanguageContextType {
  language: Language;
  direction: Direction;
  setLanguage: (lang: Language) => Promise<void>;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const TRANSLATIONS = {
  en: {
    // Common
    'app.name': 'NFGT',
    'app.tagline': 'Logistics & Car Recovery',
    'welcome': 'Welcome',
    'back': 'Back',
    'save': 'Save',
    'cancel': 'Cancel',
    'delete': 'Delete',
    'edit': 'Edit',
    'add': 'Add',
    'create': 'Create',
    'view': 'View',
    'search': 'Search',
    'filter': 'Filter',
    'sort': 'Sort',
    'apply': 'Apply',
    'clear': 'Clear',
    'loading': 'Loading...',
    'noData': 'No data found',
    'error': 'Error',
    'success': 'Success',
    'confirm': 'Confirm',
    'yes': 'Yes',
    'no': 'No',
    
    // Auth
    'login.title': 'Welcome Back!',
    'login.subtitle': 'Sign in to manage your logistics operations',
    'login.choosePanel': 'Choose Your Panel',
    'login.signIn': 'Sign In',
    'login.email': 'Email or Phone Number',
    'login.password': 'Password',
    'login.forgotPassword': 'Forgot Password?',
    'login.rememberMe': 'Remember Me',
    'login.signUp': 'Sign Up',
    'login.noAccount': "Don't have an account?",
    'login.demoCredentials': 'Fill Demo Credentials',
    
    // Roles
    'role.admin': 'Admin / Owner',
    'role.customer': 'Customer',
    'role.driver': 'Driver',
    'role.transporter': 'Transporter / Fleet',
    'role.admin.desc': 'Manage entire fleet operations',
    'role.customer.desc': 'Book and track shipments',
    'role.driver.desc': 'Manage deliveries and trips',
    'role.transporter.desc': 'Manage fleet and bids',
    
    // Navigation
    'nav.home': 'Home',
    'nav.loads': 'Loads',
    'nav.orders': 'Orders',
    'nav.trips': 'Trips',
    'nav.fleet': 'Fleet',
    'nav.earnings': 'Earnings',
    'nav.documents': 'Documents',
    'nav.notifications': 'Notifications',
    'nav.settings': 'Settings',
    'nav.profile': 'Profile',
    'nav.more': 'More',
    
    // Admin
    'admin.dashboard': 'Admin Dashboard',
    'admin.totalUsers': 'Total Users',
    'admin.customers': 'Customers',
    'admin.drivers': 'Drivers',
    'admin.transporters': 'Transporters',
    'admin.activeLoads': 'Active Loads',
    'admin.activeOrders': 'Active Orders',
    'admin.fleetOverview': 'Fleet Overview',
    'admin.revenue': 'Revenue',
    'admin.pendingPayments': 'Pending Payments',
    'admin.outstandingInvoices': 'Outstanding Invoices',
    'admin.activeTrips': 'Active Trips',
    'admin.alerts': 'Alerts',
    'admin.recentActivity': 'Recent Activity',
    'admin.aiSuggestions': 'AI Suggestions',
    'admin.quickActions': 'Quick Actions',
    
    // Customer
    'customer.dashboard': 'Customer Dashboard',
    'customer.activeShipments': 'Active Shipments',
    'customer.recentOrders': 'Recent Orders',
    'customer.currentTracking': 'Current Tracking',
    'customer.pendingPayments': 'Pending Payments',
    'customer.invoices': 'Invoices',
    'customer.documents': 'Documents',
    'customer.createLoad': 'Create Load',
    'customer.trackShipment': 'Track Shipment',
    
    // Driver
    'driver.dashboard': 'Driver Dashboard',
    'driver.currentAssignment': 'Current Assignment',
    'driver.pickup': 'Pickup',
    'driver.delivery': 'Delivery',
    'driver.currentTrip': 'Current Trip',
    'driver.tripStatus': 'Trip Status',
    'driver.liveTracking': 'Live Tracking',
    'driver.nextAction': 'Next Action',
    'driver.earnings': 'Earnings',
    'driver.documents': 'Documents',
    'driver.acceptJob': 'Accept Job',
    'driver.startTrip': 'Start Trip',
    'driver.completeDelivery': 'Complete Delivery',
    
    // Transporter
    'transporter.dashboard': 'Transporter Dashboard',
    'transporter.availableLoads': 'Available Loads',
    'transporter.activeOrders': 'Active Orders',
    'transporter.pendingBids': 'Pending Bids',
    'transporter.fleetStatus': 'Fleet Status',
    'transporter.activeTrips': 'Active Trips',
    'transporter.earnings': 'Earnings',
    'transporter.myBids': 'My Bids',
    'transporter.findLoad': 'Find Load',
    'transporter.placeBid': 'Place Bid',
    'transporter.trackShipment': 'Track Shipment',
    
    // Loads
    'load.list': 'Loads',
    'load.details': 'Load Details',
    'load.create': 'Create Load',
    'load.edit': 'Edit Load',
    'load.delete': 'Delete Load',
    'load.from': 'From',
    'load.to': 'To',
    'load.date': 'Date',
    'load.price': 'Price',
    'load.truckType': 'Truck Type',
    'load.cargo': 'Cargo',
    'load.weight': 'Weight',
    'load.status': 'Status',
    'load.status.available': 'Available',
    'load.status.assigned': 'Assigned',
    'load.status.completed': 'Completed',
    'load.status.cancelled': 'Cancelled',
    
    // Orders
    'order.list': 'Orders',
    'order.details': 'Order Details',
    'order.create': 'Create Order',
    'order.customer': 'Customer',
    'order.pickup': 'Pickup',
    'order.delivery': 'Delivery',
    'order.cargo': 'Cargo',
    'order.quantity': 'Quantity',
    'order.amount': 'Amount',
    'order.status': 'Status',
    'order.assignDriver': 'Assign Driver',
    'order.assignVehicle': 'Assign Vehicle',
    'order.track': 'Track',
    
    // Bids
    'bid.list': 'Bids',
    'bid.details': 'Bid Details',
    'bid.place': 'Place Bid',
    'bid.amount': 'Bid Amount',
    'bid.eta': 'ETA (Days)',
    'bid.message': 'Message',
    'bid.accept': 'Accept Bid',
    'bid.reject': 'Reject Bid',
    'bid.withdraw': 'Withdraw Bid',
    
    // Fleet
    'fleet.vehicles': 'Vehicles',
    'fleet.drivers': 'Drivers',
    'fleet.addVehicle': 'Add Vehicle',
    'fleet.addDriver': 'Add Driver',
    'fleet.vehicleNumber': 'Vehicle Number',
    'fleet.vehicleType': 'Vehicle Type',
    'fleet.driverName': 'Driver Name',
    'fleet.assignDriver': 'Assign Driver',
    'fleet.assignVehicle': 'Assign Vehicle',
    
    // Tracking
    'tracking.live': 'Live Tracking',
    'tracking.currentLocation': 'Current Location',
    'tracking.route': 'Route',
    'tracking.eta': 'ETA',
    'tracking.distance': 'Distance',
    'tracking.lastUpdated': 'Last Updated',
    
    // Earnings
    'earnings.total': 'Total Earnings',
    'earnings.pending': 'Pending Earnings',
    'earnings.paid': 'Paid Earnings',
    'earnings.transactions': 'Transactions',
    
    // Payments
    'payment.list': 'Payments',
    'payment.details': 'Payment Details',
    'payment.add': 'Add Payment',
    'payment.status': 'Status',
    'payment.status.pending': 'Pending',
    'payment.status.paid': 'Paid',
    'payment.status.failed': 'Failed',
    
    // Invoices
    'invoice.list': 'Invoices',
    'invoice.details': 'Invoice Details',
    'invoice.create': 'Create Invoice',
    'invoice.number': 'Invoice Number',
    'invoice.dueDate': 'Due Date',
    'invoice.status': 'Status',
    'invoice.markPaid': 'Mark as Paid',
    
    // Ledger
    'ledger.list': 'Ledger',
    'ledger.credit': 'Credit',
    'ledger.debit': 'Debit',
    'ledger.balance': 'Balance',
    'ledger.addEntry': 'Add Entry',
    
    // Documents
    'document.list': 'Documents',
    'document.upload': 'Upload Document',
    'document.type': 'Document Type',
    'document.fileName': 'File Name',
    'document.uploadedAt': 'Uploaded At',
    
    // Notifications
    'notification.list': 'Notifications',
    'notification.markRead': 'Mark as Read',
    'notification.clear': 'Clear All',
    
    // Settings
    'settings.title': 'Settings',
    'settings.language': 'Language',
    'settings.theme': 'Theme',
    'settings.notifications': 'Notifications',
    'settings.profile': 'Profile',
    'settings.about': 'About',
    'settings.logout': 'Logout',
    'settings.english': 'English',
    'settings.urdu': 'Urdu',
    'settings.arabic': 'Arabic',
    'settings.light': 'Light',
    'settings.dark': 'Dark',
    
    // Status
    'status.pending': 'Pending',
    'status.confirmed': 'Confirmed',
    'status.inTransit': 'In Transit',
    'status.completed': 'Completed',
    'status.cancelled': 'Cancelled',
    'status.active': 'Active',
    'status.inactive': 'Inactive',
    'status.available': 'Available',
    'status.maintenance': 'Maintenance',
  },
  ur: {
    // Common
    'app.name': 'NFGT',
    'app.tagline': 'لاجسٹکس اور کار ری کووری',
    'welcome': 'خوش آمدید',
    'back': 'واپس',
    'save': 'محفوظ کریں',
    'cancel': 'منسوخ کریں',
    'delete': 'حذف کریں',
    'edit': 'ترمیم کریں',
    'add': 'شامل کریں',
    'create': 'بنائیں',
    'view': 'دیکھیں',
    'search': 'تلاش کریں',
    'filter': 'فلٹر',
    'sort': 'ترتیب دیں',
    'apply': 'اطلاق کریں',
    'clear': 'صاف کریں',
    'loading': 'لوڈ ہو رہا ہے...',
    'noData': 'کوئی ڈیٹا نہیں ملا',
    'error': 'خرابی',
    'success': 'کامیابی',
    'confirm': 'تصدیق کریں',
    'yes': 'جی ہاں',
    'no': 'نہیں',
    
    // Auth
    'login.title': 'خوش آمدید!',
    'login.subtitle': 'اپنے لاجسٹکس آپریشنز کے انتظام کے لئے سائن ان کریں',
    'login.choosePanel': 'اپنا پینل منتخب کریں',
    'login.signIn': 'سائن ان',
    'login.email': 'ای میل یا فون نمبر',
    'login.password': 'پاس ورڈ',
    'login.forgotPassword': 'پاس ورڈ بھول گئے؟',
    'login.rememberMe': 'مجھے یاد رکھیں',
    'login.signUp': 'سائن اپ',
    'login.noAccount': 'اکاؤنٹ نہیں ہے؟',
    'login.demoCredentials': 'ڈیمو کریڈینشلز بھریں',
    
    // Roles
    'role.admin': 'ایڈمن / مالک',
    'role.customer': 'کسٹمر',
    'role.driver': 'ڈرائیور',
    'role.transporter': 'ٹرانسپورٹر / فلیٹ',
    'role.admin.desc': 'مکمل فلیٹ آپریشنز کا انتظام کریں',
    'role.customer.desc': 'شپمنٹس بک اور ٹریک کریں',
    'role.driver.desc': 'ڈیلیوری اور ٹرپس کا انتظام کریں',
    'role.transporter.desc': 'فلیٹ اور بیدز کا انتظام کریں',
    
    // Navigation
    'nav.home': 'ہوم',
    'nav.loads': 'لوڈز',
    'nav.orders': 'آرڈرز',
    'nav.trips': 'ٹرپس',
    'nav.fleet': 'فلیٹ',
    'nav.earnings': 'آمدنی',
    'nav.documents': 'دستاویزات',
    'nav.notifications': 'اطلاعات',
    'nav.settings': 'ترتیبات',
    'nav.profile': 'پروفائل',
    'nav.more': 'مزید',
    
    // Admin
    'admin.dashboard': 'ایڈمن ڈیش بورڈ',
    'admin.totalUsers': 'کل صارفین',
    'admin.customers': 'کسٹمرز',
    'admin.drivers': 'ڈرائیورز',
    'admin.transporters': 'ٹرانسپورٹرز',
    'admin.activeLoads': 'فعال لوڈز',
    'admin.activeOrders': 'فعال آرڈرز',
    'admin.fleetOverview': 'فلیٹ جائزہ',
    'admin.revenue': 'آمدنی',
    'admin.pendingPayments': 'زیر التوا ادائیگیاں',
    'admin.outstandingInvoices': 'باقی انوائسز',
    'admin.activeTrips': 'فعال ٹرپس',
    'admin.alerts': 'انتباہات',
    'admin.recentActivity': 'حالیہ سرگرمیاں',
    'admin.aiSuggestions': 'AI تجاویز',
    'admin.quickActions': 'فوری ایکشنز',
    
    // Customer
    'customer.dashboard': 'کسٹمر ڈیش بورڈ',
    'customer.activeShipments': 'فعال شپمنٹس',
    'customer.recentOrders': 'حالیہ آرڈرز',
    'customer.currentTracking': 'موجودہ ٹریکنگ',
    'customer.pendingPayments': 'زیر التوا ادائیگیاں',
    'customer.invoices': 'انوائسز',
    'customer.documents': 'دستاویزات',
    'customer.createLoad': 'لوڈ بنائیں',
    'customer.trackShipment': 'شپمنٹ ٹریک کریں',
    
    // Driver
    'driver.dashboard': 'ڈرائیور ڈیش بورڈ',
    'driver.currentAssignment': 'موجودہ اسائنمنٹ',
    'driver.pickup': 'پک اپ',
    'driver.delivery': 'ڈیلیوری',
    'driver.currentTrip': 'موجودہ ٹرپ',
    'driver.tripStatus': 'ٹرپ کی حیثیت',
    'driver.liveTracking': 'لائیو ٹریکنگ',
    'driver.nextAction': 'اگلا ایکشن',
    'driver.earnings': 'آمدنی',
    'driver.documents': 'دستاویزات',
    'driver.acceptJob': 'جاب قبول کریں',
    'driver.startTrip': 'ٹرپ شروع کریں',
    'driver.completeDelivery': 'ڈیلیوری مکمل کریں',
    
    // Transporter
    'transporter.dashboard': 'ٹرانسپورٹر ڈیش بورڈ',
    'transporter.availableLoads': 'دستیاب لوڈز',
    'transporter.activeOrders': 'فعال آرڈرز',
    'transporter.pendingBids': 'زیر التوا بیدز',
    'transporter.fleetStatus': 'فلیٹ کی حیثیت',
    'transporter.activeTrips': 'فعال ٹرپس',
    'transporter.earnings': 'آمدنی',
    'transporter.myBids': 'میرے بیدز',
    'transporter.findLoad': 'لوڈ تلاش کریں',
    'transporter.placeBid': 'بید رکھیں',
    'transporter.trackShipment': 'شپمنٹ ٹریک کریں',
    
    // Status
    'status.pending': 'زیر التوا',
    'status.confirmed': 'تصدیق شدہ',
    'status.inTransit': 'ریاست میں',
    'status.completed': 'مکمل',
    'status.cancelled': 'منسوخ',
    'status.active': 'فعال',
    'status.inactive': 'غیر فعال',
    'status.available': 'دستیاب',
    'status.maintenance': 'مینٹیننس',
  },
  ar: {
    // Common
    'app.name': 'NFGT',
    'app.tagline': 'الخدمات اللوجستية واستعادة السيارات',
    'welcome': 'أهلا بك',
    'back': 'رجوع',
    'save': 'حفظ',
    'cancel': 'إلغاء',
    'delete': 'حذف',
    'edit': 'تعديل',
    'add': 'إضافة',
    'create': 'إنشاء',
    'view': 'عرض',
    'search': 'بحث',
    'filter': 'تصفية',
    'sort': 'ترتيب',
    'apply': 'تطبيق',
    'clear': 'مسح',
    'loading': 'جاري التحميل...',
    'noData': 'لا توجد بيانات',
    'error': 'خطأ',
    'success': 'نجاح',
    'confirm': 'تأكيد',
    'yes': 'نعم',
    'no': 'لا',
    
    // Auth
    'login.title': 'أهلا بك مجدداً!',
    'login.subtitle': 'سجل الدخول لإدارة عمليات الخدمات اللوجستية',
    'login.choosePanel': 'اختر لوحتك',
    'login.signIn': 'تسجيل الدخول',
    'login.email': 'البريد الإلكتروني أو رقم الهاتف',
    'login.password': 'كلمة المرور',
    'login.forgotPassword': 'نسيت كلمة المرور؟',
    'login.rememberMe': 'تذكرني',
    'login.signUp': 'إنشاء حساب',
    'login.noAccount': 'ليس لديك حساب؟',
    'login.demoCredentials': 'ملء بيانات تجريبية',
    
    // Roles
    'role.admin': 'المسؤول / المالك',
    'role.customer': 'العميل',
    'role.driver': 'السائق',
    'role.transporter': 'الناقل / الأسطول',
    'role.admin.desc': 'إدارة عمليات الأسطول بالكامل',
    'role.customer.desc': 'حجز وتتبع الشحنات',
    'role.driver.desc': 'إدارة التسليمات والرحلات',
    'role.transporter.desc': 'إدارة الأسطول والعروض',
    
    // Navigation
    'nav.home': 'الرئيسية',
    'nav.loads': 'الحمولات',
    'nav.orders': 'الطلبات',
    'nav.trips': 'الرحلات',
    'nav.fleet': 'الأسطول',
    'nav.earnings': 'الأرباح',
    'nav.documents': 'المستندات',
    'nav.notifications': 'الإشعارات',
    'nav.settings': 'الإعدادات',
    'nav.profile': 'الملف الشخصي',
    'nav.more': 'المزيد',
    
    // Status
    'status.pending': 'معلق',
    'status.confirmed': 'مؤكد',
    'status.inTransit': 'في الطريق',
    'status.completed': 'مكتمل',
    'status.cancelled': 'ملغي',
    'status.active': 'نشط',
    'status.inactive': 'غير نشط',
    'status.available': 'متاح',
    'status.maintenance': 'صيانة',
  },
};

const getDirection = (lang: Language): Direction => {
  return lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr';
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('en');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadLanguagePreference();
  }, []);

  const loadLanguagePreference = async () => {
    try {
      const settings = await dataRepository.getSettings();
      setLanguageState(settings.language || 'en');
    } catch (error) {
      console.error('Error loading language preference:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setLanguage = async (lang: Language) => {
    try {
      setLanguageState(lang);
      const settings = await dataRepository.getSettings();
      await dataRepository.saveSettings({ ...settings, language: lang });
    } catch (error) {
      console.error('Error saving language preference:', error);
    }
  };

  const t = (key: string): string => {
    const dict = TRANSLATIONS[language] as Record<string, string>;
    const english = TRANSLATIONS['en'] as Record<string, string>;
    return dict[key] || english[key] || key;
  };

  if (isLoading) {
    return null;
  }

  return (
    <LanguageContext.Provider
      value={{
        language,
        direction: getDirection(language),
        setLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};