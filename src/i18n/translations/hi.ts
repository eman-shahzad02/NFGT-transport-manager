/**
 * NFGT — Hindi catalogue (Devanagari, LTR).
 *
 * Phase 1 priority language alongside English / Arabic / Urdu.
 * Any key absent here falls back to English via `t()`.
 */
export const hi = {
  // Common
  'app.name': 'NFGT',
  'app.tagline': 'लॉजिस्टिक्स और कार रिकवरी',
  'app.description': 'पेशेवर लॉजिस्टिक्स प्रबंधन',
  // Eye-toggle labels used by the shared InputField.
  'showPassword': 'पासवर्ड दिखाएँ',
  'hidePassword': 'पासवर्ड छिपाएँ',
  'welcome': 'स्वागत है',
  'back': 'वापस',
  'save': 'सहेजें',
  'cancel': 'रद्द करें',
  'delete': 'हटाएँ',
  'edit': 'संपादित करें',
  'add': 'जोड़ें',
  'create': 'बनाएँ',
  'view': 'देखें',
  'search': 'खोजें',
  'filter': 'फ़िल्टर',
  'sort': 'क्रमबद्ध करें',
  'apply': 'लागू करें',
  'clear': 'साफ़ करें',
  'loading': 'लोड हो रहा है...',
  'noData': 'कोई डेटा नहीं मिला',
  'error': 'त्रुटि',
  'success': 'सफलता',
  'confirm': 'पुष्टि करें',
  'yes': 'हाँ',
  'no': 'नहीं',

  // Brand identity — the legal name is transliterated, not translated.
  'company.fullName': 'न्यू फैसलाबाद जनरल ट्रांसपोर्ट एंड कार रिकवरी - एलएलसी',
  'company.fullNameAnd': 'न्यू फैसलाबाद जनरल ट्रांसपोर्ट एंड कार रिकवरी - एलएलसी',
  'company.fullNameLine1': 'न्यू फैसलाबाद जनरल ट्रांसपोर्ट',
  'company.fullNameLine2': 'एंड कार रिकवरी - एलएलसी',

  // Auth — Login screen
  'login.title': 'वापसी पर स्वागत है',
  'login.subtitle': 'अपने NFGT खाते में साइन इन करें',
  'login.choosePanel': 'अपना पैनल चुनें',
  'login.signIn': 'साइन इन करें',
  'login.email': 'ईमेल या मोबाइल नंबर',
  'login.password': 'पासवर्ड',
  'login.forgotPassword': 'पासवर्ड भूल गए?',
  'login.rememberMe': 'मुझे याद रखें',
  'login.signUp': 'साइन अप करें',
  'login.register': 'पंजीकरण करें',
  'login.noAccount': 'खाता नहीं है?',
  'login.demoCredentials': 'डेमो क्रेडेंशियल भरें',
  'login.changeRole': 'भूमिका बदलें',
  'login.emailRequired': 'ईमेल या मोबाइल नंबर आवश्यक है',
  'login.passwordRequired': 'पासवर्ड आवश्यक है',
  'login.roleRequired.title': 'भूमिका आवश्यक है',
  'login.roleRequired.message': 'जारी रखने के लिए कृपया अपनी भूमिका चुनें',
  'login.failed.title': 'साइन इन विफल रहा',
  'login.failed.message': 'एक त्रुटि हुई',
  'login.forgot.title': 'पासवर्ड भूल गए',
  'login.forgot.message': 'अपना पासवर्ड रीसेट करने के लिए support@nfgt.ae से संपर्क करें।',
  'login.register.message': 'नए खाते NFGT प्रशासक द्वारा बनाए जाते हैं। कृपया पहुँच के लिए support@nfgt.ae से संपर्क करें।',

  // Auth — Role selection screen
  'roleSelection.title': 'अपनी भूमिका चुनें',
  'roleSelection.subtitle': 'चुनें कि आप कैसे जारी रखना चाहते हैं',
  'roleSelection.continue': 'जारी रखें',

  // Roles
  'role.admin': 'एडमिन / मालिक',
  'role.customer': 'ग्राहक',
  'role.driver': 'ड्राइवर',
  'role.transporter': 'ट्रांसपोर्टर / बेड़ा',
  'role.admin.desc': 'संचालन, उपयोगकर्ता, वित्त और रिपोर्ट प्रबंधित करें',
  'role.customer.desc': 'लोड बनाएँ, ऑर्डर ट्रैक करें और शिपमेंट प्रबंधित करें',
  'role.driver.desc': 'यात्राएँ देखें, मार्ग ट्रैक करें और कमाई प्रबंधित करें',
  'role.transporter.desc': 'लोड पर बोली लगाएँ, बेड़े का प्रबंधन करें और अपना व्यवसाय बढ़ाएँ',

  // Navigation
  'nav.home': 'होम',
  'nav.loads': 'लोड',
  'nav.orders': 'ऑर्डर',
  'nav.trips': 'यात्राएँ',
  'nav.fleet': 'बेड़ा',
  'nav.earnings': 'कमाई',
  'nav.documents': 'दस्तावेज़',
  'nav.notifications': 'सूचनाएँ',
  'nav.settings': 'सेटिंग्स',
  'nav.profile': 'प्रोफ़ाइल',
  'nav.more': 'और',

  // Status
  'status.pending': 'लंबित',
  'status.confirmed': 'पुष्ट',
  'status.inTransit': 'रास्ते में',
  'status.completed': 'पूर्ण',
  'status.cancelled': 'रद्द',
  'status.active': 'सक्रिय',
  'status.inactive': 'निष्क्रिय',
  'status.available': 'उपलब्ध',
  'status.maintenance': 'रखरखाव',
};