import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterType } from '../../types/user';
import Logo from '../../components/brand/Logo';
import Icon from '../../components/Icon';
import { Shadows } from '../../theme/theme';
import FleetArtwork, { FleetArtVariant } from '../../components/illustrations/FleetArtwork';

/**
 * Transporter onboarding — operating type selection ("How do you operate?").
 *
 * "YOUR JOURNEY STARTS HERE": every transporter picks between running a
 * business fleet (Multiple Fleet) or operating a single truck (Single Fleet).
 * The choice drives the whole panel (bottom navigation, home quick actions,
 * fleet vs my-truck screens).
 *
 * UX note: the two choices render as COMPACT side-by-side visual cards —
 * NFGT vector artwork on top, title + one-line description below, no feature
 * lists. The whole card is the tap target; selection is shown with the NFGT
 * golden accent border plus a circular check indicator. Content is centered
 * into a phone-sized column so it never stretches into a desktop-wide form.
 * Only the presentation lives here — type mapping, persistence and navigation
 * stay owned by the caller / TransporterNavigator and are intentionally
 * untouched.
 */

/**
 * Persisted owner-variant keys. These values are written by
 * transporterTypeService (AsyncStorage, per user) and read back by the
 * TransporterNavigator gate — DO NOT rename them.
 */
type FleetType = TransporterType;

interface FleetOptionDef {
  key: FleetType;
  title: string;
  subtitle: string;
  description: string;
  /** Vector illustration variant rendered inside the card. */
  art: FleetArtVariant;
}

const FLEET_OPTIONS: FleetOptionDef[] = [
  {
    key: 'individual',
    title: 'Individual / Single Fleet',
    subtitle: 'Owner Operator',
    description: 'For individuals managing their own truck.',
    art: 'single',
  },
  {
    key: 'fleet',
    title: 'Fleet Owner / Multiple Fleet',
    subtitle: 'Fleet Company',
    description: 'For companies managing multiple trucks.',
    art: 'fleet',
  },
];

/** Mobile-first onboarding width — content stays phone-sized on web/tablet. */
const CONTENT_MAX_WIDTH = 520;
const HORIZONTAL_PADDING = 20;
/** Gap between the two side-by-side cards. */
const CARD_GAP = 12;
/** Cards never grow beyond this, even on wide web/tablet screens. */
const CARD_MAX_WIDTH = 190;

const TransporterOnboarding: React.FC<{
  /** Called with the chosen type; the navigator swaps to the tab layout. */
  onSelect: (type: TransporterType) => Promise<void> | void;
  /**
   * When provided, the screen is embedded in the pre-login flow and the
   * caller owns post-selection navigation (the chosen type is persisted by the
   * caller and restored by the TransporterNavigator gate). When omitted, the
   * screen resets to TransporterTabs itself (existing in-navigator behaviour).
   */
  onComplete?: (type: TransporterType) => void;
  /** Render a back affordance (pre-login embedding only). */
  onBack?: () => void;
}> = ({ onSelect, onComplete, onBack }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { width: windowWidth } = useWindowDimensions();
  const [selected, setSelected] = useState<TransporterType | null>(null);
  const [saving, setSaving] = useState(false);

  // Compact side-by-side card sizing: ~45-48% of a phone's width, capped so
  // cards never balloon on wide screens; stack only on genuinely narrow ones.
  const contentWidth = Math.min(windowWidth, CONTENT_MAX_WIDTH) - HORIZONTAL_PADDING * 2;
  const stacked = contentWidth < 280;
  const cardWidth = stacked
    ? Math.min(contentWidth, 260)
    : Math.min((contentWidth - CARD_GAP) / 2, CARD_MAX_WIDTH);
  const artSize = Math.round(Math.min(Math.max(cardWidth * 0.6, 100), 124));

  const handleContinue = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      await onSelect(selected);
      if (onComplete) {
        onComplete(selected);
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'TransporterTabs' }] });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top app area */}
        <View style={styles.header}>
          {onBack && (
            <Pressable
              style={({ pressed }) => [
                styles.backButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && styles.backButtonPressed,
              ]}
              onPress={onBack}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Back to panel selection"
            >
              <Icon name="back" size={18} color={colors.textSecondary} />
            </Pressable>
          )}
          <Logo size="md" />
        </View>

        {/* Title block — compact */}
        <View style={styles.titleBlock}>
          <Text style={[styles.eyebrow, { color: colors.accent }]}>Transporter Setup</Text>
          <Text style={[styles.title, { color: colors.text }]}>How do you operate?</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Choose the option that best matches your transport business.
          </Text>
          <View style={styles.progressRow} accessibilityLabel="Step 1 of 3">
            <View style={[styles.progressDot, { backgroundColor: colors.accent }]} />
            <View style={[styles.progressDash, { backgroundColor: colors.border }]} />
            <View
              style={[styles.progressDot, styles.progressDotIdle, { borderColor: colors.border }]}
            />
            <View style={[styles.progressDash, { backgroundColor: colors.border }]} />
            <View
              style={[styles.progressDot, styles.progressDotIdle, { borderColor: colors.border }]}
            />
            <Text style={[styles.stepText, { color: colors.textMuted }]}>Step 1 of 3</Text>
          </View>
        </View>

        {/* Compact operating type cards — side-by-side on phones */}
        <View style={[styles.cardsRow, stacked && styles.cardsStacked, { gap: CARD_GAP }]}>
          {FLEET_OPTIONS.map(option => {
            const active = selected === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setSelected(option.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${option.title} - ${option.subtitle}`}
                accessibilityHint="Double tap to select this operating type"
                style={({ pressed }) => [
                  styles.card,
                  { width: cardWidth },
                  active
                    ? [
                        { ...Shadows.medium, shadowColor: colors.accent },
                        {
                          backgroundColor: colors.surfaceLight,
                          borderColor: colors.accent,
                          borderWidth: 2,
                        },
                      ]
                    : [
                        Shadows.small,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          borderWidth: 1,
                        },
                      ],
                  pressed && styles.cardPressed,
                ]}
              >
                {active && (
                  <View style={[styles.checkBadge, { backgroundColor: colors.accent }]}>
                    <Icon name="check" size={12} color="#FFFFFF" />
                  </View>
                )}
                <FleetArtwork variant={option.art} size={artSize} />
                <Text style={[styles.cardTitle, { color: colors.text }]}>{option.title}</Text>
                <Text
                  style={[
                    styles.cardSubtitle,
                    { color: active ? colors.accent : colors.textMuted },
                  ]}
                >
                  {option.subtitle}
                </Text>
                <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
                  {option.description}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {/* Compact bottom CTA section */}
        <View style={styles.ctaArea}>
          <Pressable
            onPress={handleContinue}
            disabled={!selected || saving}
            accessibilityRole="button"
            accessibilityState={{ disabled: !selected || saving }}
            accessibilityLabel={
              selected
                ? `Continue with ${selected === 'individual' ? 'Single Fleet' : 'Multiple Fleet'}`
                : 'Select an operating type to continue'
            }
            style={({ pressed }) => [
              styles.cta,
              {
                backgroundColor: colors.primary,
                opacity: !selected || saving ? 0.5 : pressed ? 0.9 : 1,
              },
            ]}
          >
            {saving ? (
              <>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text style={styles.ctaText}>Setting up...</Text>
              </>
            ) : (
              <>
                <Text style={styles.ctaText}>Continue</Text>
                <Icon name="arrow-right" size={18} color="#FFFFFF" />
              </>
            )}
          </Pressable>
          <View style={styles.helperRow}>
            <Icon name="info" size={12} color={colors.textMuted} />
            <Text style={[styles.helperText, { color: colors.textMuted }]}>
              You can update this later in Settings.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Centered phone-width column — prevents full-desktop stretch on Expo Web.
  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 12,
  },
  header: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    marginBottom: 14,
  },
  backButton: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    opacity: 0.7,
  },
  titleBlock: {
    alignItems: 'center',
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 32,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 19,
    marginTop: 6,
    textAlign: 'center',
    maxWidth: 320,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  progressDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  progressDotIdle: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
  },
  progressDash: {
    width: 12,
    height: 2,
    borderRadius: 1,
    marginHorizontal: 3,
  },
  stepText: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.3,
    marginLeft: 8,
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'stretch',
  },
  cardsStacked: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  card: {
    borderRadius: 18,
    paddingTop: 18,
    paddingHorizontal: 12,
    paddingBottom: 16,
    alignItems: 'center',
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
  },
  checkBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 14,
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginTop: 3,
    textAlign: 'center',
  },
  cardDesc: {
    fontSize: 11.5,
    lineHeight: 15.5,
    marginTop: 8,
    textAlign: 'center',
  },
  ctaArea: {
    marginTop: 20,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 54,
    borderRadius: 15,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 10,
  },
  helperText: {
    fontSize: 11,
    lineHeight: 14,
  },
});

export default TransporterOnboarding;
