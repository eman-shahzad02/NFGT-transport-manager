import React, { useState, forwardRef } from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

interface FormInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: any;
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  inputStyle?: any;
}

const FormInput = forwardRef<TextInput, FormInputProps>(
  (
    {
      label,
      value,
      onChangeText,
      placeholder,
      secureTextEntry = false,
      keyboardType = 'default',
      error,
      helperText,
      required = false,
      disabled = false,
      multiline = false,
      numberOfLines = 1,
      autoCapitalize,
      prefix,
      suffix,
      inputStyle,
      ...rest
    },
    ref
  ) => {
    const { colors } = useTheme();
    const [isFocused, setIsFocused] = useState(false);

    const borderColor = error
      ? colors.error
      : isFocused
      ? colors.accent
      : colors.border;

    return (
      <View style={styles.container}>
        {label && (
          <Text style={[styles.label, { color: colors.text }]}>
            {label}
            {required && <Text style={{ color: colors.error }}> *</Text>}
          </Text>
        )}
        <View
          style={[
            styles.inputRow,
            {
              backgroundColor: disabled ? colors.surfaceLight : colors.surfaceLight,
              borderColor,
            },
            multiline && styles.multilineRow,
          ]}
        >
          {prefix && <View style={styles.prefix}>{prefix}</View>}
          <TextInput
            ref={ref}
            style={[
              styles.input,
              {
                color: disabled ? colors.textMuted : colors.text,
              },
              multiline && styles.multilineInput,
              inputStyle,
            ]}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            secureTextEntry={secureTextEntry}
            keyboardType={keyboardType}
            multiline={multiline}
            numberOfLines={numberOfLines}
            autoCapitalize={autoCapitalize}
            editable={!disabled}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            {...rest}
          />
          {suffix && <View style={styles.suffix}>{suffix}</View>}
        </View>
        {error && (
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        )}
        {helperText && !error && (
          <Text style={[styles.helperText, { color: colors.textMuted }]}>
            {helperText}
          </Text>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 8,
    minHeight: 50,
  },
  multilineRow: {
    alignItems: 'flex-start',
    minHeight: 100,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    height: 50,
  },
  multilineInput: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  prefix: {
    paddingLeft: 12,
  },
  suffix: {
    paddingRight: 12,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
  },
  helperText: {
    fontSize: 12,
    marginTop: 4,
  },
});

export default FormInput;