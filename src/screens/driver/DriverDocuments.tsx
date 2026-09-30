import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  addDriverDocument,
  DOCUMENT_TYPES,
  loadDriverSnapshot,
} from '../../services/driverService';
import { dataRepository } from '../../services/dataRepository';
import {
  normalizeDocType,
  resolveDocumentType,
} from '../../services/documentService';
import { DriverStackParamList } from '../../types/navigation';
import { DriverDocument } from '../../types/data';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import EmptyState from '../../components/ui/EmptyState';
import { DriverScreenHeader } from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = NativeStackScreenProps<DriverStackParamList, 'DriverDocuments'>;

const DOC_TYPE_ICONS: Record<string, 'driver' | 'vehicle' | 'profile' | 'check-circle'> = {
  'Driving License': 'driver',
  'Vehicle Registration': 'vehicle',
      'Emirates ID / ID Card': 'profile',
  'Insurance Papers': 'check-circle',
};

/**
 * Document upload & management.
 * Images are picked via expo-image-picker; a local uri reference plus metadata
 * is persisted in AsyncStorage through the shared repository.
 */
const DriverDocuments: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<DriverDocument[]>([]);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [viewerDoc, setViewerDoc] = useState<DriverDocument | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DriverDocument | null>(null);
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snapshot = await loadDriverSnapshot(user);
      setDocuments(snapshot.documents);
    } catch (error) {
      console.error('Error loading documents:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const pickImage = async (
    docType: string,
    source: 'camera' | 'library'
  ) => {
    if (!user?.driverId) return;
    const permission = source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      setNotice(
        source === 'camera'
          ? 'Camera permission is required to capture documents.'
          : 'Photo library permission is required to attach documents.'
      );
      return;
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.5 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.5,
          });

    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];

    setUploadingType(docType);
    setNotice('');
    try {
      await addDriverDocument({
        driverId: user.driverId,
        type: docType,
        uri: asset.uri,
        fileName: asset.fileName ?? `${docType.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}.jpg`,
        sizeKb: asset.fileSize ? Math.round(asset.fileSize / 1024) : undefined,
      });
      await load();
    } catch (error) {
      console.error('Failed to save document:', error);
      setNotice('Upload failed. Please try again.');
    } finally {
      setUploadingType(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await dataRepository.deleteDriverDocument(target.id);
      await load();
    } catch (error) {
      console.error('Failed to delete document:', error);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        title="My Documents"
        subtitle="License, papers & ID"
        showBackButton
        onBackPress={goBack}
      />

      {notice !== '' && (
        <View style={[styles.noticeBar, { backgroundColor: `${colors.warning}1A` }]}>
          <Icon name="warning" size={16} color={colors.warning} />
          <Text style={[styles.noticeText, { color: colors.warning }]}>{notice}</Text>
          <TouchableOpacity hitSlop={{ top: 6 }} onPress={() => setNotice('')}>
            <Icon name="close" size={15} color={colors.warning} />
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <LoadingState message="Loading documents…" />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {DOCUMENT_TYPES.map(docType => {
            const resolved = normalizeDocType(docType);
            const docs = documents.filter(d =>
              resolved ? resolveDocumentType(d) === resolved : d.type === docType
            );
            const uploading = uploadingType === docType;
            return (
              <View
                key={docType}
                style={[
                  styles.typeCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.typeHeaderRow}>
                  <View
                    style={[
                      styles.typeIconWrap,
                      { backgroundColor: `${colors.primary}14` },
                    ]}
                  >
                    <Icon
                      name={DOC_TYPE_ICONS[docType] ?? 'documents'}
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.typeTitle, { color: colors.text }]}>
                      {docType}
                    </Text>
                    <Text style={[styles.typeCount, { color: colors.textSecondary }]}>
                      {docs.length > 0
                        ? `${docs.length} file${docs.length > 1 ? 's' : ''} on file`
                        : 'Not uploaded yet'}
                    </Text>
                  </View>

                  {uploading ? (
                    <ActivityIndicator color={colors.accent} />
                  ) : (
                    <View style={styles.uploadBtnsRow}>
                      <TouchableOpacity
                        style={[
                          styles.pickBtn,
                          { borderColor: colors.border, backgroundColor: colors.background },
                        ]}
                        onPress={() => pickImage(docType, 'camera')}
                      >
                        <Icon name="camera" size={17} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.pickBtn,
                          { borderColor: colors.accent, backgroundColor: colors.accent },
                        ]}
                        onPress={() => pickImage(docType, 'library')}
                      >
                        <Icon name="add" size={17} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>

                {docs.map(doc => (
                  <TouchableOpacity
                    key={doc.id}
                    style={[styles.docRow, { borderTopColor: colors.border }]}
                    onPress={() => setViewerDoc(doc)}
                    activeOpacity={0.75}
                  >
                    {doc.uri ? (
                      <Image source={{ uri: doc.uri }} style={styles.thumb} />
                    ) : (
                      <View style={[styles.thumb, styles.thumbFallback]} />
                    )}
                    <View style={styles.flex1}>
                      <Text style={[styles.docName, { color: colors.text }]} numberOfLines={1}>
                        {doc.fileName ?? doc.id}
                      </Text>
                      <Text style={[styles.docMeta, { color: colors.textSecondary }]}>
                        Uploaded {doc.uploadedAt.slice(0, 10)}
                        {doc.sizeKb ? ` · ${doc.sizeKb} KB` : ''}
                      </Text>
                    </View>
                    <Icon name="eye" size={17} color={colors.textSecondary} />
                    <TouchableOpacity
                      hitSlop={{ top: 8, bottom: 8, left: 8 }}
                      onPress={() => setDeleteTarget(doc)}
                    >
                      <Icon name="delete" size={17} color={colors.error} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Full-screen viewer */}
      <Modal
        visible={viewerDoc !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerDoc(null)}
      >
        <View style={styles.viewerOverlay}>
          <TouchableOpacity style={styles.viewerClose} onPress={() => setViewerDoc(null)}>
            <Icon name="close-circle" size={30} color="#FFFFFF" />
          </TouchableOpacity>
          {viewerDoc && (
            <>
              <Image
                source={{ uri: viewerDoc.uri }}
                style={styles.viewerImage}
                resizeMode="contain"
              />
              <Text style={styles.viewerCaption}>
                {viewerDoc.type} · uploaded {viewerDoc.uploadedAt.slice(0, 10)}
              </Text>
            </>
          )}
        </View>
      </Modal>

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete document?"
        message={
          deleteTarget
            ? `"${deleteTarget.fileName ?? deleteTarget.type}" will be removed from your file.`
            : ''
        }
        confirmText="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      {documents.length === 0 && !loading && (
        <View style={styles.emptyHintWrap}>
          <EmptyState
            icon="documents"
            title="Your file is empty"
            message="Keep your driving license, vehicle registration and ID current — upload photos using the camera or gallery buttons above."
          />
        </View>
      )}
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
  },
  noticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  typeCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 12,
  },
  typeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  typeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  typeCount: {
    fontSize: 11.5,
    marginTop: 1,
  },
  uploadBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pickBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 10,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  thumbFallback: {
    backgroundColor: 'rgba(127,127,127,0.2)',
  },
  docName: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  docMeta: {
    fontSize: 11.5,
    marginTop: 1,
  },
  viewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  viewerClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
  },
  viewerImage: {
    width: '100%',
    height: '80%',
  },
  viewerCaption: {
    color: '#FFFFFF',
    fontSize: 13,
    marginTop: 12,
    opacity: 0.85,
  },
  emptyHintWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
});

export default DriverDocuments;




