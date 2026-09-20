import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
  /** Label + icon colour. Defaults to white; pass a theme token for a tint (e.g. ivory). */
  textColor?: string;
}

/**
 * Filled brand button — #8B5A2B background with white text.
 * Used for primary CTAs (Login, Bid, Create Load, etc.).
 */
const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  style,
  icon,
  textColor = '#FFFFFF',
}) => {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: colors.primary },
        (disabled || loading) && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading }}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <View style={styles.buttonContent}>
          {!!icon && <Icon name={icon} size={18} color={textColor} style={styles.buttonIcon} />}
          <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: Layout.buttonRadius,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonIcon: {
    marginRight: 2,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: TypeScale.body.fontSize,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});

export default PrimaryButton;