import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterType } from '../../types/user';
import { BrandLogo } from '../../components/brand/Logo';
import Icon from '../../components/Icon';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { COMPANY_SHORT_NAME, COMPANY_TAGLINE } from '../../constants/branding';
import TruckArtwork, { TruckFleetArtwork } from '../../components/illustrations/TruckArtwork';
import { Layout, Typography } from '../../theme/theme';

/**
 * Transporter onboarding — transporter type selection.
 *
 * The approved "brand sheet" design: a quiet beige top area with the NFGT
 * emblem, wordmark and tagline, then an ivory bottom sheet that fills the rest
 * of the screen. The sheet holds ONLY a compact header row, the "Are you
 * a..." prompt, two equal side-by-side role cards (flat truck artwork drawn
 * straight onto the card — no panel, no chips, no radio circles) and a
 * bottom-pinned Continue button that is never dimmed. Tapping Continue without
 * a choice shows a small inline "Select a role to continue" message instead.
 *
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
  description: string;
  /** Truck illustration drawn on the card: one truck or a three-truck trio. */
  art: 'single' | 'trio';
}

const FLEET_OPTIONS: FleetOptionDef[] = [
  {
    key: 'individual',
    title: 'Individual / Single Fleet',
    description: 'One truck. You can drive it yourself.',
    art: 'single',
  },
  {
    key: 'fleet',
    title: 'Fleet Owner / Multiple Fleet',
    description: 'Multiple trucks and drivers.',
    art: 'trio',
  },
];

/** Gap between the two side-by-side cards. */
const CARD_GAP = 10;
/** Horizontal card padding — the truck artwork must fit inside it. */
const CARD_PADDING_X = 8;
/** Illustration height — ~70px, squeezed only on genuinely narrow cards. */
const ART_MAX_HEIGHT = 70;
const ART_MIN_HEIGHT = 56;
/** Truck drawing aspect (viewBox 0 0 130 62) used to fit narrow cards. */
const TRUCK_ASPECT = 62 / 130;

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
  const [showHint, setShowHint] = useState(false);

  // Truck artwork height: ~70px, squeezed only when a narrow card could not
  // fit the 130-unit-wide drawing without clipping.
  const containerWidth = Math.min(windowWidth, Layout.contentMaxWidth);
  const cardInnerWidth =
    (containerWidth - Layout.screenPadding * 2 - CARD_GAP) / 2 - CARD_PADDING_X * 2;
  const artHeight = Math.min(
    ART_MAX_HEIGHT,
    Math.max(ART_MIN_HEIGHT, Math.round(cardInnerWidth * TRUCK_ASPECT))
  );

  const handleContinue = async () => {
    if (saving) return;
    if (!selected) {
      // The button never looks faded/disabled — tapping it without a choice
      // just asks for one with a small inline message.
      setShowHint(true);
      return;
    }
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
      {/* Brand area — beige, centred, quiet. */}
      <View style={styles.brandArea}>
        {/* Full NFGT emblem via the one shared logo component. */}
        <BrandLogo size="header" showWordmark={false} />
        <Text style={[styles.brandName, { color: colors.primaryDark }]}>
          {COMPANY_SHORT_NAME}
        </Text>
        <Text style={[styles.brandTagline, { color: colors.textSecondary }]}>
          {COMPANY_TAGLINE}
        </Text>
      </View>

      {/* Bottom sheet — ivory, fills the rest of the screen. */}
      <View
        style={[
          styles.sheet,
          { backgroundColor: colors.surface, paddingBottom: 16 + insets.bottom },
        ]}
      >
        <View style={styles.sheetHeader}>
          {!!onBack && (
            <Pressable
              onPress={onBack}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Back to panel selection"
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Icon name="back" size={20} color={colors.primaryDark} />
            </Pressable>
          )}
          <Text style={[styles.sheetTitle, { color: colors.primaryDark }]}>
            Transporter setup
          </Text>
        </View>

        {/* Prompt: muted lead-in + strong question. */}
        <Text style={styles.prompt}>
          <Text style={{ color: colors.textSecondary }}>Select role, </Text>
          <Text style={[styles.promptStrong, { color: colors.primaryDark }]}>Are you a...</Text>
        </Text>

        {/* Two equal role cards — flat trucks drawn directly on the card. */}
        <View style={styles.cardsRow}>
          {FLEET_OPTIONS.map(option => {
            const active = selected === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => {
                  setSelected(option.key);
                  setShowHint(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${option.title}. ${option.description}`}
                accessibilityHint="Double tap to select this transporter type"
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.cardPressed,
                  {
                    backgroundColor: active ? colors.selectedCard : colors.surfaceLight,
                    borderColor: active ? colors.primary : colors.border,
                    borderWidth: active ? 2 : 1,
                  },
                ]}
              >
                {option.art === 'single' ? (
                  <TruckArtwork cabColor={colors.primary} height={artHeight} />
                ) : (
                  <TruckFleetArtwork height={artHeight} />
                )}
                <Text numberOfLines={2} style={[styles.cardTitle, { color: colors.text }]}>
                  {option.title}
                </Text>
                <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
                  {option.description}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Empty space — the Continue button stays pinned to the sheet bottom. */}
        <View style={styles.spacer} />

        {showHint && !selected && (
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            Select a role to continue
          </Text>
        )}

        {/* Always solid — never dimmed; no choice → inline hint instead. */}
        <PrimaryButton
          title="Continue"
          icon="arrow-right"
          onPress={handleContinue}
          textColor={colors.surface}
          style={styles.cta}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Brand area — generous air, everything centred.
  brandArea: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 22,
  },
  brandName: {
    fontSize: 20,
    fontWeight: Typography.fontWeight.medium,
    marginTop: 10,
  },
  brandTagline: {
    fontSize: 11,
    letterSpacing: 1,
    marginTop: 4,
  },
  // Bottom sheet — ivory, fills the rest of the screen.
  sheet: {
    flex: 1,
    borderTopLeftRadius: Layout.sheetRadius,
    borderTopRightRadius: Layout.sheetRadius,
    paddingHorizontal: Layout.screenPadding,
    paddingTop: 18,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 32,
    height: 32,
    marginLeft: -8,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  prompt: {
    marginTop: 26,
    fontSize: 13,
    lineHeight: 18,
  },
  promptStrong: {
    fontWeight: Typography.fontWeight.medium,
  },
  // Two equal cards, 10px apart, 14px under the prompt.
  cardsRow: {
    flexDirection: 'row',
    gap: CARD_GAP,
    marginTop: 14,
  },
  card: {
    flex: 1,
    borderRadius: Layout.cardRadius,
    paddingVertical: 14,
    paddingHorizontal: CARD_PADDING_X,
    alignItems: 'center',
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
  },
  // Title may wrap to 2 lines; identical min-height keeps both cards aligned.
  cardTitle: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 19,
    minHeight: 38,
    fontWeight: Typography.fontWeight.medium,
    textAlign: 'center',
  },
  cardDesc: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
  // Empty space — pushes the button to the bottom of the sheet.
  spacer: {
    flex: 1,
    minHeight: 16,
  },
  hint: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    marginBottom: 8,
  },
  cta: {
    width: '100%',
  },
});

export default TransporterOnboarding;
