import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Dimensions,
  BackHandler,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { ROLE_META, DEMO_USERS } from '../../constants/roles';
import { COMPANY_TAGLINE } from '../../constants/branding';
import { TransporterType, UserRole } from '../../types/user';
import { setTransporterType } from '../../services/transporterTypeService';
import { validateEmail } from '../../utils/validation';
import { BrandLogo } from '../../components/brand/Logo';
import Icon from '../../components/Icon';
import InputField from '../../components/ui/InputField';
import PrimaryButton from '../../components/ui/PrimaryButton';
import RoleSelectionScreen from './RoleSelectionScreen';
import TransporterOnboarding from '../transporter/TransporterOnboarding';

const { width, height } = Dimensions.get('window');

const LoginScreen: React.FC = () => {
  const [showRoleSelection, setShowRoleSelection] = useState(true);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // Pre-login fleet-type step (Transporter / Fleet only). Keeps the chosen
  // type in memory, then persists it via setTransporterType after login so the
  // TransporterNavigator gate restores it instead of re-asking.
  const [showTypeSelection, setShowTypeSelection] = useState(false);
  const [selectedTransporterType, setSelectedTransporterType] = useState<TransporterType | null>(null);

  const { login } = useAuth();
  const { colors } = useTheme();

  // Android hardware back from the fleet-type step returns to the 4-panel
  // selection (Admin/Customer/Driver/Transporter) without leaving the app.
  useEffect(() => {
    if (!showTypeSelection) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      backToRoleSelection();
      return true;
    });
    return () => sub.remove();
  }, [showTypeSelection]);

  const backToRoleSelection = () => {
    setShowTypeSelection(false);
    setSelectedTransporterType(null);
    setShowRoleSelection(true);
  };

  const handleLogin = async () => {
    // Inline validation: clear errors, then validate each field.
    setEmailError('');
    setPasswordError('');

    const emailValid = validateEmail(email);
    const passwordValid = password.trim().length === 0 ? 'Password is required' : null;

    if (emailValid) {
      setEmailError(emailValid);
    }
    if (passwordValid) {
      setPasswordError(passwordValid);
    }

    if (emailValid || passwordValid) {
      return;
    }
    if (!selectedRole) {
      Alert.alert('Role Required', 'Please select your role to continue');
      return;
    }

    setIsLoading(true);
    try {
      const loggedInUser = await login(email, password, selectedRole);
      // Persist the fleet type chosen before login so the TransporterNavigator
      // gate restores the correct Individual/Fleet experience after login and
      // on future re-entry (no re-prompt inside the panel).
      if (selectedRole === 'transporter' && selectedTransporterType) {
        try {
          await setTransporterType(loggedInUser, selectedTransporterType);
        } catch (err) {
          console.error('Failed to persist transporter type:', err);
        }
      }
    } catch (error) {
      Alert.alert('Login Failed', error instanceof Error ? error.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    const demoUser = DEMO_USERS[role];
    setEmail(demoUser.email);
    setPassword(demoUser.password);
    if (role === 'transporter') {
      // Pre-login fleet-type step: choose Individual Transporter or
      // Fleet Owner / Fleet Company before the Transporter login form.
      setShowTypeSelection(true);
      setShowRoleSelection(true);
      return;
    }
    setShowRoleSelection(false);
  };

  const handleTransporterTypeSelect = (type: TransporterType) => {
    setSelectedTransporterType(type);
  };

  const handleTransporterTypeComplete = () => {
    setShowTypeSelection(false);
    setShowRoleSelection(false);
  };

  const fillDemoCredentials = (role: UserRole) => {
    const demoUser = DEMO_USERS[role];
    setEmail(demoUser.email);
    setPassword(demoUser.password);
  };

  const getRoleColor = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return colors.roleAdmin;
      case 'customer':
        return colors.roleCustomer;
      case 'driver':
        return colors.roleDriver;
      case 'transporter':
        return colors.roleTransporter;
      default:
        return colors.primary;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {showTypeSelection ? (
        <TransporterOnboarding
          onSelect={handleTransporterTypeSelect}
          onComplete={handleTransporterTypeComplete}
          onBack={backToRoleSelection}
        />
      ) : showRoleSelection ? (
        <RoleSelectionScreen onRoleSelect={handleRoleSelect} />
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardContainer}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Header */}
            <View style={styles.header}>
              <BrandLogo size="login" showWordmark={true} />
              <Text style={[styles.tagline, { color: colors.textSecondary }]}>
                Logistics & Car Recovery
              </Text>
            </View>

            {/* Welcome Section */}
            <View style={styles.welcomeSection}>
              <Text style={[styles.welcomeTitle, { color: colors.text }]}>Welcome Back</Text>
              <Text style={[styles.welcomeSubtitle, { color: colors.textSecondary }]}>
                Sign in to your NFGT account
              </Text>
            </View>

            {/* Selected Role Display */}
            <View style={[styles.selectedRoleCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.selectedRoleContent}>
                <View style={[styles.selectedRoleIcon, { backgroundColor: `${getRoleColor(selectedRole!)}10` }]}>
                  <Icon name={ROLE_META[selectedRole!].iconName} size={24} color={getRoleColor(selectedRole!)} />
                </View>
                <View style={styles.selectedRoleInfo}>
                  <Text style={[styles.selectedRoleTitle, { color: colors.text }]}>
                    {ROLE_META[selectedRole!].title}
                  </Text>
                  <Text style={[styles.selectedRoleDescription, { color: colors.textSecondary }]}>
                    {ROLE_META[selectedRole!].description}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowRoleSelection(true)}
                  style={styles.changeRoleButton}
                >
                  <Icon name="close" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Login Form */}
            <View style={[styles.loginForm, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.formTitle, { color: colors.text }]}>
                Sign in as {ROLE_META[selectedRole!].title}
              </Text>

              <InputField
                icon="profile"
                value={email}
                onChangeText={setEmail}
                placeholder="Email or Mobile Number"
                autoCapitalize="none"
                keyboardType="default"
                error={emailError}
                onSubmitEditing={() => {}}
              />

              <View style={styles.passwordWrap}>
                <InputField
                  icon="lock"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  password
                  autoCapitalize="none"
                  autoComplete="password"
                  error={passwordError}
                  onSubmitEditing={handleLogin}
                />
              </View>

              <View style={styles.formActions}>
                <TouchableOpacity
                  style={styles.rememberMe}
                  onPress={() => setRememberMe(!rememberMe)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.checkbox, { borderColor: rememberMe ? colors.primary : colors.border, backgroundColor: rememberMe ? `${colors.primary}15` : 'transparent' }]}>
                    {rememberMe && <Icon name="check" size={12} color={colors.primary} />}
                  </View>
                  <Text style={[styles.rememberMeText, { color: colors.textSecondary }]}>
                    Remember Me
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.forgotPassword}
                  onPress={() =>
                    Alert.alert(
                      'Password Reset',
                      'Please contact your administrator or NFGT support at support@nfgt.pk to reset your password.'
                    )
                  }
                  activeOpacity={0.7}
                >
                  <Text style={[styles.forgotPasswordText, { color: colors.primary }]}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </View>

              <PrimaryButton
                title={isLoading ? 'Logging In...' : 'Login'}
                onPress={handleLogin}
                loading={isLoading}
                style={styles.signInButton}
                icon="lock"
              />

              <TouchableOpacity
                style={styles.demoButton}
                onPress={() => fillDemoCredentials(selectedRole!)}
              >
                <Icon name="info" size={16} color={colors.primary} />
                <Text style={[styles.demoButtonText, { color: colors.primary }]}>
                  Fill Demo Credentials
                </Text>
              </TouchableOpacity>

              <View style={styles.signUpSection}>
                <Text style={[styles.signUpText, { color: colors.textSecondary }]}>
                  Don't have an account?
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert(
                      'Register',
                      'New accounts are provisioned by the NFGT administrator. Please contact support@nfgt.pk to request access.'
                    )
                  }
                  activeOpacity={0.7}
                >
                  <Text style={[styles.signUpLink, { color: colors.primary }]}>
                    Register
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <View style={[styles.footerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.footerText, { color: colors.textMuted }]}>
                Professional Logistics Management
              </Text>
              <Text style={[styles.footerSubtext, { color: colors.textMuted }]}>
                New Faisalabad General Transport and Car Recovery - LLC
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 32,
  },
  logoContainer: {
    marginBottom: 16,
  },
  brandName: {
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 8,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  welcomeSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  roleSelection: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  selectedRoleCard: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 28,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  selectedRoleContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedRoleIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedRoleEmoji: {
    fontSize: 24,
  },
  selectedRoleInfo: {
    flex: 1,
    marginLeft: 12,
  },
  selectedRoleTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  selectedRoleDescription: {
    fontSize: 13,
    marginTop: 2,
  },
  changeRoleButton: {
    padding: 8,
  },
  arrowIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleCard: {
    width: (width - 64) / 2,
    borderRadius: 20,
    padding: 20,
    position: 'relative',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  roleCardContent: {
    alignItems: 'center',
  },
  roleEmojiContainer: {
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  roleEmoji: {
    fontSize: 28,
  },
  roleInfo: {
    alignItems: 'center',
    marginBottom: 12,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
    textAlign: 'center',
  },
  roleDescription: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  loginForm: {
    marginTop: 8,
    padding: 28,
    borderRadius: 24,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  formTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 24,
    textAlign: 'center',
  },
  passwordWrap: {
    position: 'relative',
  },
  eyeButton: {
    position: 'absolute',
    right: 20,
    top: 38,
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  rememberMe: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberMeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  forgotPassword: {
    marginLeft: 'auto',
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '700',
  },
  signInButton: {
    marginTop: 8,
    borderRadius: 16,
  },
  demoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginTop: 20,
    gap: 10,
  },
  demoButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  signUpSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 6,
  },
  signUpText: {
    fontSize: 14,
    fontWeight: '600',
  },
  signUpLink: {
    fontSize: 14,
    fontWeight: '700',
  },
  footer: {
    marginTop: 'auto',
    paddingTop: 32,
    alignItems: 'center',
  },
  footerLine: {
    width: 60,
    height: 4,
    borderRadius: 2,
    marginBottom: 16,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});

export default LoginScreen;