import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import Icon from '../Icon';
import { EDDStatus } from '../../utils/eta';

interface MapRouteViewProps {
  fromCity: string;
  toCity: string;
  /** 0-100 completion of the route (drives the truck marker). */
  progressPct: number;
  distanceKm?: number | null;
  startedAtIso?: string | null;
  etaText?: string | null;
  /** On Time / Delayed / Early / Scheduled pill beside the EDD (optional). */
  eddStatus?: EDDStatus | null;
  /** Latest GPS fix captured by driver-panel check-ins, when available. */
  lastCoords?: { lat: number; lng: number } | null;
}

function formatDuration(fromIso?: string | null): string {
  if (!fromIso) return '-';
  const start = new Date(fromIso).getTime();
  if (isNaN(start)) return '-';
  const mins = Math.max(0, Math.floor((Date.now() - start) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}

/**
 * Live-style route tracking view.
 *
 * Deliberately dependency-free: no map library is installed in this project,
 * and react-native-maps would break Expo Go web bundling. The truck marker
 * position is driven by the REAL trip progress (workflow percentage / GPS
 * check-ins), so swapping in a native map later only replaces this view.
 */
const MapRouteView: React.FC<MapRouteViewProps> = ({
  fromCity,
  toCity,
  progressPct,
  distanceKm,
  startedAtIso,
  etaText,
  /** On Time / Delayed / Early / Scheduled pill beside the EDD (optional). */
  eddStatus,
  lastCoords,
}) => {
  const { colors } = useTheme();
  const pct = Math.min(100, Math.max(0, Math.round(progressPct)));
  const duration = formatDuration(startedAtIso);
  const durationHours =
    startedAtIso && !isNaN(new Date(startedAtIso).getTime())
      ? (Date.now() - new Date(startedAtIso).getTime()) / 3600000
      : 0;
  const speed =
    distanceKm && durationHours > 0.25
      ? `${Math.round(distanceKm / durationHours)} km/h`
      : '-';

  return (
    <View style={[styles.card, { backgroundColor: colors.primaryDark }]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE TRACKING</Text>
        </View>
        {!!etaText && (
          <View style={styles.etaChip}>
            <Icon name="time" size={12} color="#FFFFFF" />
            <Text style={styles.etaText}>{etaText}</Text>
          </View>
        )}
        {!!eddStatus && eddStatus !== 'Scheduled' && (
          <View style={styles.etaChip}>
            <Text style={styles.etaText}>{eddStatus}</Text>
          </View>
        )}
      </View>

      {/* Route track */}
      <View style={styles.trackArea}>
        <View style={styles.trackLine} pointerEvents="none">
          <View
            style={[styles.trackFill, { width: `${pct}%`, backgroundColor: colors.accent }]}
          />
          <View style={[styles.truckMarker, { left: `${pct}%` }]}>
            <Icon name="vehicle" size={14} color="#FFFFFF" />
          </View>
        </View>
        <View style={styles.pinRow}>
          <View style={styles.pinBlock}>
            <View style={[styles.pinDot, { backgroundColor: colors.success }]} />
            <Text style={styles.pinLabel}>{fromCity}</Text>
            <Text style={styles.pinSub}>Origin</Text>
          </View>
          <View style={[styles.pinBlock, styles.pinBlockEnd]}>
            <View style={[styles.pinDot, { backgroundColor: colors.error }]} />
            <Text style={styles.pinLabel}>{toCity}</Text>
            <Text style={styles.pinSub}>Destination</Text>
          </View>
        </View>
        <Text style={styles.progressCaption}>{pct}% of route completed</Text>
      </View>

      {/* Stats bar */}
      <View style={styles.statsRow}>
        <View style={styles.statCell}>
          <Icon name="route" size={15} color="rgba(255,255,255,0.7)" />
          <Text style={styles.statValue}>
            {distanceKm != null ? `${distanceKm} km` : '-'}
          </Text>
          <Text style={styles.statLabel}>Distance</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: 'rgba(255,255,255,0.18)' }]} />
        <View style={styles.statCell}>
          <Icon name="time" size={15} color="rgba(255,255,255,0.7)" />
          <Text style={styles.statValue}>{duration}</Text>
          <Text style={styles.statLabel}>Duration</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: 'rgba(255,255,255,0.18)' }]} />
        <View style={styles.statCell}>
          <Icon name="speedometer" size={15} color="rgba(255,255,255,0.7)" />
          <Text style={styles.statValue}>{speed}</Text>
          <Text style={styles.statLabel}>Avg Speed</Text>
        </View>
      </View>

      {!!lastCoords && (
        <Text style={styles.coordsCaption}>
          Last GPS check-in: {lastCoords.lat}, {lastCoords.lng}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  liveText: {
    color: '#EF4444',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  etaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  etaText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  trackArea: {
    marginTop: 22,
  },
  trackLine: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'visible',
    marginHorizontal: 4,
  },
  trackFill: {
    height: 6,
    borderRadius: 3,
  },
  truckMarker: {
    position: 'absolute',
    top: -13,
    marginLeft: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#D48C36',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pinRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  pinBlock: {
    alignItems: 'flex-start',
    gap: 2,
    flex: 1,
  },
  pinBlockEnd: {
    alignItems: 'flex-end',
  },
  pinDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginBottom: 2,
  },
  pinLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  pinSub: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 10.5,
  },
  progressCaption: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 10.5,
  },
  coordsCaption: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10.5,
    textAlign: 'center',
    marginTop: 10,
  },
});

export default MapRouteView;


