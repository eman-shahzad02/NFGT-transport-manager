import React, { useState } from 'react';
import {
  Alert,
  Image,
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
import { RecoveryRequest } from '../../types/data';
import {
  createRequest,
  RECOVERY_ISSUE_LABELS,
  RECOVERY_TOW_LABELS,
} from '../../services/recoveryService';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import FormInput from '../../components/forms/FormInput';
import ChipGroup from '../../components/ui/ChipGroup';
import PrimaryButton from '../../components/ui/PrimaryButton';
import SecondaryButton from '../../components/ui/SecondaryButton';
import Icon from '../../components/Icon';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerRecoveryRequest'>;

const issueOptions = Object.entries(RECOVERY_ISSUE_LABELS).map(([value, label]) => ({ value, label }));
const towOptions = Object.entries(RECOVERY_TOW_LABELS).map(([value, label]) => ({ value, label }));

const CustomerRecoveryRequest: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const goBack = useBackNavigation(() =>
    navigation.navigate('CustomerTabs', { screen: 'CustomerHome' })
  );
  const [issueType, setIssueType] = useState<RecoveryRequest['issueType']>('breakdown');
  const [towType, setTowType] = useState<RecoveryRequest['towType']>('flatbed');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [address, setAddress] = useState('');
  const [destination, setDestination] = useState('');
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      Alert.alert('Photo access needed', 'Allow photo access to attach an image of the vehicle or issue.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.6,
      base64: false,
    });
    if (!result.canceled && result.assets[0]?.uri) setPhotoUris([result.assets[0].uri]);
  };

  const submit = async () => {
    if (!user) return;
    if (!address.trim()) {
      Alert.alert('Location required', 'Enter the address where the vehicle needs assistance.');
      return;
    }
    setSubmitting(true);
    try {
      const request = await createRequest(user, {
        issueType,
        towType,
        vehicleMake,
        vehicleModel,
        vehiclePlate,
        issueDescription,
        photoUris,
        location: { lat: 0, lng: 0, address: address.trim() },
        destination: destination.trim() ? { lat: 0, lng: 0, address: destination.trim() } : undefined,
      });
      navigation.replace('CustomerRecoveryTracking', { requestId: request.id });
    } catch (error) {
      console.error('Error creating recovery request:', error);
      Alert.alert('Request not sent', 'Please check the details and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <ScreenHeader
        title="Car Recovery"
        subtitle="Request roadside assistance"
        icon="tow-truck"
        showBackButton
        isModal
        onBackPress={goBack}
        safeAreaTop={false}
      />
      <View style={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>What happened?</Text>
        <ChipGroup
          items={issueOptions}
          selectedValues={[issueType]}
          onChange={values => setIssueType(values[0] as RecoveryRequest['issueType'])}
        />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recovery type</Text>
        <ChipGroup
          items={towOptions}
          selectedValues={[towType]}
          onChange={values => setTowType(values[0] as RecoveryRequest['towType'])}
        />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Vehicle details</Text>
        <FormInput label="Make" value={vehicleMake} onChangeText={setVehicleMake} placeholder="e.g. Toyota" autoCapitalize="words" />
        <FormInput label="Model" value={vehicleModel} onChangeText={setVehicleModel} placeholder="e.g. Land Cruiser" autoCapitalize="words" />
        <FormInput label="Registration / plate" value={vehiclePlate} onChangeText={setVehiclePlate} placeholder="e.g. AD-1024" autoCapitalize="characters" />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Issue details</Text>
        <FormInput label="Description" value={issueDescription} onChangeText={setIssueDescription} placeholder="Tell the recovery team what happened" multiline numberOfLines={4} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Location</Text>
        <FormInput label="Pickup address" required value={address} onChangeText={setAddress} placeholder="e.g. Mussafah Industrial Area, Abu Dhabi" autoCapitalize="words" helperText="Address entry is used for now. A live map pin will be added with the maps phase." />
        <FormInput label="Destination / drop-off (optional)" value={destination} onChangeText={setDestination} placeholder="e.g. Al Reef Auto Workshop, Abu Dhabi" autoCapitalize="words" />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Photos</Text>
        <TouchableOpacity onPress={pickPhoto} style={[styles.photoButton, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="button" accessibilityLabel="Add recovery photo">
          <Icon name="camera" size={22} color={colors.accent} />
          <View style={styles.photoButtonText}><Text style={[styles.photoButtonTitle, { color: colors.text }]}>Add a photo</Text><Text style={[styles.photoButtonSubtitle, { color: colors.textSecondary }]}>Optional · vehicle or issue</Text></View>
          <Icon name="chevron-right" size={18} color={colors.textMuted} />
        </TouchableOpacity>
        {photoUris.length > 0 && <View style={styles.previewRow}>{photoUris.map(uri => <Image key={uri} source={{ uri }} style={styles.preview} />)}</View>}
        <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}><Icon name="info" size={18} color={colors.info} /><Text style={[styles.summaryText, { color: colors.textSecondary }]}>Operations will review your request and assign a driver and recovery vehicle.</Text></View>
        <PrimaryButton title="Submit Recovery Request" onPress={submit} loading={submitting} icon="check" style={styles.submitButton} />
        <SecondaryButton title="Cancel" onPress={() => navigation.goBack()} variant="ghost" fullWidth style={styles.cancelButton} />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: 10, marginBottom: 2 },
  photoButton: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 13, minHeight: 58 },
  photoButtonText: { flex: 1 },
  photoButtonTitle: { fontSize: 14, fontWeight: '700' },
  photoButtonSubtitle: { fontSize: 12, marginTop: 2 },
  previewRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  preview: { width: 72, height: 72, borderRadius: 10 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 10, padding: 11, marginTop: 16 },
  summaryText: { flex: 1, fontSize: 12, lineHeight: 17 },
  submitButton: { marginTop: 18 },
  cancelButton: { marginTop: 8 },
});

export default CustomerRecoveryRequest;
