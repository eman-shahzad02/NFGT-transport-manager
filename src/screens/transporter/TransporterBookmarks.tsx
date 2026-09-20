import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import {
  isBookmarked,
  loadTransporterSnapshot,
  toggleBookmark,
  TransporterSnapshot,
} from '../../services/transporterService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { RouteLoadCard, SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type BookmarksProps = NativeStackScreenProps<
  TransporterStackParamList,
  'TransporterBookmarks'
>;

const TransporterBookmarks: React.FC<BookmarksProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setSnapshot(await loadTransporterSnapshot(user));
    } catch (error) {
      console.error('Error loading bookmarks:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const bookmarkedLoads = (snapshot?.loads ?? []).filter(load =>
    isBookmarked(snapshot?.profile ?? null, load.id)
  );

  const handleRemove = async (loadId: string) => {
    if (!user || !snapshot) return;
    try {
      await toggleBookmark(user, snapshot.profile, loadId);
      await load();
    } catch (error) {
      console.error('Failed to remove bookmark:', error);
    }
  };

  if (loading || !snapshot) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Bookmarked Loads" />
        <LoadingState message="Loading saved loads…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Bookmarked Loads"
        subtitle={`${bookmarkedLoads.length} saved shortlist`}
        rightAction={
          <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
            <Text style={[styles.doneText, { color: colors.primary }]}>Done</Text>
          </TouchableOpacity>
        }
      />

      {bookmarkedLoads.length === 0 ? (
        <EmptyState
          icon="bookmark-outline"
          title="No bookmarks yet"
          message="Tap the bookmark icon on any marketplace load to save it here for quick access."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {bookmarkedLoads.map(load => (
            <RouteLoadCard
              key={load.id}
              load={load}
              bookmarked
              onToggleBookmark={() => handleRemove(load.id)}
              onBid={() => navigation.navigate('TransporterMyBids')}
              onPress={() =>
                navigation.navigate('TransporterLoadDetails', { loadId: load.id })
              }
            />
          ))}
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Open the Live Loads board to place a bid on these.
          </Text>
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 24,
    ...SCREEN_WIDTH,
  },
  doneText: {
    fontSize: 14,
    fontWeight: '700',
  },
  hint: {
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 12,
    fontStyle: 'italic',
  },
});

export default TransporterBookmarks;
