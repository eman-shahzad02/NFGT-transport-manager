import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

interface InputFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Leading outlined icon, e.g. "profile" or "lock". */
  icon?: IconName;
  /** When true the field is treated as a password: secure + eye toggle. */
  password?: boolean;
  error?: string;
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoComplete?: 'email' | 'password' | 'tel' | 'off';
  editable?: boolean;
  accessibilityLabel?: string;
  onSubmitEditing?: () => void;
}

/**
 * Reference-design rounded input: leading icon, generous 13-14px body text and
 * an optional eye toggle for password fields. Inline error message below the
 * field (no alerts).
 */
export const InputField: React.FC<InputFieldProps> = ({
  value,
  onChangeText,
  placeholder,
  icon,
  password = false,
  error,
  keyboardType = 'default',
  autoCapitalize,
  autoComplete,
  editable = true,
  accessibilityLabel,
  onSubmitEditing,
}) => {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(password);

  const borderColor = error
    ? colors.error
    : focused
      ? colors.primary
      : colors.border;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.row,
          { backgroundColor: colors.surfaceLight, borderColor },
        ]}
      >
        {!!icon && (
          <View style={styles.leading}>
            <Icon name={icon} size={19} color={colors.textSecondary} />
          </View>
        )}
        <TextInput
          style={[styles.input, { color: colors.text }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={hidden}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={accessibilityLabel ?? placeholder}
        />
        {password && (
          <TouchableOpacity
            onPress={() => setHidden((prev) => !prev)}
            style={styles.eye}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Icon
              name={hidden ? 'eye-off' : 'eye'}
              size={19}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        )}
      </View>
      {!!error && (
        <Text style={[styles.error, { color: colors.error }]}>{error}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: Layout.inputRadius,
    minHeight: 50,
  },
  leading: {
    paddingLeft: 14,
  },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: TypeScale.bodyLarge.fontSize,
    minHeight: 48,
  },
  eye: {
    paddingRight: 14,
  },
  error: {
    marginTop: 5,
    fontSize: TypeScale.caption.fontSize,
    fontWeight: '600',
  },
});

export default InputField;
