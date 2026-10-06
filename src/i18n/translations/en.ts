/**
 * NFGT — English catalogue. This is the SOURCE language.
 *
 * Every other locale is translated FROM these strings, so this file defines
 * the complete, authoritative key set. It must always contain every key used
 * anywhere in the app: `t()` falls back to `en`, so a key missing here would
 * render as the raw key name (e.g. "load.price") in every language.
 *
 * Keys are namespaced `domain.entity[.variant]` (e.g. `load.status.assigned`).
 */
export const en = {
    // Common
    'app.name': 'NFGT',
    'app.tagline': 'Logistics & Car Recovery',
    'app.description': 'Professional Logistics Management',
    // Eye-toggle labels used by the shared InputField.
    'showPassword': 'Show password',
    'hidePassword': 'Hide password',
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
    
    // Brand identity (mirrors src/constants/branding.ts). The legal name is
    // transliterated rather than translated, and the line split is what the
    // splash screen renders.
    'company.fullName': 'New Faisalabad General Transport & Car Recovery - LLC',
    // The role-selection footer spells out "and" while login uses "&"; both
    // spellings are preserved so English output stays byte-identical.
    'company.fullNameAnd': 'New Faisalabad General Transport and Car Recovery - LLC',
    'company.fullNameLine1': 'New Faisalabad General Transport',
    'company.fullNameLine2': '& Car Recovery - LLC',

    // Auth — Login screen
    'login.title': 'Welcome Back',
    'login.subtitle': 'Sign in to your NFGT account',
    'login.choosePanel': 'Choose Your Panel',
    'login.signIn': 'Sign In',
    'login.email': 'Email or mobile number',
    'login.password': 'Password',
    'login.forgotPassword': 'Forgot Password?',
    'login.rememberMe': 'Remember me',
    'login.signUp': 'Sign Up',
    'login.register': 'Register',
    'login.noAccount': "Don't have an account?",
    'login.demoCredentials': 'Fill Demo Credentials',
    'login.changeRole': 'Change role',
    'login.emailRequired': 'Email or mobile number is required',
    'login.passwordRequired': 'Password is required',
    'login.roleRequired.title': 'Role Required',
    'login.roleRequired.message': 'Please select your role to continue',
    'login.failed.title': 'Login Failed',
    'login.failed.message': 'An error occurred',
    'login.forgot.title': 'Forgot Password',
    'login.forgot.message': 'Please contact support@nfgt.ae to reset your password.',
    'login.register.message': 'New accounts are provisioned by the NFGT administrator. Please contact support@nfgt.ae to request access.',

    // Auth — Role selection screen
    'roleSelection.title': 'Choose Your Role',
    'roleSelection.subtitle': 'Select how you want to continue',
    'roleSelection.continue': 'Continue',
    
    // Roles
    'role.admin': 'Admin / Owner',
    'role.customer': 'Customer',
    'role.driver': 'Driver',
    'role.transporter': 'Transporter / Fleet',
    'role.admin.desc': 'Manage operations, users, finance and reports',
    'role.customer.desc': 'Create loads, track orders and manage shipments',
    'role.driver.desc': 'View trips, track routes and manage earnings',
    'role.transporter.desc': 'Bid on loads, manage fleet and grow your business',
    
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
};
