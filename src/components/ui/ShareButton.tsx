import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Icon from '../Icon';
import { shareToWhatsApp } from '../../utils/whatsappShare';

interface ShareButtonProps {
  /** Composed message — build it with one of the `build*ShareText` helpers. */
  text: string;
  /** Icon-only square button for header `rightAction` slots. */
  compact?: boolean;
  /** Visible label (ignored when `compact`). */
  label?: string;
  style?: object;
}

/**
 * "Share on WhatsApp" control.
 *
 * Styled after the existing share/export outline button in
 * `TransporterEarnings` so the action reads the same everywhere.
 *
 * Accessibility note: this renders a `<button>` on web, so it must NOT be
 * placed inside another pressable wrapper (that produced a nested-`<button>`
 * hydration warning). It is always a top-level control in its own row.
 */
const ShareButton: React.FC<ShareButtonProps> = ({
  text,
  compact = false,
  label = 'Share on WhatsApp',
  style,
}) => {
  const { colors } = useTheme();
  const onPress = () => {
    // Fire and forget: `shareToWhatsApp` owns its own error handling and
    // already alerts the user when nothing can handle the share.
    void shareToWhatsApp(text);
  };

  if (compact) {
    return (
      <TouchableOpacity
        onPress={onPress}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.compact, style]}
      >
        <Icon name="share" size={20} color={colors.primary} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.row, style]}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.button, { borderColor: colors.primary }]}
      >
        <Icon name="share" size={16} color={colors.primary} />
        <Text style={[styles.label, { color: colors.primary }]}>{label}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  compact: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
});

export default ShareButton;