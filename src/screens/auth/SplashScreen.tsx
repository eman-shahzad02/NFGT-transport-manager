import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Logo from '../../components/brand/Logo';
import { COMPANY_SHORT_NAME, COMPANY_TAGLINE, COMPANY_FULL_NAME } from '../../constants/branding';

const { width, height } = Dimensions.get('window');

const SplashScreen: React.FC = () => {
  const { colors } = useTheme();
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.8));
  const [loadingProgress, setLoadingProgress] = useState(0);

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // Simulate loading progress
    const interval = setInterval(() => {
      setLoadingProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 2;
      });
    }, 50);

    return () => clearInterval(interval);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Background elements */}
      <View style={[styles.backgroundOverlay, { backgroundColor: colors.background }]} />
      
      {/* Main content */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Logo Section */}
        <View style={styles.logoSection}>
          <View style={styles.logoContainer}>
            <Logo variant="full" size="lg" showWordmark={false} />
          </View>
          
          <Text style={[styles.brandName, { color: colors.text }]}>
            {COMPANY_SHORT_NAME}
          </Text>
          
          <Text style={[styles.tagline, { color: colors.textSecondary }]}>
            {COMPANY_TAGLINE}
          </Text>
        </View>

        {/* Company full name */}
        <View style={styles.companySection}>
          <Text style={[styles.companyName, { color: colors.textMuted }]}>
            {COMPANY_FULL_NAME}
          </Text>
        </View>

        {/* Tagline */}
        <View style={styles.taglineSection}>
          <Text style={[styles.movingForward, { color: colors.primary }]}>
            Moving Your Business Forward
          </Text>
        </View>

        {/* Premium logistics visual elements */}
        <View style={styles.visualElements}>
          <View style={[styles.visualLine, { backgroundColor: `${colors.primary}20` }]} />
          <View style={[styles.visualDot, { backgroundColor: colors.primary }]} />
          <View style={[styles.visualLine, { backgroundColor: `${colors.primary}20` }]} />
        </View>

        {/* Loading indicator */}
        <View style={styles.loadingSection}>
          <View style={styles.loadingBar}>
            <View 
              style={[
                styles.loadingProgress, 
                { 
                  width: `${loadingProgress}%`,
                  backgroundColor: colors.primary 
                }
              ]} 
            />
          </View>
          <Text style={[styles.loadingText, { color: colors.textMuted }]}>
            Safe. Reliable. On Time.
          </Text>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backgroundOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  content: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    marginBottom: 20,
  },
  brandName: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 8,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  companySection: {
    marginBottom: 32,
  },
  companyName: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  taglineSection: {
    marginBottom: 40,
  },
  movingForward: {
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 1,
    textAlign: 'center',
  },
  visualElements: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 60,
    gap: 12,
  },
  visualLine: {
    flex: 1,
    height: 2,
  },
  visualDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  loadingSection: {
    width: '100%',
    alignItems: 'center',
    marginTop: 'auto',
    marginBottom: 40,
  },
  loadingBar: {
    width: width * 0.6,
    height: 3,
    backgroundColor: 'rgba(139, 69, 19, 0.1)',
    borderRadius: 2,
    marginBottom: 16,
    overflow: 'hidden',
  },
  loadingProgress: {
    height: '100%',
    borderRadius: 2,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
});

export default SplashScreen;