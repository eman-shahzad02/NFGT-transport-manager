import React from 'react';
import { TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import Icon, { IconName } from '../Icon';

interface FabProps {
  icon?: IconName;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Bottom offset from screen bottom. Default 24 */
  bottomOffset?: number;
  /** Right offset from screen right. Default 20 */
  rightOffset?: number;
  size?: number;
}

const Fab: React.FC<FabProps> = ({
  icon = 'add',
  onPress,
  accessibilityLabel,
  disabled = false,
  bottomOffset = 24,
  rightOffset = 20,
  size = 56,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <TouchableOpacity
      style={[
        styles.fab,
        {
          backgroundColor: disabled ? colors.textMuted : colors.accent,
          width: size,
          height: size,
          borderRadius: size / 2,
          bottom: bottomOffset + insets.bottom,
          right: rightOffset,
        },
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <Icon name={icon} size={26} color="#FFFFFF" />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
});

export default Fab;