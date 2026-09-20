import React from 'react';
import { Text, StyleSheet, TextProps, TextStyle } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

interface MoneyTextProps extends TextProps {
  amount: number;
  currency?: string;
  /** Compact mode: 1.2M instead of 1,200,000 */
  compact?: boolean;
  /** Show + prefix for positive amounts */
  showSign?: boolean;
  /** Override color. Defaults to theme text color */
  color?: string;
  size?: 'small' | 'medium' | 'large' | 'xlarge';
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
}

const MoneyText: React.FC<MoneyTextProps> = ({
  amount,
  currency = 'Rs',
  compact = false,
  showSign = false,
  color,
  size = 'medium',
  weight = 'semibold',
  style,
  ...rest
}) => {
  const { colors } = useTheme();

  const formatAmount = (n: number): string => {
    if (compact) {
      if (Math.abs(n) >= 10000000) return `${(n / 10000000).toFixed(1)}Cr`;
      if (Math.abs(n) >= 100000) return `${(n / 100000).toFixed(1)}L`;
      if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}K`;
    }
    return n.toLocaleString('en-PK');
  };

  const prefix = showSign && amount > 0 ? '+' : '';
  const formatted = `${prefix}${currency} ${formatAmount(amount)}`;

  const sizeMap = {
    small: 13,
    medium: 16,
    large: 20,
    xlarge: 26,
  };

  const weightMap: Record<NonNullable<MoneyTextProps['weight']>, TextStyle['fontWeight']> = {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  };

  return (
    <Text
      style={[
        {
          color: color || colors.text,
          fontSize: sizeMap[size],
          fontWeight: weightMap[weight],
        },
        style,
      ]}
      {...rest}
    >
      {formatted}
    </Text>
  );
};

export default MoneyText;