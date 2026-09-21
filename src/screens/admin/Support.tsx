import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Alert, Modal, ScrollView, FlatList } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Complaint } from '../../types/data';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Icon, { IconName } from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';

type SupportTab = 'complaints' | 'tickets' | 'disputes' | 'help';

const TABS: { key: SupportTab; label: string }[] = [
  { key: 'complaints', label: 'Complaints' },
  { key: 'tickets', label: 'Tickets' },
  { key: 'disputes', label: 'Disputes' },
  { key: 'help', label: 'Help' },
];

const STATUS_FILTERS = ['All', 'open', 'in-progress', 'resolved', 'closed'];

const Support: React.FC = () => {
  const { colors } = useTheme();
  const [tab, setTab] = useState<SupportTab>('complaints');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [filteredComplaints, setFilteredComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showResolutionModal, setShowResolutionModal] = useState(false);
  const [resolutionText, setResolutionText] = useState('');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignedTo, setAssignedTo] = useState('');

  useEffect(() => {
    loadComplaints();
  }, []);

  useEffect(() => {
    applyFilter();
  }, [complaints, statusFilter]);

  const loadComplaints = async () => {
    try {
      setComplaints(await dataRepository.getComplaints());
    } catch (e) {
      console.error('Error loading complaints:', e);
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = () => {
    let filtered = [...complaints];
    if (tab === 'complaints') {
      filtered = filtered.filter(c => c.category === 'complaint');
    } else if (tab === 'tickets') {
      filtered = filtered.filter(c => c.category === 'ticket');
    } else if (tab === 'disputes') {
      filtered = filtered.filter(c => c.category === 'dispute');
    }
    if (statusFilter !== 'All') {
      filtered = filtered.filter(c => c.status === statusFilter);
    }
    setFilteredComplaints(filtered);
  };

  const handleResolve = async () => {
    if (!selectedComplaint || !resolutionText.trim()) {
      Alert.alert('Resolution required', 'Please enter resolution details');
      return;
    }
    try {
      const updated = {
        ...selectedComplaint,
        status: 'resolved' as const,
        resolution: resolutionText,
        resolvedAt: new Date().toISOString(),
        statusHistory: [
          ...(selectedComplaint.statusHistory || []),
          { status: 'resolved', at: new Date().toISOString() },
        ],
      };
      await dataRepository.updateComplaint(selectedComplaint.id, updated);
      setShowResolutionModal(false);
      setResolutionText('');
      setSelectedComplaint(null);
      setShowDetailsModal(false);
      loadComplaints();
    } catch (e) {
      console.error('Error resolving complaint:', e);
      Alert.alert('Error', 'Could not resolve complaint');
    }
  };

  const handleAssign = async () => {
    if (!selectedComplaint || !assignedTo.trim()) {
      Alert.alert('Assignee required', 'Please select an assignee');
      return;
    }
    try {
      const updated = {
        ...selectedComplaint,
        assignedTo: assignedTo,
        assignedToName: assignedTo,
        status: 'in-progress' as const,
        statusHistory: [
          ...(selectedComplaint.statusHistory || []),
          { status: 'in-progress', at: new Date().toISOString() },
        ],
      };
      await dataRepository.updateComplaint(selectedComplaint.id, updated);
      setShowAssignModal(false);
      setAssignedTo('');
      setSelectedComplaint(null);
      setShowDetailsModal(false);
      loadComplaints();
    } catch (e) {
      console.error('Error assigning complaint:', e);
      Alert.alert('Error', 'Could not assign complaint');
    }
  };

  const handleClose = async () => {
    if (!selectedComplaint) return;
    try {
      const updated = {
        ...selectedComplaint,
        status: 'closed' as const,
        statusHistory: [
          ...(selectedComplaint.statusHistory || []),
          { status: 'closed', at: new Date().toISOString() },
        ],
      };
      await dataRepository.updateComplaint(selectedComplaint.id, updated);
      setSelectedComplaint(null);
      setShowDetailsModal(false);
      loadComplaints();
    } catch (e) {
      console.error('Error closing complaint:', e);
      Alert.alert('Error', 'Could not close complaint');
    }
  };

  const navigateToRelated = (entityType: string, entityId: string) => {
    Alert.alert('Navigation', `Navigate to ${entityType} ${entityId}`);
  };

  const renderComplaintItem = ({ item }: { item: Complaint }) => (
    <TouchableOpacity
      style={[styles.complaintCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onPress={() => {
        setSelectedComplaint(item);
        setShowDetailsModal(true);
      }}
    >
      <View style={styles.complaintHeader}>
        <Text style={[styles.complaintId, { color: colors.text }]}>{item.id}</Text>
        <StatusBadge status={item.status} />
      </View>
      <Text style={[styles.complaintSubject, { color: colors.text }]}>{item.subject}</Text>
      <View style={styles.complaintMeta}>
        <Text style={[styles.complaintCategory, { color: colors.textSecondary }]}>{item.category}</Text>
        <Text style={[styles.complaintDate, { color: colors.textMuted }]}>
          {new Date(item.createdAt).toLocaleDateString()}
        </Text>
      </View>
      {item.assignedToName && (
        <View style={styles.complaintMeta}>
          <Text style={[styles.complaintAssigned, { color: colors.primary }]}>Assigned: {item.assignedToName}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const faqs = [
    { q: 'How do I post a load?', a: 'Go to Loads and tap the + button to create a new load posting.' },
    { q: 'How do I track a shipment?', a: 'Use the Tracking tab and enter your order reference to view live movement.' },
    { q: 'How do I manage my fleet?', a: 'Open the Fleet tab to add and manage drivers, vehicles and transporters.' },
    { q: 'Where are my invoices?', a: 'Invoices are available under More → Invoices with full line-item details.' },
  ];

  const contacts: { icon: IconName; label: string; value: string; action?: () => void }[] = [
    { icon: 'mail', label: 'Email', value: 'support@nfgt.ae', action: () => Linking.openURL('mailto:support@nfgt.ae').catch(() => {}) },
        { icon: 'phone', label: 'Phone', value: '+971 2 555 1234', action: () => Linking.openURL('tel:+97125551234').catch(() => {}) },
  ];

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading support..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {/* Tab bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabContent}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabChip, { borderColor: colors.border }, tab === t.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[styles.tabChipText, { color: tab === t.key ? '#FFFFFF' : colors.text }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {tab === 'help' ? (
        <>
          <View style={[styles.contactsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Contact Support</Text>
            {contacts.map((c) => (
              <TouchableOpacity key={c.label} style={styles.contactRow} onPress={c.action || (() => Alert.alert(c.label, c.value))}>
                <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}15` }]}>
                  <Icon name={c.icon} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.contactLabel, { color: colors.textMuted }]}>{c.label}</Text>
                  <Text style={[styles.contactValue, { color: colors.text }]}>{c.value}</Text>
                </View>
                <Icon name="forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>Frequently Asked Questions</Text>
          <View style={[styles.faqCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {faqs.map((f, idx) => (
              <View key={idx} style={[styles.faqItem, idx < faqs.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
                <Text style={[styles.faqQ, { color: colors.text }]}>{f.q}</Text>
                <Text style={[styles.faqA, { color: colors.textSecondary }]}>{f.a}</Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <>
          {/* Status filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContent}>
            {STATUS_FILTERS.map((f) => (
              <TouchableOpacity
                key={f}
                style={[styles.filterChip, { borderColor: colors.border }, statusFilter === f && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                onPress={() => setStatusFilter(f)}
              >
                <Text style={[styles.filterChipText, { color: statusFilter === f ? '#FFFFFF' : colors.text }]}>
                  {f === 'All' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {filteredComplaints.length === 0 ? (
            <EmptyState icon="support" title={`No ${tab}`} message={`${tab.charAt(0).toUpperCase() + tab.slice(1)} will appear here when created.`} />
          ) : (
            <FlatList
              data={filteredComplaints}
              keyExtractor={(item) => item.id}
              renderItem={renderComplaintItem}
              contentContainerStyle={styles.listContent}
            />
          )}
        </>
      )}

      {/* Details Modal */}
      <Modal visible={showDetailsModal} transparent animationType="slide" onRequestClose={() => setShowDetailsModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Complaint Details</Text>
            {selectedComplaint && (
              <ScrollView style={styles.modalScroll}>
                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Basic Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ID:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedComplaint.id}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Subject:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedComplaint.subject}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Category:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedComplaint.category}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Priority:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedComplaint.priority}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
                    <StatusBadge status={selectedComplaint.status} />
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Created:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{new Date(selectedComplaint.createdAt).toLocaleString()}</Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Description</Text>
                  <Text style={[styles.detailText, { color: colors.text }]}>{selectedComplaint.description}</Text>
                </View>

                {selectedComplaint.againstType && (
                  <View style={styles.detailSection}>
                    <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Related Entity</Text>
                    <View style={styles.detailRow}>
                      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Type:</Text>
                      <Text style={[styles.detailValue, { color: colors.text }]}>{selectedComplaint.againstType}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Reference:</Text>
                      {(() => {
                        const refType = selectedComplaint.againstType;
                        const refId = selectedComplaint.againstId;
                        return (
                          <TouchableOpacity
                            disabled={!refType || !refId}
                            onPress={() => refType && refId && navigateToRelated(refType, refId)}
                          >
                            <Text
                              style={[
                                styles.detailValue,
                                { color: refType && refId ? colors.primary : colors.text },
                              ]}
                            >
                              {refId ?? '—'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })()}
                    </View>
                    {selectedComplaint.againstName && (
                      <View style={styles.detailRow}>
                        <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Name:</Text>
                        <Text style={[styles.detailValue, { color: colors.text }]}>{selectedComplaint.againstName}</Text>
                      </View>
                    )}
                  </View>
                )}

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Assignment</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Assigned To:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedComplaint.assignedToName || 'Unassigned'}</Text>
                  </View>
                </View>

                {selectedComplaint.resolution && (
                  <View style={styles.detailSection}>
                    <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Resolution</Text>
                    <Text style={[styles.detailText, { color: colors.text }]}>{selectedComplaint.resolution}</Text>
                    {selectedComplaint.resolvedAt && (
                      <Text style={[styles.detailSub, { color: colors.textMuted }]}>
                        Resolved: {new Date(selectedComplaint.resolvedAt).toLocaleString()}
                      </Text>
                    )}
                  </View>
                )}

                {selectedComplaint.messages && selectedComplaint.messages.length > 0 && (
                  <View style={styles.detailSection}>
                    <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Messages</Text>
                    {selectedComplaint.messages.map((msg, idx) => (
                      <View key={idx} style={styles.messageRow}>
                        <Text style={[styles.messageAuthor, { color: colors.text }]}>{msg.author} ({msg.authorRole})</Text>
                        <Text style={[styles.messageText, { color: colors.textSecondary }]}>{msg.message}</Text>
                        <Text style={[styles.messageTime, { color: colors.textMuted }]}>{new Date(msg.at).toLocaleString()}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            )}

            <View style={styles.modalActions}>
              {selectedComplaint?.status === 'open' && (
                <>
                  <TouchableOpacity 
                    style={[styles.modalBtn, styles.assignBtn, { backgroundColor: colors.primary }]} 
                    onPress={() => {
                      setShowDetailsModal(false);
                      setShowAssignModal(true);
                    }}
                  >
                    <Text style={styles.modalBtnTextWhite}>Assign</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.modalBtn, styles.resolveBtn, { backgroundColor: colors.success }]} 
                    onPress={() => {
                      setShowDetailsModal(false);
                      setShowResolutionModal(true);
                    }}
                  >
                    <Text style={styles.modalBtnTextWhite}>Resolve</Text>
                  </TouchableOpacity>
                </>
              )}
              {selectedComplaint?.status === 'in-progress' && (
                <TouchableOpacity 
                  style={[styles.modalBtn, styles.resolveBtn, { backgroundColor: colors.success }]} 
                  onPress={() => {
                    setShowDetailsModal(false);
                    setShowResolutionModal(true);
                  }}
                >
                  <Text style={styles.modalBtnTextWhite}>Resolve</Text>
                </TouchableOpacity>
              )}
              {selectedComplaint?.status !== 'closed' && (
                <TouchableOpacity 
                  style={[styles.modalBtn, styles.closeBtn, { backgroundColor: colors.error }]} 
                  onPress={handleClose}
                >
                  <Text style={styles.modalBtnTextWhite}>Close</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity 
                style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} 
                onPress={() => setShowDetailsModal(false)}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Resolution Modal */}
      <Modal visible={showResolutionModal} transparent animationType="slide" onRequestClose={() => setShowResolutionModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Resolve Complaint</Text>
            <FormInput 
              label="Resolution Details *" 
              value={resolutionText} 
              onChangeText={setResolutionText} 
              placeholder="Describe how this complaint was resolved"
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} 
                onPress={() => {
                  setShowResolutionModal(false);
                  setResolutionText('');
                }}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.resolveBtn, { backgroundColor: colors.success }]} 
                onPress={handleResolve}
              >
                <Text style={styles.modalBtnTextWhite}>Resolve</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Assign Modal */}
      <Modal visible={showAssignModal} transparent animationType="slide" onRequestClose={() => setShowAssignModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Assign Complaint</Text>
            <FormInput 
              label="Assign To *" 
              value={assignedTo} 
              onChangeText={setAssignedTo} 
              placeholder="Enter admin name or ID"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} 
                onPress={() => {
                  setShowAssignModal(false);
                  setAssignedTo('');
                }}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.assignBtn, { backgroundColor: colors.primary }]} 
                onPress={handleAssign}
              >
                <Text style={styles.modalBtnTextWhite}>Assign</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  tabScroll: { marginTop: 8 },
  tabContent: { paddingHorizontal: 16, paddingRight: 24, gap: 8 },
  tabChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  tabChipText: { fontSize: 13, fontWeight: '600' },
  filterScroll: { marginTop: 8 },
  filterContent: { paddingHorizontal: 16, paddingRight: 24, gap: 8 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  filterChipText: { fontSize: 13, fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 96 },
  complaintCard: { padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 12 },
  complaintHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  complaintId: { fontSize: 14, fontWeight: '700' },
  complaintSubject: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  complaintMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  complaintCategory: { fontSize: 12, textTransform: 'capitalize' },
  complaintDate: { fontSize: 11 },
  complaintAssigned: { fontSize: 12, fontWeight: '500' },
  contactsCard: { margin: 16, borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 8 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  contactRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  contactLabel: { fontSize: 12 },
  contactValue: { fontSize: 15, fontWeight: '600', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginHorizontal: 20, marginTop: 16, marginBottom: 10 },
  faqCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16 },
  faqItem: { paddingVertical: 16 },
  faqQ: { fontSize: 15, fontWeight: '600', marginBottom: 6 },
  faqA: { fontSize: 13, lineHeight: 20 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '90%' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },
  modalScroll: { marginBottom: 20 },
  detailSection: { marginBottom: 20, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: '#E0DCD5' },
  detailSectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  detailLabel: { fontSize: 13, flex: 1 },
  detailValue: { fontSize: 14, flex: 2, textAlign: 'right', fontWeight: '500' },
  detailText: { fontSize: 14, lineHeight: 20 },
  detailSub: { fontSize: 12, marginTop: 4 },
  messageRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E0DCD5' },
  messageAuthor: { fontSize: 13, fontWeight: '600' },
  messageText: { fontSize: 14, marginTop: 4 },
  messageTime: { fontSize: 11, marginTop: 2 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { borderWidth: 1, backgroundColor: 'transparent' },
  assignBtn: { borderWidth: 1 },
  resolveBtn: { borderWidth: 1 },
  closeBtn: { borderWidth: 1 },
  modalBtnText: { fontSize: 15, fontWeight: '600' },
  modalBtnTextWhite: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});

export default Support;
