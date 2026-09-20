import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, Shadows, TypeScale } from '../../theme/theme';
import Icon, { IconName } from '../Icon';

export interface KpiItem {
  icon: IconName;
  label: string;
  value: string;
}

interface KpiStripProps {
  items: KpiItem[];
  onPress?: (index: number) => void;
}

/**
 * Dark-brown KPI strip used by the Admin home.
 *
 * One wide rounded card (#5B3E22) split into equal columns by thin vertical
 * dividers. Each column shows a small icon, a muted label and a big white
 * value — exactly the reference layout.
 */
export const KpiStrip: React.FC<KpiStripProps> = ({ items, onPress }) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.strip, { backgroundColor: colors.primaryDark }, Shadows.medium]}>
      {items.map((item, index) => {
        const column = (
          <>
            <Icon name={item.icon} size={18} color="rgba(255,255,255,0.75)" />
            <Text style={styles.label} numberOfLines={1}>
              {item.label}
            </Text>
            <Text style={styles.value} numberOfLines={1}>
              {item.value}
            </Text>
          </>
        );

        return (
          <React.Fragment key={item.label}>
            {index > 0 && <View style={styles.divider} />}
            {onPress ? (
              <TouchableOpacity
                style={styles.column}
                activeOpacity={0.8}
                onPress={() => onPress(index)}
                accessibilityRole="button"
                accessibilityLabel={`${item.label}: ${item.value}`}
              >
                {column}
              </TouchableOpacity>
            ) : (
              <View style={styles.column}>{column}</View>
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginHorizontal: Layout.screenPadding,
    borderRadius: Layout.cardRadius,
    paddingVertical: 16,
  },
  column: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  divider: {
    width: StyleSheet.hairlineWidth * 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 4,
  },
  label: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: TypeScale.caption.fontSize,
    fontWeight: TypeScale.caption.fontWeight,
    textAlign: 'center',
  },
  value: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
});

export default KpiStrip;
