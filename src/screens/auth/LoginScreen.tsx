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
  BackHandler,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { letterSpacingFor } from '../../i18n';
import { ROLE_META, DEMO_USERS } from '../../constants/roles';
import { TransporterType, UserRole } from '../../types/user';
import { setTransporterType } from '../../services/transporterTypeService';
import { BrandLogo } from '../../components/brand/Logo';
import Icon from '../../components/Icon';
import InputField from '../../components/ui/InputField';
import PrimaryButton from '../../components/ui/PrimaryButton';
import RoleSelectionScreen from './RoleSelectionScreen';
import TransporterOnboarding from '../transporter/TransporterOnboarding';

const LoginScreen: React.FC = () => {
  const [showRoleSelection, setShowRoleSelection] = useState(true);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showTypeSelection, setShowTypeSelection] = useState(false);
  const [selectedTransporterType, setSelectedTransporterType] = useState<TransporterType | null>(null);

  const { login } = useAuth();
  const { colors } = useTheme();
  const { t, language } = useLanguage();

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

  const validate = (): boolean => {
    let valid = true;
    if (!email.trim()) {
      setEmailError(t('login.emailRequired'));
      valid = false;
    } else {
      setEmailError('');
    }
    if (!password) {
      setPasswordError(t('login.passwordRequired'));
      valid = false;
    } else {
      setPasswordError('');
    }
    return valid;
  };

  const handleLogin = async () => {
    if (!selectedRole) {
      Alert.alert(t('login.roleRequired.title'), t('login.roleRequired.message'));
      return;
    }
    if (!validate()) return;

    setIsLoading(true);
    try {
      const loggedInUser = await login(email, password, selectedRole);
      if (selectedRole === 'transporter' && selectedTransporterType) {
        try {
          await setTransporterType(loggedInUser, selectedTransporterType);
        } catch (err) {
          console.error('Failed to persist transporter type:', err);
        }
      }
    } catch (error) {
      Alert.alert(t('login.failed.title'), error instanceof Error ? error.message : t('login.failed.message'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    const demoUser = DEMO_USERS[role];
    setEmail(demoUser.email);
    setPassword(demoUser.password);
    setEmailError('');
    setPasswordError('');
    if (role === 'transporter') {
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
    setEmailError('');
    setPasswordError('');
  };

  const getRoleColor = (role: UserRole) => {
    switch (role) {
      case 'admin': return colors.roleAdmin;
      case 'customer': return colors.roleCustomer;
      case 'driver': return colors.roleDriver;
      case 'transporter': return colors.roleTransporter;
      default: return colors.primary;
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
              <BrandLogo size="login" showWordmark={true} orientation="stack" />
              <Text
                style={[
                  styles.tagline,
                  {
                    color: colors.textSecondary,
                    letterSpacing: letterSpacingFor(language, 2),
                  },
                ]}
              >
                {t('app.tagline')}
              </Text>
            </View>

            {/* Welcome */}
            <View style={styles.welcomeSection}>
              <Text style={[styles.welcomeTitle, { color: colors.text }]}>
                {t('login.title')}
              </Text>
              <Text style={[styles.welcomeSubtitle, { color: colors.textSecondary }]}>
                {t('login.subtitle')}
              </Text>
            </View>

            {/* Selected role summary */}
            {selectedRole && (
              <View
                style={[
                  styles.selectedRoleCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.selectedRoleContent}>
                  <View style={[styles.selectedRoleIcon, { backgroundColor: colors.surfaceLight }]}>
                    <Icon
                      name={ROLE_META[selectedRole].iconName}
                      size={24}
                      color={getRoleColor(selectedRole)}
                    />
                  </View>
                  <View style={styles.selectedRoleInfo}>
                    <Text style={[styles.selectedRoleTitle, { color: colors.text }]}>
                      {t(`role.${selectedRole}`)}
                    </Text>
                    <Text style={[styles.selectedRoleDescription, { color: colors.textSecondary }]}>
                      {t(`role.${selectedRole}.desc`)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.changeRoleButton}
                    onPress={backToRoleSelection}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={t('login.changeRole')}
                  >
                    <Icon name="close" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Login form */}
            <View
              style={[
                styles.loginForm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.formTitle, { color: colors.text }]}>{t('login.signIn')}</Text>

              <InputField
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (emailError) setEmailError('');
                }}
                placeholder={t('login.email')}
                icon="profile"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                error={emailError}
              />

              <InputField
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (passwordError) setPasswordError('');
                }}
                placeholder={t('login.password')}
                icon="lock"
                password
                autoComplete="password"
                error={passwordError}
                onSubmitEditing={handleLogin}
              />

              {/* Remember me + forgot password */}
              <View style={styles.formActions}>
                <TouchableOpacity
                  style={styles.rememberMe}
                  onPress={() => setRememberMe(!rememberMe)}
                  activeOpacity={0.7}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: rememberMe }}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: rememberMe ? colors.primary : colors.border,
                        backgroundColor: rememberMe ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    {rememberMe && <Icon name="check" size={14} color="#FFFFFF" />}
                  </View>
                  <Text style={[styles.rememberMeText, { color: colors.textSecondary }]}>
                    {t('login.rememberMe')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    Alert.alert(
                      t('login.forgot.title'),
                      t('login.forgot.message')
                    )
                  }
                  activeOpacity={0.7}
                >
                  <Text style={[styles.forgotPasswordText, { color: colors.primary }]}>
                    {t('login.forgotPassword')}
                  </Text>
                </TouchableOpacity>
              </View>

              <PrimaryButton
                title={t('login.signIn')}
                onPress={handleLogin}
                loading={isLoading}
                disabled={isLoading}
                style={styles.signInButton}
              />

              {/* Demo credentials + register */}
              <TouchableOpacity
                style={styles.demoButton}
                onPress={() => {
                  if (selectedRole) fillDemoCredentials(selectedRole);
                }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('login.demoCredentials')}
              >
                <Icon name="info" size={18} color={colors.primary} />
                <Text style={[styles.demoButtonText, { color: colors.primary }]}>
                  {t('login.demoCredentials')}
                </Text>
              </TouchableOpacity>

              <View style={styles.signUpSection}>
                <Text style={[styles.signUpText, { color: colors.textSecondary }]}>
                  {t('login.noAccount')}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert(
                      t('login.register'),
                      t('login.register.message')
                    )
                  }
                  activeOpacity={0.7}
                >
                  <Text style={[styles.signUpLink, { color: colors.primary }]}>{t('login.register')}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <View style={[styles.footerLine, { backgroundColor: colors.border }]} />
              <Text
                style={[
                  styles.footerText,
                  { color: colors.textMuted, letterSpacing: letterSpacingFor(language, 1) },
                ]}
              >
                {t('app.description')}
              </Text>
              <Text
                style={[
                  styles.footerSubtext,
                  { color: colors.textMuted, letterSpacing: letterSpacingFor(language, 0.5) },
                ]}
              >
                {t('company.fullName')}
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
  tagline: {
    fontSize: 12,
    fontWeight: '700',
    // letterSpacing is supplied inline as letterSpacingFor(language, 2).
    marginTop: 8,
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
  selectedRoleCard: {
    marginBottom: 20,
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
  selectedRoleInfo: {
    flex: 1,
    // Logical spacing: this sits to the right of the icon tile in LTR and to
    // its left in RTL (the row's flexDirection flips with the layout).
    marginStart: 12,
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
  loginForm: {
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
  },
  formTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 20,
    textAlign: 'center',
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  rememberMe: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberMeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '700',
  },
  signInButton: {
    marginTop: 4,
  },
  demoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    marginTop: 8,
    gap: 8,
  },
  demoButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  signUpSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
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
    // letterSpacing is supplied inline as letterSpacingFor(language, 1).
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 10,
    fontWeight: '600',
    // letterSpacing is supplied inline as letterSpacingFor(language, 0.5).
    textAlign: 'center',
  },
});

export default LoginScreen;
