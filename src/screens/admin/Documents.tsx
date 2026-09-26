import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Document, UAEDocumentType } from '../../types/data';
import {
  UAE_DOCUMENT_LABELS,
  UAE_DOCUMENT_TYPES,
} from '../../services/documentService';
import ScreenContainer from '../../components/ui/ScreenContainer';
import DataCard from '../../components/ui/DataCard';
import ConfirmModal from '../../components/ui/ConfirmModal';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import Icon from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';

type DocFilter = 'All' | 'pending' | 'verified' | 'rejected' | 'expiring' | 'expired';

const FILTERS: DocFilter[] = ['All', 'pending', 'verified', 'rejected', 'expiring', 'expired'];

const Documents: React.FC = () => {
  const { colors } = useTheme();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [filteredDocs, setFilteredDocs] = useState<Document[]>([]);
  const [filter, setFilter] = useState<DocFilter>('All');
  const [showDelete, setShowDelete] = useState(false);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    entityType: 'other' as Document['entityType'],
    entityId: '',
    docType: 'other' as UAEDocumentType,
    type: 'Other',
    fileName: '',
    issueDate: '',
    expiryDate: '',
  });

  /** Categories are the UAE statutory union — free text is no longer accepted. */
  const DOC_TYPES: UAEDocumentType[] = UAE_DOCUMENT_TYPES;
  const ENTITY_TYPES: { value: Document['entityType']; label: string }[] = [
    { value: 'customer', label: 'Customer' },
    { value: 'transporter', label: 'Transporter' },
    { value: 'driver', label: 'Driver' },
    { value: 'vehicle', label: 'Vehicle' },
    { value: 'load', label: 'Load' },
    { value: 'order', label: 'Order' },
    { value: 'invoice', label: 'Invoice' },
    { value: 'other', label: 'Company' },
  ];

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    applyFilter();
  }, [documents, filter]);

  const load = async () => {
    try {
      setDocuments(await dataRepository.getDocuments());
    } catch (e) {
      console.error('Error loading documents:', e);
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = () => {
    const today = new Date().toISOString().slice(0, 10);
    const alertDays = 30;
    const soon = new Date(Date.now() + alertDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    let filtered = [...documents];
    if (filter === 'pending') {
      filtered = filtered.filter(d => (d.verificationStatus ?? 'pending') === 'pending');
    } else if (filter === 'verified') {
      filtered = filtered.filter(d => d.verificationStatus === 'verified');
    } else if (filter === 'rejected') {
      filtered = filtered.filter(d => d.verificationStatus === 'rejected');
    } else if (filter === 'expiring') {
      filtered = filtered.filter(d => d.expiryDate && d.expiryDate > today && d.expiryDate <= soon);
    } else if (filter === 'expired') {
      filtered = filtered.filter(d => d.expiryDate && d.expiryDate < today);
    }
    setFilteredDocs(filtered);
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await dataRepository.deleteDocument(toDelete);
      setShowDelete(false);
      setToDelete(null);
      load();
    } catch (e) {
      console.error('Error deleting document:', e);
      Alert.alert('Error', 'Could not delete document');
    }
  };

  const handleVerify = async () => {
    if (!selectedDoc) return;
    try {
      await dataRepository.updateDocument(selectedDoc.id, {
        verificationStatus: 'verified',
        verifiedBy: 'admin',
        verifiedAt: new Date().toISOString(),
      });
      setShowVerifyModal(false);
      setSelectedDoc(null);
      load();
    } catch (e) {
      console.error('Error verifying document:', e);
      Alert.alert('Error', 'Could not verify document');
    }
  };

  const handleReject = async () => {
    if (!selectedDoc || !rejectReason.trim()) {
      Alert.alert('Reason required', 'Please enter a rejection reason');
      return;
    }
    try {
      await dataRepository.updateDocument(selectedDoc.id, {
        verificationStatus: 'rejected',
        rejectionReason: rejectReason,
        verifiedBy: 'admin',
        verifiedAt: new Date().toISOString(),
      });
      setShowRejectModal(false);
      setSelectedDoc(null);
      setRejectReason('');
      load();
    } catch (e) {
      console.error('Error rejecting document:', e);
      Alert.alert('Error', 'Could not reject document');
    }
  };

  /** Admin-side document registration. Files are referenced by name/uri in the local store. */
  const handleUploadDoc = async () => {
    const fileName = uploadForm.fileName.trim();
    const entityId = uploadForm.entityId.trim();
    if (!fileName) {
      Alert.alert('Missing file name', 'Enter the document file name.');
      return;
    }
    if (!entityId) {
      Alert.alert('Missing reference', 'Enter the ID of the entity this document belongs to.');
      return;
    }
    setSavingDoc(true);
    try {
      await dataRepository.addDocument({
        entityType: uploadForm.entityType,
        entityId,
        type: uploadForm.type,
        docType: uploadForm.docType,
        fileName,
        uri: `local://${fileName}`,
        uploadedAt: new Date().toISOString(),
        uploadedBy: 'admin',
        issueDate: uploadForm.issueDate.trim() || undefined,
        expiryDate: uploadForm.expiryDate.trim() || undefined,
        verificationStatus: 'pending',
      });
      setShowUpload(false);
      setUploadForm({ entityType: 'other', entityId: '', docType: 'other', type: 'Other', fileName: '', issueDate: '', expiryDate: '' });
      load();
      Alert.alert('Document added', `"${fileName}" is now pending verification.`);
    } catch (e) {
      console.error('Error adding document:', e);
      Alert.alert('Error', 'Could not add the document. Please try again.');
    } finally {
      setSavingDoc(false);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString();
    } catch {
      return dateStr;
    }
  };

  const getExpiryStatus = (doc: Document) => {
    if (!doc.expiryDate) return null;
    const today = new Date().toISOString().slice(0, 10);
    const alertDays = 30;
    const soon = new Date(Date.now() + alertDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    
    if (doc.expiryDate < today) return { status: 'expired', color: colors.error };
    if (doc.expiryDate <= soon) return { status: 'expiring', color: colors.warning };
    return { status: 'valid', color: colors.success };
  };

  const renderItem = ({ item }: { item: Document }) => (
    <DataCard 
      title={item.fileName} 
      subtitle={`${item.type} • ${item.entityType} ${item.entityId}`}
      onPress={() => {
        setSelectedDoc(item);
        setShowVerifyModal(true);
      }}
    >
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Uploaded:</Text>
        <Text style={[styles.value, { color: colors.text }]}>{formatDate(item.uploadedAt)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Size:</Text>
        <Text style={[styles.value, { color: colors.text }]}>{item.sizeKb ? `${item.sizeKb} KB` : '—'}</Text>
      </View>
      {item.issueDate && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Issue Date:</Text>
          <Text style={[styles.value, { color: colors.text }]}>{formatDate(item.issueDate)}</Text>
        </View>
      )}
      {item.expiryDate && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Expiry:</Text>
          <Text style={[styles.value, { color: colors.text }]}>{formatDate(item.expiryDate)}</Text>
        </View>
      )}
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Status:</Text>
        <StatusBadge status={item.verificationStatus ?? 'pending'} />
      </View>
      {getExpiryStatus(item) && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Expiry:</Text>
          <Text style={[styles.value, { color: getExpiryStatus(item)?.color }]}>{getExpiryStatus(item)?.status}</Text>
        </View>
      )}
      <TouchableOpacity
        style={styles.deleteLink}
        onPress={() => {
          setToDelete(item.id);
          setShowDelete(true);
        }}
      >
        <Icon name="delete" size={18} color={colors.error} />
        <Text style={[styles.deleteLinkText, { color: colors.error }]}>Delete</Text>
      </TouchableOpacity>
    </DataCard>
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading documents..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.titleRow}>
        <Text style={[styles.screenTitle, { color: colors.text }]}>Documents</Text>
        <TouchableOpacity
          style={[styles.uploadBtn, { backgroundColor: colors.primary }]}
          onPress={() => setShowUpload(true)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="add" size={20} color="#FFFFFF" />
          <Text style={styles.uploadBtnText}>Add</Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContent}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            style={[
              styles.chip,
              { borderColor: colors.border },
              filter === f && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.chipText, { color: filter === f ? '#FFFFFF' : colors.text }]}>
              {f === 'All' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <FlatList
        data={filteredDocs}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          !loading ? (
            <EmptyState icon="documents" title="No documents" message="Uploaded documents will appear here." />
          ) : null
        }
      />
      <ConfirmModal
        visible={showDelete}
        title="Delete Document"
        message="Are you sure you want to delete this document?"
        onCancel={() => setShowDelete(false)}
        onConfirm={handleDelete}
      />
      
      {/* Verify Modal */}
      <Modal visible={showVerifyModal} transparent animationType="slide" onRequestClose={() => setShowVerifyModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Verify Document</Text>
            {selectedDoc && (
              <ScrollView style={styles.modalScroll}>
                <View style={styles.detailRow}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>File:</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>{selectedDoc.fileName}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Type:</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>{selectedDoc.type}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Entity:</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>{selectedDoc.entityType} {selectedDoc.entityId}</Text>
                </View>
                {selectedDoc.issueDate && (
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Issue Date:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{formatDate(selectedDoc.issueDate)}</Text>
                  </View>
                )}
                {selectedDoc.expiryDate && (
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Expiry Date:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{formatDate(selectedDoc.expiryDate)}</Text>
                  </View>
                )}
              </ScrollView>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} 
                onPress={() => setShowVerifyModal(false)}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.rejectBtn, { backgroundColor: colors.error }]} 
                onPress={() => {
                  setShowVerifyModal(false);
                  setShowRejectModal(true);
                }}
              >
                <Text style={styles.modalBtnTextWhite}>Reject</Text>
              </TouchableOpacity>
              <PrimaryButton 
                title="Approve" 
                onPress={handleVerify}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Reject Modal */}
      <Modal visible={showRejectModal} transparent animationType="slide" onRequestClose={() => setShowRejectModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Reject Document</Text>
            <FormInput 
              label="Rejection Reason *" 
              value={rejectReason} 
              onChangeText={setRejectReason} 
              placeholder="Explain why this document is being rejected"
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} 
                onPress={() => {
                  setShowRejectModal(false);
                  setRejectReason('');
                }}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.rejectBtn, { backgroundColor: colors.error }]} 
                onPress={handleReject}
              >
                <Text style={styles.modalBtnTextWhite}>Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Upload / Add Document Modal */}
      <Modal visible={showUpload} transparent animationType="slide" onRequestClose={() => setShowUpload(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Add Document</Text>
            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={[styles.modalLabel, { color: colors.text }]}>Linked To</Text>
              <View style={styles.entityRow}>
                {ENTITY_TYPES.map((e) => (
                  <TouchableOpacity
                    key={e.value}
                    style={[styles.entityChip, { borderColor: colors.border }, uploadForm.entityType === e.value && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    onPress={() => setUploadForm({ ...uploadForm, entityType: e.value })}
                  >
                    <Text style={[styles.entityChipText, { color: uploadForm.entityType === e.value ? '#FFFFFF' : colors.text }]}>{e.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <FormInput label="Entity ID *" value={uploadForm.entityId} onChangeText={(t) => setUploadForm({ ...uploadForm, entityId: t })} placeholder="e.g. CU-001, DR-002, VEH-001" autoCapitalize="characters" />
              <Text style={[styles.modalLabel, { color: colors.text }]}>Document Category</Text>
              <View style={styles.entityRow}>
                {DOC_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.entityChip, { borderColor: colors.border }, uploadForm.docType === t && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    onPress={() => setUploadForm({ ...uploadForm, docType: t, type: UAE_DOCUMENT_LABELS[t] })}
                  >
                    <Text style={[styles.entityChipText, { color: uploadForm.docType === t ? '#FFFFFF' : colors.text }]}>{UAE_DOCUMENT_LABELS[t]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <FormInput label="File Name *" value={uploadForm.fileName} onChangeText={(t) => setUploadForm({ ...uploadForm, fileName: t })} placeholder="e.g. insurance-2026.pdf" autoCapitalize="none" />
              <FormInput label="Issue Date (YYYY-MM-DD)" value={uploadForm.issueDate} onChangeText={(t) => setUploadForm({ ...uploadForm, issueDate: t })} placeholder="YYYY-MM-DD" />
              <FormInput label="Expiry Date (YYYY-MM-DD)" value={uploadForm.expiryDate} onChangeText={(t) => setUploadForm({ ...uploadForm, expiryDate: t })} placeholder="YYYY-MM-DD" />
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowUpload(false)}>
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton title="Add Document" onPress={handleUploadDoc} loading={savingDoc} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  filterScroll: { marginTop: 8 },
  filterContent: { paddingHorizontal: 16, paddingRight: 24, gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  chipText: { fontSize: 13, fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 96 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  label: { fontSize: 13, flex: 1 },
  value: { fontSize: 14, flex: 2, textAlign: 'right', fontWeight: '500' },
  deleteLink: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 4 },
  deleteLinkText: { fontSize: 14, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '85%' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },
  modalScroll: { marginBottom: 20 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  detailLabel: { fontSize: 13, flex: 1 },
  detailValue: { fontSize: 14, flex: 2, textAlign: 'right', fontWeight: '500' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { borderWidth: 1, backgroundColor: 'transparent' },
  rejectBtn: { borderWidth: 1 },
  modalBtnText: { fontSize: 15, fontWeight: '600' },
  modalBtnTextWhite: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12 },
  screenTitle: { fontSize: 20, fontWeight: '700' },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, gap: 4 },
  uploadBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalLabel: { fontSize: 14, fontWeight: '500', marginBottom: 8 },
  entityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  entityChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, borderWidth: 1 },
  entityChipText: { fontSize: 12, fontWeight: '600' },
});

export default Documents;
