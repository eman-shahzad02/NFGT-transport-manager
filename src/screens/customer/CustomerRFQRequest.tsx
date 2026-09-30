import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Quotation } from '../../types/data';
import {
  QUOTATION_SERVICE_LABELS,
  QuotationServiceType,
  submitRFQ,
} from '../../services/quotationService';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import FormInput from '../../components/forms/FormInput';
import ChipGroup from '../../components/ui/ChipGroup';
import PrimaryButton from '../../components/ui/PrimaryButton';
import SecondaryButton from '../../components/ui/SecondaryButton';
import Icon from '../../components/Icon';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerRFQRequest'>;

const serviceOptions = Object.entries(QUOTATION_SERVICE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const CustomerRFQRequest: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const goBack = useBackNavigation(() =>
    navigation.navigate('CustomerTabs', { screen: 'CustomerHome' })
  );

  const [serviceType, setServiceType] = useState<QuotationServiceType>('project_logistics');
  const [scopeDescription, setScopeDescription] = useState('');
  const [siteLocation, setSiteLocation] = useState('');
  const [requestedDate, setRequestedDate] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [attachmentUris, setAttachmentUris] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      Alert.alert('Photo access needed', 'Allow photo access to attach pictures of the site or equipment.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.6,
      base64: false,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setAttachmentUris([...attachmentUris, result.assets[0].uri]);
    }
  };

  const removePhoto = (uri: string) => {
    setAttachmentUris(attachmentUris.filter(item => item !== uri));
  };

  const submit = async () => {
    if (!user) return;
    if (!scopeDescription.trim()) {
      Alert.alert('Scope required', 'Describe the work you need so operations can price it.');
      return;
    }
    setSubmitting(true);
    try {
      const quotation: Quotation = await submitRFQ(user, {
        serviceType,
        scopeDescription,
        siteLocation,
        requestedDate,
        companyName,
        attachmentUris,
      });
      navigation.replace('CustomerRFQDetails', { quotationId: quotation.id });
    } catch (error) {
      console.error('Error submitting quotation request:', error);
      Alert.alert('Request not sent', 'Please check the details and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader
        title="Request a Quote"
        subtitle="Project logistics, lifting and relocation"
        icon="quotation"
        showBackButton
        isModal
        onBackPress={goBack}
        safeAreaTop={false}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>What do you need?</Text>
        <ChipGroup
          items={serviceOptions}
          selectedValues={[serviceType]}
          onChange={values => setServiceType(values[0] as QuotationServiceType)}
          style={styles.chipWrap}
        />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Scope of work</Text>
        <FormInput
          label="Describe the job"
          required
          value={scopeDescription}
          onChangeText={setScopeDescription}
          placeholder="e.g. Move a 2.5 MVA transformer from Jebel Ali to the Expo Site substation pad with offloading and shunting"
          multiline
          numberOfLines={5}
        />
        <FormInput
          label="Site location"
          value={siteLocation}
          onChangeText={setSiteLocation}
          placeholder="e.g. ICAD Gate 4, Abu Dhabi"
          autoCapitalize="words"
        />
        <FormInput
          label="Requested date (YYYY-MM-DD)"
          value={requestedDate}
          onChangeText={setRequestedDate}
          placeholder="e.g. 2026-10-05"
          helperText="Optional - the date you need the work completed."
        />
        <FormInput
          label="Company name (optional)"
          value={companyName}
          onChangeText={setCompanyName}
          placeholder="e.g. Gulf Horizon Contracting LLC"
          autoCapitalize="words"
          helperText="For B2B project logistics enquiries."
        />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Attachments</Text>
        <TouchableOpacity
          onPress={pickPhoto}
          style={[styles.photoButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityRole="button"
          accessibilityLabel="Add job attachment"
        >
          <Icon name="camera" size={22} color={colors.accent} />
          <View style={styles.photoButtonText}>
            <Text style={[styles.photoButtonTitle, { color: colors.text }]}>Add a photo</Text>
            <Text style={[styles.photoButtonSubtitle, { color: colors.textSecondary }]}>Optional - site, equipment or drawings</Text>
          </View>
          <Icon name="chevron-right" size={18} color={colors.textMuted} />
        </TouchableOpacity>
        {attachmentUris.length > 0 && (
          <View style={styles.previewRow}>
            {attachmentUris.map(uri => (
              <TouchableOpacity key={uri} onPress={() => removePhoto(uri)} accessibilityRole="button" accessibilityLabel="Remove attachment">
                <Image source={{ uri }} style={styles.preview} />
                <View style={[styles.previewRemove, { backgroundColor: colors.error }]}>
                  <Icon name="close" size={12} color={colors.surfaceLight} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="info" size={18} color={colors.info} />
          <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
            Operations will review your request and come back with a priced quotation.
          </Text>
        </View>
        <PrimaryButton
          title="Submit Request"
          onPress={submit}
          loading={submitting}
          icon="check"
          style={styles.submitButton}
        />
        <SecondaryButton
          title="Cancel"
          onPress={() => navigation.goBack()}
          variant="ghost"
          fullWidth
          style={styles.cancelButton}
        />
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: 10, marginBottom: 2 },
  chipWrap: { paddingHorizontal: 0, marginBottom: 8 },
  photoButton: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 13, minHeight: 58 },
  photoButtonText: { flex: 1 },
  photoButtonTitle: { fontSize: 14, fontWeight: '700' },
  photoButtonSubtitle: { fontSize: 12, marginTop: 2 },
  previewRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  preview: { width: 72, height: 72, borderRadius: 10 },
  previewRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 10, padding: 11, marginTop: 16 },
  summaryText: { flex: 1, fontSize: 12, lineHeight: 17 },
  submitButton: { marginTop: 18 },
  cancelButton: { marginTop: 8 },
});

export default CustomerRFQRequest;
