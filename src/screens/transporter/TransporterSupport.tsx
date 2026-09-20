import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Modal, TextInput, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Complaint } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterSupport'>;

const FAQS = [
  { q: 'How do I bid on a load?', a: 'Open Live Loads, tap a load, enter your quotation, truck count and delivery time, then submit. The shipper is notified instantly.' },
  { q: 'When do I get paid?', a: 'An advance is due once your order is confirmed, and the final balance after delivery is confirmed. Completed orders unpaid after 14 days are flagged overdue.' },
  { q: 'How do I add a truck or driver?', a: 'Fleet owners use the Fleet tab to add trucks and drivers. Individual owners manage their single truck under My Truck.' },
  { q: 'How is live tracking shown?', a: 'Once a truck is In Transit, open Truck Tracking to see its route, ETA and check-ins.' },
];

const TransporterSupport: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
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
      setTickets(all.filter(t => t.raisedByRole === 'transporter' && (t.raisedById === user.transporterId || t.raisedByName === user.name)));
    } catch (error) { console.error('Error loading support tickets:', error); }
    finally { setLoading(false); }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const submitTicket = async () => {
    if (!subject.trim() || !description.trim()) { setError('Subject and description are required.'); return; }
    setSaving(true);
    try {
      await dataRepository.addComplaint({
        category: 'ticket', raisedByRole: 'transporter', raisedById: user?.transporterId,
        raisedByName: user?.name ?? 'Transporter', subject: subject.trim(), description: description.trim(),
        priority: 'medium', status: 'open', createdAt: new Date().toISOString(),
      });
      setFormVisible(false); setSubject(''); setDescription(''); setError(''); await load();
    } catch (error) { console.error('Failed to create ticket:', error); setError('Could not create ticket. Please retry.'); }
    finally { setSaving(false); }
  };

  if (loading) {
    return (<View style={[s.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="Help & Support" /><LoadingState message="Loading…" /></View>);
  }

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title="Help & Support" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[s.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[s.sectionTitle, { color: colors.text }]}>Frequently Asked Questions</Text>
        {FAQS.map((faq, i) => (
          <TouchableOpacity key={i} style={[s.faqCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setExpandedFaq(expandedFaq === i ? null : i)} activeOpacity={0.85}>
            <View style={s.faqQ}><Text style={[s.faqQText, { color: colors.text }]}>{faq.q}</Text><Icon name={expandedFaq === i ? 'close' : 'add'} size={18} color={colors.textSecondary} /></View>
            {expandedFaq === i && <Text style={[s.faqA, { color: colors.textSecondary }]}>{faq.a}</Text>}
          </TouchableOpacity>
        ))}

        <View style={s.dividerRow}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>Support Tickets ({tickets.length})</Text>
          <TouchableOpacity style={[s.newTicketBtn, { backgroundColor: colors.primary }]} onPress={() => setFormVisible(true)}>
            <Icon name="add" size={14} color="#FFFFFF" /><Text style={s.newTicketText}>New Ticket</Text>
          </TouchableOpacity>
        </View>

        {tickets.length === 0 ? (
          <EmptyState icon="support" title="No tickets yet" message="Need help? Create a ticket and our team will respond." />
        ) : tickets.map(t => (
          <View key={t.id} style={[s.ticketCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={s.ticketTop}><Text style={[s.ticketSubject, { color: colors.text }]}>{t.subject}</Text><StatusBadge status={t.status} /></View>
            <Text style={[s.ticketMeta, { color: colors.textSecondary }]} numberOfLines={2}>{t.description}</Text>
            <Text style={[s.ticketDate, { color: colors.textMuted }]}>{new Date(t.createdAt).toLocaleDateString()} · {t.priority} priority</Text>
          </View>
        ))}

        <View style={[s.contactCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="mail" size={20} color={colors.primary} />
          <View style={s.contactMain}><Text style={[s.contactTitle, { color: colors.text }]}>Email Support</Text><Text style={[s.contactSub, { color: colors.textSecondary }]}>support@nfgt.app · Mon–Sat, 9am–6pm</Text></View>
        </View>
        <View style={{ height: 24 }} />
      </ScrollView>

      <Modal visible={formVisible} transparent animationType="slide" onRequestClose={() => setFormVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={[s.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[s.modalTitle, { color: colors.text }]}>Create Support Ticket</Text>
            <TextInput style={[s.input, { color: colors.text, borderColor: colors.border }]} placeholder="Subject" placeholderTextColor={colors.textMuted} value={subject} onChangeText={setSubject} />
            <TextInput style={[s.inputArea, { color: colors.text, borderColor: colors.border }]} placeholder="Describe your issue…" placeholderTextColor={colors.textMuted} value={description} onChangeText={setDescription} multiline numberOfLines={4} />
            {!!error && <Text style={[s.errorText, { color: colors.error }]}>{error}</Text>}
            <View style={s.modalActions}>
              <TouchableOpacity style={[s.cancelBtn, { borderColor: colors.border }]} onPress={() => setFormVisible(false)}><Text style={[s.cancelText, { color: colors.text }]}>Cancel</Text></TouchableOpacity>
              <PrimaryButton title={saving ? 'Submitting…' : 'Submit Ticket'} onPress={submitTicket} disabled={saving} style={s.saveBtn} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 }, scroll: { paddingBottom: 24, ...SCREEN_WIDTH }, doneText: { fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginHorizontal: 16, marginTop: 14, marginBottom: 8 },
  faqCard: { borderRadius: 13, borderWidth: 1, padding: 13, marginHorizontal: 16, marginBottom: 8 },
  faqQ: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  faqQText: { fontSize: 13.5, fontWeight: '700', flex: 1 }, faqA: { fontSize: 12.5, lineHeight: 17, marginTop: 8 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 18, marginBottom: 8 },
  newTicketBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9 },
  newTicketText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  ticketCard: { borderRadius: 13, borderWidth: 1, padding: 13, marginHorizontal: 16, marginTop: 8 },
  ticketTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  ticketSubject: { fontSize: 14, fontWeight: '700', flex: 1 }, ticketMeta: { fontSize: 12, marginTop: 4, lineHeight: 16 },
  ticketDate: { fontSize: 11, marginTop: 6 },
  contactCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 13, borderWidth: 1, padding: 14, marginHorizontal: 16, marginTop: 14 },
  contactMain: { flex: 1 }, contactTitle: { fontSize: 14, fontWeight: '700' }, contactSub: { fontSize: 12, marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' },
  modalTitle: { fontSize: 19, fontWeight: '800', marginBottom: 12 },
  input: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 10 },
  inputArea: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, minHeight: 90, textAlignVertical: 'top' },
  errorText: { fontSize: 12.5, marginBottom: 6 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 6 },
  cancelBtn: { flex: 1, borderWidth: 1.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  cancelText: { fontSize: 15, fontWeight: '600' }, saveBtn: { flex: 1 },
});

export default TransporterSupport;
