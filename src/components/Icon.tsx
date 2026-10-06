import React from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleProp, TextStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

/**
 * Transport Manager icon system.
 *
 * Semantic icon names mapped to vector glyphs (Ionicons / MaterialCommunityIcons).
 * Use these instead of emoji anywhere in the UI.
 */
export type IconName =
  // navigation
  | 'home'
  | 'home-outline'
  | 'loads'
  | 'loads-outline'
  | 'orders'
  | 'orders-outline'
  | 'fleet'
  | 'fleet-outline'
  | 'more'
  | 'more-outline'
  | 'menu'
  // entities
  | 'vehicle'
  | 'vehicle-outline'
  | 'driver'
  | 'driver-outline'
  | 'customers'
  | 'customers-outline'
  | 'transporter'
  | 'trips'
  | 'trips-outline'
  // actions
  | 'search'
  | 'filter'
  | 'sort'
  | 'add'
  | 'close'
  | 'close-circle'
  | 'delete'
  | 'edit'
  | 'eye'
  | 'eye-off'
  | 'back'
  | 'forward'
  | 'arrow-left'
  | 'arrow-right'
  | 'chevron-right'
  | 'chevron-left'
  | 'chevron-down'
  | 'chevron-up'
  | 'lock'
  | 'logout'
  // communication / misc
  | 'notifications'
  | 'notifications-outline'
  | 'settings'
  | 'settings-outline'
  | 'language'
  | 'profile'
  | 'profile-outline'
  | 'earnings'
  | 'wallet'
  | 'receipt'
  | 'expenses'
  | 'reports'
  | 'documents'
  | 'support'
  | 'ai'
  | 'admin'
  | 'company'
  | 'trending-up'
  | 'trending-down'
  | 'check-circle'
  | 'warning'
  | 'info'
  | 'time'
  | 'maintenance'
  | 'map'
  | 'mail'
  | 'phone'
  | 'moon'
  | 'sunny'
  | 'package'
  | 'location'
  | 'calendar'
  | 'route'
  | 'check'
  | 'note'
  | 'scale'
  | 'history'
  | 'camera'
  | 'star'
  | 'star-outline'
  | 'bookmark'
  | 'bookmark-outline'
  | 'speedometer'
  // additional icons for quick actions
  | 'user-plus'
  | 'driver-plus'
  | 'transporter-plus'
  | 'vehicle-plus'
  | 'load-plus'
  | 'order-plus'
  | 'tracking'
  | 'invoice'
  | 'download'
  | 'share'
  | 'tow-truck'
  | 'crane'
  | 'forklift'
  | 'quotation'
  | 'quotation-outline';

type Family = 'ion' | 'mci';

const GLYPHS: Record<IconName, [Family, string]> = {
  home: ['ion', 'home'],
  'home-outline': ['ion', 'home-outline'],
  loads: ['mci', 'package-variant-closed'],
  // NOTE: MaterialCommunityIcons has NO "package-variant-closed-outline" glyph.
  // Using it rendered a "?" on the Transporter > Loads tab. The open-box
  // "package-variant" is the correct outlined counterpart.
  'loads-outline': ['mci', 'package-variant'],
  orders: ['ion', 'clipboard'],
  'orders-outline': ['ion', 'clipboard-outline'],
  fleet: ['mci', 'truck'],
  'fleet-outline': ['mci', 'truck-outline'],
  more: ['ion', 'grid'],
  'more-outline': ['ion', 'grid-outline'],
  menu: ['ion', 'menu'],
  vehicle: ['mci', 'truck'],
  'vehicle-outline': ['mci', 'truck-outline'],
  driver: ['mci', 'steering'],
  'driver-outline': ['mci', 'steering'],
  customers: ['ion', 'people'],
  'customers-outline': ['ion', 'people-outline'],
  transporter: ['mci', 'warehouse'],
  trips: ['ion', 'map'],
  'trips-outline': ['ion', 'map-outline'],
  search: ['ion', 'search'],
  filter: ['ion', 'options-outline'],
  sort: ['ion', 'swap-vertical'],
  add: ['ion', 'add'],
  close: ['ion', 'close'],
  'close-circle': ['ion', 'close-circle'],
  delete: ['ion', 'trash-outline'],
  edit: ['ion', 'create-outline'],
  eye: ['ion', 'eye'],
  'eye-off': ['ion', 'eye-off'],
  back: ['ion', 'chevron-back'],
  forward: ['ion', 'chevron-forward'],
  'arrow-left': ['ion', 'chevron-back'],
  'arrow-right': ['ion', 'chevron-forward'],
  'chevron-right': ['ion', 'chevron-forward'],
  // RTL mirror of `chevron-right`: Ionicons' real glyph (not a rotate/scale
  // transform, which would also mirror the glyph's stroke weight).
  'chevron-left': ['ion', 'chevron-back'],
  'chevron-down': ['ion', 'chevron-down'],
  'chevron-up': ['ion', 'chevron-up'],
  lock: ['ion', 'lock-closed'],
  logout: ['ion', 'log-out-outline'],
  notifications: ['ion', 'notifications'],
  'notifications-outline': ['ion', 'notifications-outline'],
  settings: ['ion', 'settings'],
  'settings-outline': ['ion', 'settings-outline'],
  language: ['ion', 'language-outline'],
  profile: ['ion', 'person'],
  'profile-outline': ['ion', 'person-outline'],
  earnings: ['mci', 'cash-multiple'],
  wallet: ['ion', 'wallet-outline'],
  receipt: ['ion', 'receipt-outline'],
  expenses: ['ion', 'cash-outline'],
  reports: ['ion', 'stats-chart-outline'],
  documents: ['ion', 'folder-open-outline'],
  support: ['ion', 'headset-outline'],
  ai: ['mci', 'robot'],
  admin: ['mci', 'crown'],
  company: ['ion', 'business-outline'],
  'trending-up': ['ion', 'trending-up-outline'],
  'trending-down': ['ion', 'trending-down-outline'],
  'check-circle': ['ion', 'checkmark-circle'],
  warning: ['ion', 'warning'],
  info: ['ion', 'information-circle'],
  time: ['ion', 'time-outline'],
  maintenance: ['ion', 'construct-outline'],
  map: ['ion', 'map'],
  mail: ['ion', 'mail-outline'],
  phone: ['ion', 'call-outline'],
  moon: ['ion', 'moon'],
  sunny: ['ion', 'sunny'],
  package: ['ion', 'cube-outline'],
  location: ['ion', 'location-outline'],
  calendar: ['ion', 'calendar-outline'],
  // MaterialCommunityIcons spells this "routes" (plural); "route" does not
  // exist and rendered a "?".
  route: ['mci', 'routes'],
  check: ['ion', 'checkmark'],
  note: ['ion', 'document-text-outline'],
  scale: ['mci', 'scale'],
  history: ['ion', 'time'],
  camera: ['ion', 'camera-outline'],
  star: ['ion', 'star'],
  'star-outline': ['ion', 'star-outline'],
  bookmark: ['ion', 'bookmark'],
  'bookmark-outline': ['ion', 'bookmark-outline'],
  speedometer: ['mci', 'speedometer'],
  // additional quick action icons
  'user-plus': ['ion', 'person-add'],
  'driver-plus': ['mci', 'steering'],
  'transporter-plus': ['mci', 'warehouse'],
  'vehicle-plus': ['mci', 'truck'],
  'load-plus': ['mci', 'package-variant-closed'],
  'order-plus': ['ion', 'clipboard'],
  'tracking': ['ion', 'map'],
  'invoice': ['ion', 'receipt'],
  'download': ['ion', 'download-outline'],
  'share': ['ion', 'share-outline'],
  'tow-truck': ['mci', 'tow-truck'],
  crane: ['mci', 'crane'],
  forklift: ['mci', 'forklift'],
  quotation: ['ion', 'document-text'],
  'quotation-outline': ['ion', 'document-text-outline'],

};

/** Fallback glyph if a semantic name is missing entirely. */
const FALLBACK_GLYPH: [Family, string] = ['ion', 'ellipse-outline'];

/**
 * Same lookup the vector-icon component itself uses internally
 * (`Ionicons.glyphMap` / `MaterialCommunityIcons.glyphMap`). Accessing it
 * through this small helper keeps the code free of `any` while still letting
 * us verify a glyph exists before rendering it.
 */
const glyphExists = (family: Family, glyph: string): boolean => {
  const set = family === 'ion' ? Ionicons : MaterialCommunityIcons;
  const map = (set as unknown as { glyphMap?: Record<string, number> }).glyphMap;
  return !!map && Object.prototype.hasOwnProperty.call(map, glyph);
};

/**
 * Resolves a semantic icon name to a (family, glyph) pair that is guaranteed
 * to exist in the installed vector-icon set. If the semantic name is unknown,
 * or its mapped glyph is missing (a typo would otherwise render the "?"
 * placeholder glyph), we fall back to a neutral, always-present icon.
 */
const resolveGlyph = (name: IconName): [Family, string] => {
  const mapped = GLYPHS[name];
  if (mapped && glyphExists(mapped[0], mapped[1])) return mapped;
  return FALLBACK_GLYPH;
};

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

const Icon: React.FC<IconProps> = ({ name, size = 22, color, style }) => {
  const { colors } = useTheme();
  const [family, glyph] = resolveGlyph(name);

  // Ionicons / MaterialCommunityIcons glyphMap types don't unify across the two
  // libraries, so each render branch casts to its own component's glyph type;
  // glyph existence is already checked at runtime by resolveGlyph's fallback.
  if (family === 'ion') {
    return (
      <Ionicons
        name={glyph as keyof typeof Ionicons.glyphMap}
        size={size}
        color={color ?? colors.text}
        style={style}
      />
    );
  }

  return (
    <MaterialCommunityIcons
      name={glyph as keyof typeof MaterialCommunityIcons.glyphMap}
      size={size}
      color={color ?? colors.text}
      style={style}
    />
  );
};

export default Icon;