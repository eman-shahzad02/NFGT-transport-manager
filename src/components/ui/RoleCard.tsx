import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Layout, Shadows, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

interface RoleCardProps {
  title: string;
  description: string;
  icon: IconName;
  selected?: boolean;
  onPress: () => void;
}

/**
 * Full-width role card for the "Choose Your Role" screen.
 *
 * Reference layout: deep-brown rounded-square icon tile (white icon) on the
 * left, bold title + muted description in the middle, chevron on the right.
 * Stacked in a single column — never a 2x2 grid with centred icons.
 */
export const RoleCard: React.FC<RoleCardProps> = ({
  title,
  description,
  icon,
  selected = false,
  onPress,
}) => {
  const { colors } = useTheme();
  const { isRTL } = useLanguage();

  return (
    <TouchableOpacity
      style={[
        styles.card,
        Shadows.soft,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: selected ? 2 : 1,
        },
      ]}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${description}`}
    >
      <View style={[styles.iconTile, { backgroundColor: colors.roleTile }]}>
        <Icon name={icon} size={22} color="#FFFFFF" />
      </View>

      <View style={styles.texts}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[styles.description, { color: colors.textSecondary }]} numberOfLines={3}>
          {description}
        </Text>
      </View>

      {selected ? (
        <Icon name="check-circle" size={22} color={colors.primary} />
      ) : (
        // The card is a forward affordance: the chevron must point INTO the
        // card's reading direction, i.e. right in LTR and left in RTL.
        <Icon
          name={isRTL ? 'chevron-left' : 'chevron-right'}
          size={20}
          color={colors.textMuted}
        />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: Layout.screenPadding,
    marginBottom: 12,
    padding: 14,
    borderRadius: Layout.cardRadius,
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: Layout.iconTileRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: TypeScale.bodyLarge.fontSize,
    fontWeight: '700',
  },
  description: {
    fontSize: TypeScale.caption.fontSize,
    lineHeight: 17,
  },
});

export default RoleCard;
