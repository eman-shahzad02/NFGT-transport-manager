import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, TypeScale } from '../../theme/theme';

interface SectionTitleProps {
  title: string;
  /** Optional right-aligned text action, e.g. "View all". */
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Section heading inside a screen — 16-18px semibold, with an optional
 * right-aligned brown action. Keeps every section title on the ONE screen
 * padding token.
 */
export const SectionTitle: React.FC<SectionTitleProps> = ({
  title,
  actionLabel,
  onAction,
}) => {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      {!!actionLabel && !!onAction && (
        <TouchableOpacity
          onPress={onAction}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text style={[styles.action, { color: colors.primary }]}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.screenPadding,
    marginTop: Layout.sectionGap,
    marginBottom: 10,
  },
  title: {
    fontSize: TypeScale.sectionTitle.fontSize,
    fontWeight: TypeScale.sectionTitle.fontWeight,
    flexShrink: 1,
  },
  action: {
    fontSize: TypeScale.body.fontSize,
    fontWeight: '600',
  },
});

export default SectionTitle;
