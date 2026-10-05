import React, { useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  SUPPORTED_LANGUAGES,
  TRANSLATION_STATUS_LABEL,
  translationCoverage,
  type Language,
} from '../../i18n';
import ScreenHeader from '../../components/ui/ScreenHeader';
import { Layout, Shadows, TypeScale } from '../../theme/theme';

/**
 * Dedicated Language selector.
 *
 * Layout (matching the `RoleCard` / `ListItemCard` convention already used
 * by the role picker and every More hub in the app):
 *   - one full-width card per language, stacked in a single vertical list
 *   - flag + native name + English name on the left
 *   - radio indicator on the right (ring + filled dot, not a check icon)
 *   - selected card gets a 2px primary border, like `RoleCard`
 *
 * The native name is ALWAYS the primary line (عربي, اردو, हिंदी, বাংলা …) so a
 * user who cannot read English can still find their language. The English
 * name is a muted secondary line, never a transliteration substitute.
 *
 * Languages that are not yet translated carry a small muted "Coming soon"
 * tag. They stay fully selectable: `t()` falls back to English, so the app
 * is never blank or broken in them.
 */
const LanguageScreen: React.FC<any> = ({ navigation }) => {
  const { colors } = useTheme();
  const { language, setLanguage } = useLanguage();

  const select = useCallback(
    (code: Language) => {
      // No-op when re-tapping the active language: avoids a pointless write
      // and a re-render of every t() consumer.
      if (code === language) return;
      setLanguage(code);
    },
    [language, setLanguage]
  );

  const renderRow = (lang: (typeof SUPPORTED_LANGUAGES)[number]) => {
    const selected = lang.code === language;
    const isComingSoon = lang.translationStatus === 'coming-soon';

    return (
      <TouchableOpacity
        key={lang.code}
        onPress={() => select(lang.code)}
        activeOpacity={0.8}
        accessibilityRole="radio"
        accessibilityState={{ selected, checked: selected }}
        accessibilityLabel={`${lang.englishName}, ${lang.nativeName}`}
        style={[
          styles.row,
          Shadows.soft,
          {
            backgroundColor: selected ? colors.selectedCard : colors.surface,
            borderColor: selected ? colors.primary : colors.border,
            borderWidth: selected ? 2 : 1,
          },
        ]}
      >
        <Text style={styles.flag}>{lang.flag}</Text>

        <View style={styles.texts}>
          {/* Native name is the primary line, always. */}
          <Text
            style={[styles.nativeName, { color: colors.text }]}
            numberOfLines={1}
          >
            {lang.nativeName}
          </Text>
          <View style={styles.metaRow}>
            <Text
              style={[styles.englishName, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {lang.englishName}
            </Text>
            {isComingSoon && (
              <View
                style={[styles.badge, { backgroundColor: colors.chipBackground }]}
              >
                <Text style={[styles.badgeText, { color: colors.chipText }]}>
                  {TRANSLATION_STATUS_LABEL[lang.translationStatus]}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Radio indicator: hollow ring, filled when selected. */}
        <View
          style={[
            styles.radio,
            { borderColor: selected ? colors.primary : colors.border },
          ]}
        >
          {selected && (
            <View
              style={[styles.radioDot, { backgroundColor: colors.primary }]}
            />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Language"
        subtitle="Choose your app language"
        showBackButton
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {SUPPORTED_LANGUAGES.map(renderRow)}

        <Text style={[styles.footnote, { color: colors.textMuted }]}>
          English, Arabic, Urdu and Hindi are fully translated. The remaining
          languages currently show English text until their translations are
          completed.
        </Text>

        <Text style={[styles.coverage, { color: colors.textMuted }]}>
          {SUPPORTED_LANGUAGES.map(
            (l) => `${l.code.toUpperCase()} ${translationCoverage(l.code)}%`
          ).join('  ·  ')}
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingTop: 12, paddingBottom: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: Layout.screenPadding,
    marginBottom: 10,
    padding: 14,
    borderRadius: Layout.cardRadius,
  },
  flag: { fontSize: 26 },
  texts: { flex: 1, gap: 3 },
  nativeName: { fontSize: TypeScale.bodyLarge.fontSize, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  englishName: { fontSize: TypeScale.caption.fontSize, flexShrink: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  badgeText: { fontSize: 10.5, fontWeight: '700' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  footnote: {
    fontSize: 12.5,
    lineHeight: 18,
    marginHorizontal: Layout.screenPadding,
    marginTop: 10,
  },
  coverage: {
    fontSize: 11,
    marginHorizontal: Layout.screenPadding,
    marginTop: 10,
  },
});

export default LanguageScreen;
