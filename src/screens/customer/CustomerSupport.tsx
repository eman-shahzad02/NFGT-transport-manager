import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Complaint } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';
import { CustomerScreenHeader, SectionHeader } from './customerWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerSupport'>;

const FAQS = [
  {
    q: 'How do I create a load request?',
    a: 'Tap Create Load on the dashboard or the + button under Loads, fill in the route, cargo and schedule, then submit. Transporters will quote on it.',
  },
  {
    q: 'How do I track my shipment?',
    a: 'Open the Tracking tab for your active shipments, or tap Track on any ongoing order to see its route, progress and check-ins.',
  },
  {
    q: 'How are transporter quotes awarded?',
    a: 'You receive an in-app alert when bids arrive. Open the load, compare quotations and accept the one that suits you — an order is created instantly.',
  },
  {
    q: 'When do I pay for a delivery?',
    a: 'Payment status per order is shown on your completed orders. Invoices fall due 14 days after delivery unless agreed otherwise.',
  },
];

/**
 * Customer help centre: FAQ, contact options and support tickets stored in
 * the shared complaints store (category: ticket) for the admin panel.
 */
const CustomerSupport: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const goBack = useBackNavigation(() =>
    navigation.navigate('CustomerTabs', { screen: 'CustomerHome' })
  );
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Complaint[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const all = await dataRepository.getComplaints();
      setTickets(
        all.filter(
          t =>
            t.raisedByRole === 'customer' &&
            (t.raisedById === user.customerId ||
              t.raisedById === user.id ||
              t.raisedByName === user.name)
        )
      );
    } catch (e) {
      console.error('Error loading support tickets:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const submitTicket = async () => {
    if (!subject.trim() || !description.trim()) {
      setError('Subject and description are required.');
      return;
    }
    setSaving(true);
    try {
      await dataRepository.addComplaint({
        category: 'ticket',
        raisedByRole: 'customer',
        raisedById: user?.customerId ?? user?.id,
        raisedByName: user?.name ?? 'Customer',
        subject: subject.trim(),
        description: description.trim(),
        priority: 'medium',
        status: 'open',
        createdAt: new Date().toISOString(),
      });
      setFormVisible(false);
      setSubject('');
      setDescription('');
      setError('');
      await load();
    } catch (e) {
      console.error('Failed to create ticket:', e);
      setError('Could not create ticket. Please retry.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <CustomerScreenHeader
        title="Support"
        subtitle="Help centre & tickets"
        showNotification={false}
        showBackButton
        onBackPress={goBack}
      />

      {loading ? (
        <LoadingState message="Loading support…" />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Contact */}
          <SectionHeader title="Contact NFGT" />
          <View style={[styles.contactCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity
              style={styles.contactRow}
              onPress={() => Linking.openURL('mailto:support@nfgt.ae').catch(() => {})}
              accessibilityRole="button"
              accessibilityLabel="Email support"
            >
              <Icon name="mail" size={18} color={colors.primary} />
              <View style={styles.contactMain}>
                <Text style={[styles.contactTitle, { color: colors.text }]}>Email</Text>
                <Text style={[styles.contactSub, { color: colors.textSecondary }]}>
                  support@nfgt.ae
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.contactRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => Linking.openURL('tel:+923001234567').catch(() => {})}
              accessibilityRole="button"
              accessibilityLabel="Call support"
            >
              <Icon name="phone" size={18} color={colors.primary} />
              <View style={styles.contactMain}>
                <Text style={[styles.contactTitle, { color: colors.text }]}>Phone</Text>
                <Text style={[styles.contactSub, { color: colors.textSecondary }]}>
                                    +971 2 555 1234 · Mon–Sat, 9am–6pm
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* New ticket */}
          <View style={styles.dividerRow}>
            <SectionHeader title="My Tickets" />
            <TouchableOpacity
              style={[styles.newTicketBtn, { backgroundColor: colors.primary }]}
              onPress={() => setFormVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Create support ticket"
            >
              <Icon name="add" size={15} color="#FFFFFF" />
              <Text style={styles.newTicketText}>New</Text>
            </TouchableOpacity>
          </View>

          {tickets.length === 0 ? (
            <EmptyState
              icon="support"
              title="No tickets yet"
              message="Open a ticket and our support team will get back to you."
            />
          ) : (
            tickets.map(t => (
              <View
                key={t.id}
                style={[styles.ticketCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.ticketTop}>
                  <Text style={[styles.ticketSubject, { color: colors.text }]} numberOfLines={1}>
                    {t.subject}
                  </Text>
                  <StatusBadge status={t.status} />
                </View>
                <Text style={[styles.ticketMeta, { color: colors.textSecondary }]} numberOfLines={2}>
                  {t.description}
                </Text>
                <Text style={[styles.ticketDate, { color: colors.textMuted }]}>
                  {t.id} · {new Date(t.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}

          {/* FAQs */}
          <SectionHeader title="FAQs" />
          {FAQS.map((faq, i) => (
            <View
              key={faq.q}
              style={[styles.faqCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <TouchableOpacity
                style={styles.faqQ}
                onPress={() => setExpandedFaq(expandedFaq === i ? null : i)}
                accessibilityRole="button"
                accessibilityState={{ expanded: expandedFaq === i }}
                accessibilityLabel={faq.q}
              >
                <Text style={[styles.faqQText, { color: colors.text }]}>{faq.q}</Text>
                <Icon
                  name={expandedFaq === i ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
              {expandedFaq === i && (
                <Text style={[styles.faqA, { color: colors.textSecondary }]}>{faq.a}</Text>
              )}
            </View>
          ))}

          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      <Modal visible={formVisible} transparent animationType="slide" onRequestClose={() => setFormVisible(false)}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Create Support Ticket</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              placeholder="Subject"
              placeholderTextColor={colors.textMuted}
              value={subject}
              onChangeText={setSubject}
            />
            <TextInput
              style={[styles.inputArea, { color: colors.text, borderColor: colors.border }]}
              placeholder="Describe your issue…"
              placeholderTextColor={colors.textMuted}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
            />
            {!!error && <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setFormVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                title={saving ? 'Submitting…' : 'Submit Ticket'}
                onPress={submitTicket}
                disabled={saving}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 24 },
  contactCard: {
    borderRadius: 13,
    borderWidth: 1,
    marginHorizontal: 16,
    paddingHorizontal: 14,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    minHeight: 48,
  },
  contactMain: { flex: 1 },
  contactTitle: { fontSize: 14, fontWeight: '700' },
  contactSub: { fontSize: 12, marginTop: 2 },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 16,
  },
  newTicketBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 9,
  },
  newTicketText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  ticketCard: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 13,
    marginHorizontal: 16,
    marginTop: 8,
  },
  ticketTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  ticketSubject: { fontSize: 14, fontWeight: '700', flex: 1 },
  ticketMeta: { fontSize: 12, marginTop: 4, lineHeight: 16 },
  ticketDate: { fontSize: 11, marginTop: 6 },
  faqCard: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 13,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  faqQ: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 44,
  },
  faqQText: { fontSize: 13.5, fontWeight: '700', flex: 1 },
  faqA: { fontSize: 12.5, lineHeight: 17, marginTop: 8 },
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
  modalTitle: { fontSize: 19, fontWeight: '800', marginBottom: 12 },
  input: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    marginBottom: 10,
  },
  inputArea: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  errorText: { fontSize: 12.5, marginBottom: 6 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  cancelText: { fontSize: 15, fontWeight: '600' },
  saveBtn: { flex: 1 },
});

export default CustomerSupport;
