/**
 * NFGT — Arabic catalogue (RTL).
 *
 * Migrated verbatim from the legacy inline dictionary. Any key absent here
 * falls back to English via `t()` — which is why Phase 1 keeps filling this
 * file out section by section.
 */
export const ar = {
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
};
