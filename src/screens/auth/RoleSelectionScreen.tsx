import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { ROLE_META, ROLES } from '../../constants/roles';
import { UserRole } from '../../types/user';
import { BrandLogo } from '../../components/brand/Logo';
import Icon from '../../components/Icon';
import PrimaryButton from '../../components/ui/PrimaryButton';
import RoleCard from '../../components/ui/RoleCard';

interface RoleSelectionScreenProps {
  onRoleSelect: (role: UserRole) => void;
}

const RoleSelectionScreen: React.FC<RoleSelectionScreenProps> = ({ onRoleSelect }) => {
  const { colors } = useTheme();
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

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
        {/* Header */}
        <View style={styles.header}>
          <BrandLogo size="login" showWordmark={true} />
          <Text style={[styles.tagline, { color: colors.textSecondary }]}>
            Logistics & Car Recovery
          </Text>
        </View>

        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <Text style={[styles.welcomeTitle, { color: colors.text }]}>Choose Your Role</Text>
          <Text style={[styles.welcomeSubtitle, { color: colors.textSecondary }]}>
            Select how you want to continue
          </Text>
        </View>

        {/* Role Selection - single column of full-width stacked cards */}
        <View style={styles.roleList}>
          {ROLES.map((role) => {
            const isSelected = selectedRole === role;

            return (
              <RoleCard
                key={role}
                title={ROLE_META[role].title}
                description={ROLE_META[role].description}
                icon={ROLE_META[role].iconName}
                selected={isSelected}
                onPress={() => setSelectedRole(role)}
              />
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
              !selectedRole && { opacity: 0.5 },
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
  tagline: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    textAlign: 'center',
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
  roleList: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  buttonContainer: {
    marginTop: 32,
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
