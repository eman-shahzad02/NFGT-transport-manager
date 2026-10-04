import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import Icon, { IconName } from '../../components/Icon';
import Logo from '../../components/brand/Logo';
import { formatCurrency } from '../../utils/currency';

/* ------------------------------------------------------------------ */
/* Shared driver-panel widgets (local to src/screens/driver)           */
/* ------------------------------------------------------------------ */

interface DriverScreenHeaderProps {
  title?: string;
  subtitle?: string;
  /** Optional trailing action (e.g. an add button). */
  rightAction?: React.ReactNode;
  /** Leading back / close control for pushed (non-tab-root) screens. */
  showBackButton?: boolean;
  onBackPress?: () => void;
  /** Modal presentations render a close (X) icon instead of the chevron. */
  isModal?: boolean;
}

export const DriverScreenHeader: React.FC<DriverScreenHeaderProps> = ({
  title,
  subtitle,
  rightAction,
  showBackButton = false,
  onBackPress,
  isModal = false,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
        // Notch / Dynamic Island safe top padding (matches transporter header).
        { paddingTop: 12 + insets.top },
      ]}
    >
      <View style={styles.headerTopRow}>
        <View style={styles.headerLeft}>
          {showBackButton && (
            <TouchableOpacity
              onPress={onBackPress}
              style={styles.backButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={isModal ? 'Close' : 'Back'}
            >
              <Icon name={isModal ? 'close' : 'back'} size={24} color={colors.text} />
            </TouchableOpacity>
          )}
          <Logo size="sm" style={styles.headerLogo} />
        </View>
        <View style={styles.headerRight}>{rightAction}</View>
      </View>
      {!!(title || subtitle) && (
        <View style={styles.headerTitleRow}>
          {!!title && (
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {title}
            </Text>
          )}
          {!!subtitle && (
            <Text
              style={[styles.headerSubtitle, { color: colors.textSecondary }]}
            >
              {subtitle}
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, actionLabel, onAction }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        {title}
      </Text>
      {actionLabel && onAction && (
        <TouchableOpacity onPress={onAction} hitSlop={{ top: 8, bottom: 8 }}>
          <Text style={[styles.sectionAction, { color: colors.accent }]}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

/**
 * Single-select chip group used for filters (day/week/month, categories…).
 *
 * `disabled` is OPTIONAL and defaults to `undefined`, so every existing caller
 * behaves exactly as before. It exists so a chip can be made visibly
 * unavailable — e.g. "Nearest first" once location permission is denied —
 * without removing it from the row (which would shift the other chips).
 *
 * `selectedKeys` is likewise optional. When supplied the group renders as a
 * MULTI-select (any listed key reads as selected) and `value` is ignored;
 * when omitted the original single-select behaviour applies.
 */
export const ChipGroup: React.FC<{
  options: readonly { key: string; label: string; disabled?: boolean }[];
  value: string;
  selectedKeys?: readonly string[];
  onChange: (key: string) => void;
}> = ({ options, value, selectedKeys, onChange }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.chipWrap}>
      {options.map(o => {
        const active = selectedKeys
          ? selectedKeys.includes(o.key)
          : o.key === value;
        const disabled = o.disabled === true;
        return (
          <TouchableOpacity
            key={o.key}
            onPress={() => {
              if (!disabled) onChange(o.key);
            }}
            disabled={disabled}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.primary : colors.surface,
                borderColor: active ? colors.primary : colors.border,
                // Muted, still legible — a disabled control should read as
                // "present but unavailable", not "hidden".
                opacity: disabled ? 0.45 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: active, disabled }}
          >
            <Text
              style={[
                styles.chipText,
                { color: active ? '#FFFFFF' : colors.textSecondary },
              ]}
            >
              {o.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

/** Icon + label + value row, the standard detail line across panels. */
export const InfoRow: React.FC<{
  iconName: IconName;
  label: string;
  value?: string | number | null;
  valueColor?: string;
}> = ({ iconName, label, value, valueColor }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Icon name={iconName} size={17} color={colors.textSecondary} />
      <Text style={[styles.infoLabel, { color: colors.text }]}>{label}</Text>
      <Text
        style={[
          styles.infoValue,
          { color: valueColor ?? colors.text },
        ]}
        numberOfLines={2}
      >
        {value !== undefined && value !== null && `${value}`.length > 0
          ? value
          : '-'}
      </Text>
    </View>
  );
};

/** Pickup → drop-off two-stop route visual. */
export const RouteLine: React.FC<{ pickup: string; delivery: string }> = ({
  pickup,
  delivery,
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.routeLine}>
      <View style={styles.stopRow}>
        <View style={styles.stopColumn}>
          <View
            style={[styles.stopDot, { backgroundColor: colors.secondary }]}
          />
          <View style={[styles.stopDash, { backgroundColor: colors.border }]} />
        </View>
        <View style={styles.stopTexts}>
          <Text style={[styles.stopText, { color: colors.text }]} numberOfLines={1}>
            {pickup}
          </Text>
          <Text style={[styles.stopSub, { color: colors.textMuted }]}>
            Pickup
          </Text>
        </View>
      </View>
      <View style={[styles.stopRow, styles.stopRowLast]}>
        <View style={styles.stopColumn}>
          <View style={[styles.stopDot, { backgroundColor: colors.error }]} />
        </View>
        <View style={styles.stopTexts}>
          <Text style={[styles.stopText, { color: colors.text }]} numberOfLines={1}>
            {delivery}
          </Text>
          <Text style={[styles.stopSub, { color: colors.textMuted }]}>
            Drop-off
          </Text>
        </View>
      </View>
    </View>
  );
};

/** Circular avatar: profile photo when available, else initials. */
export const Avatar: React.FC<{
  uri?: string | null;
  name: string;
  size?: number;
}> = ({ uri, name, size = 52 }) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primaryDark },
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>
          {initials(name)}
        </Text>
      )}
    </View>
  );
};

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('');
}

/** Money formatter shared by driver / customer / transporter widgets. */
export const formatMoney = formatCurrency;

const styles = StyleSheet.create({
  header: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogo: {},
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitleRow: {
    marginTop: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1.5,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  infoLabel: {
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    maxWidth: '55%',
    textAlign: 'right',
  },
  routeLine: {
    marginVertical: 10,
  },
  stopRow: {
    flexDirection: 'row',
    borderLeftWidth: 2,
    borderLeftColor: 'transparent',
    marginLeft: 4,
    paddingLeft: 14,
    paddingVertical: 2,
  },
  stopRowLast: {},
  stopColumn: {
    position: 'absolute',
    left: -5.5,
    top: 7,
    bottom: 7,
    alignItems: 'center',
  },
  stopDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  stopDash: {
    flex: 1,
    width: 2,
    marginTop: 2,
    borderRadius: 2,
  },
  stopTexts: {
    flex: 1,
    gap: 1,
  },
  stopText: {
    fontSize: 15,
    fontWeight: '700',
  },
  stopSub: {
    fontSize: 11.5,
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 1,
  },
});


