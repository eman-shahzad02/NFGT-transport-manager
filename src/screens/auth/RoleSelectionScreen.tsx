import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { ROLE_META, ROLES } from '../../constants/roles';
import { UserRole } from '../../types/user';
import Logo from '../../components/brand/Logo';
import Icon from '../../components/Icon';
import PrimaryButton from '../../components/ui/PrimaryButton';

const { width, height } = Dimensions.get('window');

interface RoleSelectionScreenProps {
  onRoleSelect: (role: UserRole) => void;
}

const RoleSelectionScreen: React.FC<RoleSelectionScreenProps> = ({ onRoleSelect }) => {
  const { colors } = useTheme();
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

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

  const handleContinue = () => {
    if (selectedRole) {
      onRoleSelect(selectedRole);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with logo */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Logo variant="full" size="lg" showWordmark={false} />
          </View>
          <Text style={[styles.brandName, { color: colors.text }]}>NFGT</Text>
          <Text style={[styles.tagline, { color: colors.textSecondary }]}>
            Logistics & Car Recovery
          </Text>
        </View>

        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <Text style={[styles.welcomeTitle, { color: colors.text }]}>Select Your Role</Text>
          <Text style={[styles.welcomeSubtitle, { color: colors.textSecondary }]}>
            Choose how you want to use the platform
          </Text>
        </View>

        {/* Role Selection Grid */}
        <View style={styles.roleGrid}>
          {ROLES.map((role) => {
            const isSelected = selectedRole === role;
            const roleColor = getRoleColor(role);
            
            return (
              <TouchableOpacity
                key={role}
                style={[
                  styles.roleCard,
                  {
                    backgroundColor: isSelected 
                      ? `${roleColor}08` 
                      : colors.surface,
                    borderColor: isSelected 
                      ? roleColor 
                      : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                  },
                ]}
                onPress={() => setSelectedRole(role)}
                activeOpacity={0.7}
              >
                <View style={styles.roleCardContent}>
                  <View style={[styles.roleIconContainer, { backgroundColor: `${roleColor}10` }]}>
                    <Icon name={ROLE_META[role].iconName} size={28} color={roleColor} />
                  </View>
                  
                  <View style={styles.roleInfo}>
                    <Text style={[styles.roleTitle, { color: colors.text }]}>
                      {ROLE_META[role].title}
                    </Text>
                    <Text
                      style={[styles.roleDescription, { color: colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {ROLE_META[role].description}
                    </Text>
                  </View>

                  {isSelected && (
                    <View style={[styles.checkBadge, { backgroundColor: roleColor }]}>
                      <Icon name="check" size={12} color="#FFFFFF" />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Continue Button */}
        <View style={styles.buttonContainer}>
          <PrimaryButton
            title="Continue"
            onPress={handleContinue}
            disabled={!selectedRole}
            style={[
              styles.continueButton,
              !selectedRole && { opacity: 0.5 }
            ]}
          />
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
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
    marginBottom: 32,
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
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'space-between',
    marginBottom: 32,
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
  roleIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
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
  buttonContainer: {
    marginTop: 16,
  },
  continueButton: {
    borderRadius: 16,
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

export default RoleSelectionScreen;
