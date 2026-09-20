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

interface OutlineButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
  /** Full width button (default true for auth flows). */
  fullWidth?: boolean;
}

/**
 * Outlined button: transparent fill, brown border, brown text.
 * Used for secondary actions (e.g. "View Details").
 */
const OutlineButton: React.FC<OutlineButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  style,
  icon,
  fullWidth = true,
}) => {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      style={[
        styles.button,
        {
          borderColor: colors.primary,
          opacity: disabled ? 0.5 : 1,
          width: fullWidth ? '100%' : undefined,
        },
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading }}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <>
            {!!icon && <Icon name={icon} size={18} color={colors.primary} style={styles.icon} />}
            <Text style={[styles.text, { color: colors.primary }]}>{title}</Text>
          </>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    borderWidth: 1.5,
    borderRadius: Layout.buttonRadius,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    marginRight: 2,
  },
  text: {
    fontSize: TypeScale.body.fontSize,
    fontWeight: '600',
  },
});

export default OutlineButton;