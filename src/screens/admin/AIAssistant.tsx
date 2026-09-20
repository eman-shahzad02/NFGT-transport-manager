import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { aiSuggestionService, AISuggestion } from '../../services/aiSuggestions';
import ScreenContainer from '../../components/ui/ScreenContainer';
import PrimaryButton from '../../components/ui/PrimaryButton';
import EmptyState from '../../components/ui/EmptyState';
import Icon, { IconName } from '../../components/Icon';

const TYPE_ICON: Record<AISuggestion['type'], IconName> = {
  load: 'loads',
  vehicle: 'vehicle',
  order: 'orders',
  invoice: 'receipt',
  driver: 'driver',
  payment: 'earnings',
  maintenance: 'maintenance',
};

const PRIORITY_COLOR: Record<AISuggestion['priority'], string> = {
  high: '#C53030',
  medium: '#D69E2E',
  low: '#6B5D52',
};

const AIAssistant: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const data = await aiSuggestionService.generateSuggestions(user?.role || 'admin', user?.id);
      setSuggestions(data);
    } catch (e) {
      console.error('Error generating suggestions:', e);
    } finally {
      setLoading(false);
    }
  };

  const renderItem = ({ item }: { item: AISuggestion }) => (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}15` }]}>
          <Icon name={TYPE_ICON[item.type] || 'ai'} size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
          <Text style={[styles.cardType, { color: colors.textMuted }]}>{item.type}</Text>
        </View>
        <View style={[styles.priority, { backgroundColor: `${PRIORITY_COLOR[item.priority]}18` }]}>
          <Text style={{ color: PRIORITY_COLOR[item.priority], fontSize: 11, fontWeight: '700' }}>
            {item.priority.toUpperCase()}
          </Text>
        </View>
      </View>
      <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>{item.description}</Text>
    </View>
  );

  return (
    <ScreenContainer scrollable={false}>
      <View style={[styles.intro, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="ai" size={28} color={colors.primary} />
        <Text style={[styles.introText, { color: colors.text }]}>
          Smart recommendations generated from your current data.
        </Text>
      </View>
      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={suggestions}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<EmptyState icon="ai" title="No suggestions" message="Your data looks well managed. Check back later." />}
        />
      )}
      <View style={styles.footerBtn}>
        <PrimaryButton title={loading ? 'Refreshing...' : 'Refresh Suggestions'} onPress={load} loading={loading} icon="ai" />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  intro: { margin: 16, padding: 16, borderRadius: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  introText: { flex: 1, fontSize: 14, fontWeight: '500' },
  listContent: { paddingHorizontal: 16, paddingBottom: 16 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  cardType: { fontSize: 12, textTransform: 'capitalize', marginTop: 2 },
  priority: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  cardDesc: { fontSize: 13, lineHeight: 19 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footerBtn: { margin: 16 },
});

export default AIAssistant;
