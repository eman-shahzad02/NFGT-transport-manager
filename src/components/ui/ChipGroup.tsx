import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

export interface ChipItem {
  label: string;
  value: string;
  count?: number;
}

interface ChipGroupProps {
  items: ChipItem[];
  /** Currently selected value(s). */
  selectedValues: string[];
  /** Called with the new set of selected values when a chip is pressed. */
  onChange: (values: string[]) => void;
  /** When false (default) only one chip can be selected at a time. */
  multiSelect?: boolean;
  style?: any;
}

const ChipGroup: React.FC<ChipGroupProps> = ({
  items,
  selectedValues,
  onChange,
  multiSelect = false,
  style,
}) => {
  const { colors } = useTheme();

  const isSelected = (value: string) => selectedValues.includes(value);

  const handlePress = (value: string) => {
    if (multiSelect) {
      const newValues = isSelected(value)
        ? selectedValues.filter((v) => v !== value)
        : [...selectedValues, value];
      onChange(newValues);
    } else {
      onChange([value]);
    }
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
      style={style}
    >
      {items.map((item) => {
        const active = isSelected(item.value);
        return (
          <TouchableOpacity
            key={item.value}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.primary : colors.surface,
                borderColor: active ? colors.primary : colors.border,
              },
            ]}
            onPress={() => handlePress(item.value)}
            activeOpacity={0.7}
            accessibilityLabel={item.label}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.chipText,
                { color: active ? '#FFFFFF' : colors.text },
              ]}
            >
              {item.label}
              {item.count !== undefined && ` (${item.count})`}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
});

export default ChipGroup;