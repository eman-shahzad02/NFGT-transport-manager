import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TouchableOpacity,
} from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  TransporterStackParamList,
  TransporterTabParamList,
} from '../../types/navigation';
import { Load } from '../../types/data';
import {
  bidForLoad,
  isBookmarked,
  loadTransporterSnapshot,
  placeBid,
  toggleBookmark,
  TransporterSnapshot,
} from '../../services/transporterService';
// Single existing expo-location entry point in the app — reused so the
// transporter's permission flow is byte-for-byte the driver's, rather than a
// second, subtly different one. Never throws: resolves null when permission is
// denied or GPS is unavailable (and on web, when navigator.permissions is
// missing it throws internally and is caught there).
import { captureGpsPosition } from '../../services/driverService';
import {
  approxDistanceKm,
  CityPoint,
  DISTANCE_UNKNOWN_LABEL,
  formatApproxDistanceKm,
} from '../../services/geoService';
import SearchBar from '../../components/ui/SearchBar';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import ConfirmModal from '../../components/ui/ConfirmModal';
import Icon from '../../components/Icon';
import { ChipGroup } from '../driver/driverWidgets';
import { RouteLoadCard, SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type LoadsProps = CompositeScreenProps<
  BottomTabScreenProps<TransporterTabParamList, 'TLoads'>,
  NativeStackScreenProps<TransporterStackParamList, 'TransporterTabs'>
>;

const CATEGORY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'Domestic', label: 'Domestic' },
  { key: 'Cross Border', label: 'Cross Border' },
  { key: 'saved', label: 'Saved' },
];

const CITY_FILTERS = [
  { key: 'all', label: 'All Cities' },
  { key: 'Abu Dhabi', label: 'Abu Dhabi' },
  { key: 'Mussafah', label: 'Mussafah' },
  { key: 'Dubai', label: 'Dubai' },
  { key: 'Jebel Ali', label: 'Jebel Ali' },
  { key: 'Sharjah', label: 'Sharjah' },
  { key: 'Al Ain', label: 'Al Ain' },
];

/**
 * Sort chips. `nearest` is appended inline at render time because its disabled
 * state depends on a live permission result that only exists after the user
 * actually taps it.
 */
const SORT_OPTIONS = [
  { key: 'date', label: 'Sort: Newest' },
  { key: 'trucks', label: 'Sort: Truck Count' },
];

/** One-line explanation shown under the chips when the tap did not yield a fix. */
const LOCATION_DENIED_MESSAGE =
  'Location permission is off, so “Nearest first” is unavailable. Enable location for NFGT in your device settings to sort loads by distance.';

const TransporterLoads: React.FC<LoadsProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [city, setCity] = useState('all');
  const [sort, setSort] = useState<string>('date');
  /** Device fix, captured only once the user taps "Nearest first". */
  const [deviceLocation, setDeviceLocation] = useState<CityPoint | null>(null);
  /** Set when that tap returned no fix — drives the disabled chip + explanation. */
  const [locationDenied, setLocationDenied] = useState(false);
  const [locating, setLocating] = useState(false);
  const [fromCity, setFromCity] = useState('');
  const [toCity, setToCity] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [bidLoad, setBidLoad] = useState<Load | null>(null);
  const [amount, setAmount] = useState('');
  const [trucksCount, setTrucksCount] = useState('');
  const [etaDays, setEtaDays] = useState('');
  const [message, setMessage] = useState('');
  const [bidError, setBidError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
    } catch (error) {
      console.error('Error loading loads board:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  /**
   * Request the device fix for "Nearest first".
   *
   * Deliberately triggered ONLY by an explicit tap on the chip — never on
   * screen load or focus — so opening the board does not prompt for location.
   *
   * `captureGpsPosition()` returns null when permission is denied, GPS is
   * unavailable, or the platform API is missing. In every one of those cases we
   * set `locationDenied` and leave `sort` untouched: we do NOT silently fall
   * back to another sort, we surface the reason and keep the chip disabled.
   */
  const handleNearestSort = useCallback(async () => {
    setLocating(true);
    try {
      const coords = await captureGpsPosition();
      if (!coords) {
        setLocationDenied(true);
        return;
      }
      setDeviceLocation({ lat: coords.lat, lng: coords.lng });
      setLocationDenied(false);
      setSort('nearest');
    } catch (error) {
      // captureGpsPosition already swallows its own errors; this is belt-and-braces
      // so an unexpected throw can never take the screen down.
      console.error('Could not resolve device location:', error);
      setLocationDenied(true);
    } finally {
      setLocating(false);
    }
  }, []);

  const handleSortChange = useCallback(
    (key: string) => {
      if (key === 'nearest') {
        // Already have a fix (or one is in flight) — no second permission prompt.
        if (deviceLocation) {
          setSort('nearest');
          return;
        }
        void handleNearestSort();
        return;
      }
      setSort(key);
    },
    [deviceLocation, handleNearestSort]
  );

  /** Distance per load id, only while "Nearest first" is the active sort. */
  const distancesById = useMemo(() => {
    const map = new Map<string, number | null>();
    if (sort !== 'nearest' || !deviceLocation) return map;
    for (const l of snapshot?.loads ?? []) {
      map.set(l.id, approxDistanceKm(l.from, l.state, deviceLocation));
    }
    return map;
  }, [snapshot, sort, deviceLocation]);

  const visibleLoads = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = snapshot?.loads.filter(l => {
      if (category === 'saved') {
        if (!isBookmarked(snapshot?.profile ?? null, l.id)) return false;
      } else if (category !== 'all' && l.category !== category) return false;
      if (city !== 'all' && !l.from.toLowerCase().includes(city.toLowerCase()) && !l.to.toLowerCase().includes(city.toLowerCase())) return false;
      if (fromCity && !l.from.toLowerCase().includes(fromCity.toLowerCase()))
        return false;
      if (toCity && !l.to.toLowerCase().includes(toCity.toLowerCase())) return false;
      if (!q) return true;
      return (
        l.id.toLowerCase().includes(q) ||
        l.from.toLowerCase().includes(q) ||
        l.to.toLowerCase().includes(q) ||
        l.cargo.toLowerCase().includes(q)
      );
    });
    if (sort === 'nearest') {
      // Ascending straight-line distance. Loads whose origin has no mapped
      // coordinate keep their place in the list but sink to the bottom
      // (Infinity) rather than being hidden — they are still bidable.
      const d = (l: Load) => distancesById.get(l.id) ?? Infinity;
      return [...(list ?? [])].sort((a, b) => {
        const delta = d(a) - d(b);
        // Stable, deterministic tiebreak for equal/unknown distances.
        return delta !== 0 ? delta : b.id.localeCompare(a.id);
      });
    }
    list = [...(list ?? [])].sort((a, b) =>
      sort === 'trucks' ? b.trucks - a.trucks : b.id.localeCompare(a.id)
    );
    return list;
  }, [snapshot, query, category, city, fromCity, toCity, sort, distancesById]);

  const handleToggleBookmark = async (loadId: string) => {
    if (!user || !snapshot) return;
    try {
      await toggleBookmark(user, snapshot.profile, loadId);
      await load();
    } catch (error) {
      console.error('Failed to update bookmark:', error);
    }
  };

  const openBid = (load: Load) => {
    setBidLoad(load);
    setAmount('');
    setTrucksCount(String(load.trucks));
    setEtaDays('');
    setMessage('');
    setBidError('');
  };

  const submitBid = async () => {
    if (!user || !bidLoad) return;
    const value = Number(amount);
    const count = Number(trucksCount);
    if (!amount || isNaN(value) || value <= 0) {
      setBidError('Enter your quoted price.');
      return;
    }
    if (!trucksCount || isNaN(count) || count <= 0) {
      setBidError('Enter the number of trucks you can commit.');
      return;
    }
    setSaving(true);
    try {
      await placeBid(user, bidLoad, {
        amount: value,
        trucks: count,
        etaDays: etaDays ? Number(etaDays) : undefined,
        message,
      });
      setBidLoad(null);
      await load();
    } catch (error) {
      console.error('Failed to place bid:', error);
      setBidError('Could not submit the bid. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader
          title="Live Loads"
          subtitle="Marketplace board"
        />
        <LoadingState message="Loading loads…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Live Loads"
        subtitle="Browse & bid on posted loads"
        rightAction={
          <TouchableOpacity
            style={[
              styles.filterBtn,
              { backgroundColor: showFilters ? colors.primary : colors.background, borderColor: colors.border },
            ]}
            onPress={() => setShowFilters(v => !v)}
          >
            <Icon
              name="filter"
              size={17}
              color={showFilters ? '#FFFFFF' : colors.text}
            />
          </TouchableOpacity>
        }
      />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        onClear={() => setQuery('')}
        placeholder="Search loads, routes, cargo…"
      />
      <ChipGroup
        options={CATEGORY_FILTERS}
        value={category}
        onChange={setCategory}
      />
      <ChipGroup
        options={CITY_FILTERS}
        value={city}
        onChange={setCity}
      />
      <ChipGroup
        options={[
          ...SORT_OPTIONS,
          {
            key: 'nearest',
            label: locating ? 'Locating…' : 'Nearest first',
            disabled: locationDenied,
          },
        ]}
        value={sort}
        onChange={handleSortChange}
      />
      {locationDenied && (
        <Text style={[styles.locationNote, { color: colors.textSecondary }]}>
          {LOCATION_DENIED_MESSAGE}
        </Text>
      )}
      {sort === 'nearest' && (
        <Text style={[styles.locationNote, { color: colors.textSecondary }]}>
          Straight-line distances to pickup areas from your current position —
          approximate, not road distances.
        </Text>
      )}
      {showFilters && (
        <View style={styles.filtersRow}>
          <View style={styles.flex1}>
            <FormInput
              label="From City"
              value={fromCity}
              onChangeText={setFromCity}
              placeholder="e.g. Mussafah"
            />
          </View>
          <View style={styles.flex1}>
            <FormInput
              label="To City"
              value={toCity}
              onChangeText={setToCity}
              placeholder="e.g. Jebel Ali"
            />
          </View>
        </View>
      )}

      {visibleLoads.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState
            icon="loads"
            title="No matching loads"
            message="Adjust the filters or search to see more marketplace loads."
          />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {visibleLoads.map(load => {
            const bid = bidForLoad(snapshot?.bids ?? [], load.id);
            const km =
              sort === 'nearest' ? distancesById.get(load.id) : undefined;
            const distanceLabel =
              sort !== 'nearest'
                ? null
                : km === null || km === undefined
                  ? DISTANCE_UNKNOWN_LABEL
                  : formatApproxDistanceKm(km);
            return (
              <RouteLoadCard
                key={load.id}
                load={load}
                bookmarked={isBookmarked(snapshot?.profile ?? null, load.id)}
                bidStatus={(bid?.status as 'pending' | 'accepted' | 'rejected') ?? null}
                distanceLabel={distanceLabel}
                onToggleBookmark={() => handleToggleBookmark(load.id)}
                onBid={() => openBid(load)}
                onPress={() =>
                  navigation.navigate('TransporterLoadDetails', { loadId: load.id })
                }
              />
            );
          })}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      {/* Place-bid modal */}
      <Modal
        visible={bidLoad !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setBidLoad(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Place Bid {bidLoad ? `· ${bidLoad.id}` : ''}
            </Text>
            {!!bidLoad && (
              <Text style={[styles.modalRoute, { color: colors.textSecondary }]} numberOfLines={1}>
                {bidLoad.from} → {bidLoad.to} · Listed: {bidLoad.price}
              </Text>
            )}
            <FormInput
              label="Your Quotation *"
              value={amount}
              onChangeText={setAmount}
              placeholder="e.g. 720"
              keyboardType="number-pad"
              error={bidError && !amount ? bidError : undefined}
            />
            <View style={styles.bidRow}>
              <View style={styles.flex1}>
                <FormInput
                  label="Trucks *"
                  value={trucksCount}
                  onChangeText={setTrucksCount}
                  placeholder="1"
                  keyboardType="number-pad"
                  error={
                    bidError && amount && !trucksCount ? bidError : undefined
                  }
                />
              </View>
              <View style={styles.flex1}>
                <FormInput
                  label="Delivery Days"
                  value={etaDays}
                  onChangeText={setEtaDays}
                  placeholder="e.g. 4"
                  keyboardType="number-pad"
                />
              </View>
            </View>
            <FormInput
              label="Message to Shipper"
              value={message}
              onChangeText={setMessage}
              placeholder="Fleet availability, loading help…"
              multiline
              numberOfLines={2}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setBidLoad(null)}
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                title={saving ? 'Submitting…' : 'Submit Bid'}
                onPress={submitBid}
                disabled={saving}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 24,
    ...SCREEN_WIDTH,
  },
  filterBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  locationNote: {
    fontSize: 11.5,
    lineHeight: 16,
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: '800',
  },
  modalRoute: {
    fontSize: 13,
    marginTop: 3,
    marginBottom: 12,
  },
  bidRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
  },
});

export default TransporterLoads;



