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
    'app.description': 'إدارة احترافية للخدمات اللوجستية',
    // Eye-toggle labels used by the shared InputField.
    'showPassword': 'إظهار كلمة المرور',
    'hidePassword': 'إخفاء كلمة المرور',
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
    
    // Brand identity — the legal name is transliterated, not translated.
    'company.fullName': 'نيو فيصل آباد للنقل العام واستعادة السيارات - ذ.م.م',
    'company.fullNameAnd': 'نيو فيصل آباد للنقل العام واستعادة السيارات - ذ.م.م',
    'company.fullNameLine1': 'نيو فيصل آباد للنقل العام',
    'company.fullNameLine2': 'واستعادة السيارات - ذ.م.م',

    // Auth — Login screen
    'login.title': 'أهلا بك مجدداً',
    'login.subtitle': 'سجّل الدخول إلى حساب NFGT الخاص بك',
    'login.choosePanel': 'اختر لوحتك',
    'login.signIn': 'تسجيل الدخول',
    'login.email': 'البريد الإلكتروني أو رقم الهاتف المحمول',
    'login.password': 'كلمة المرور',
    'login.forgotPassword': 'نسيت كلمة المرور؟',
    'login.rememberMe': 'تذكّرني',
    'login.signUp': 'إنشاء حساب',
    'login.register': 'التسجيل',
    'login.noAccount': 'ليس لديك حساب؟',
    'login.demoCredentials': 'ملء بيانات تجريبية',
    'login.changeRole': 'تغيير الدور',
    'login.emailRequired': 'البريد الإلكتروني أو رقم الهاتف المحمول مطلوب',
    'login.passwordRequired': 'كلمة المرور مطلوبة',
    'login.roleRequired.title': 'مطلوب تحديد الدور',
    'login.roleRequired.message': 'يرجى اختيار دورك للمتابعة',
    'login.failed.title': 'فشل تسجيل الدخول',
    'login.failed.message': 'حدث خطأ',
    'login.forgot.title': 'نسيت كلمة المرور',
    'login.forgot.message': 'يرجى التواصل مع support@nfgt.ae لإعادة تعيين كلمة المرور.',
    'login.register.message': 'يُنشئ المسؤول في NFGT الحسابات الجديدة. يرجى التواصل مع support@nfgt.ae لطلب الوصول.',

    // Auth — Role selection screen
    'roleSelection.title': 'اختر دورك',
    'roleSelection.subtitle': 'اختر كيفية المتابعة',
    'roleSelection.continue': 'متابعة',
    
    // Roles
    'role.admin': 'المسؤول / المالك',
    'role.customer': 'العميل',
    'role.driver': 'السائق',
    'role.transporter': 'الناقل / الأسطول',
    'role.admin.desc': 'إدارة العمليات والمستخدمين والمالية والتقارير',
    'role.customer.desc': 'إنشاء الحمولات وتتبع الطلبات وإدارة الشحنات',
    'role.driver.desc': 'عرض الرحلات وتتبع المسارات وإدارة الأرباح',
    'role.transporter.desc': 'قدّم عروض أسعار على الحمولات وأدر أسطولك ونمِّ أعمالك',
    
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
