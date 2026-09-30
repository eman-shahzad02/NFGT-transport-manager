import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverStackParamList } from '../../types/navigation';
import { dataRepository } from '../../services/dataRepository';
import { saveDriverProfile } from '../../services/driverService';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { Avatar, DriverScreenHeader } from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type EditProfileProps = NativeStackScreenProps<
  DriverStackParamList,
  'DriverEditProfile'
>;

const DriverEditProfile: React.FC<EditProfileProps> = ({ navigation }) => {
  const { user, refreshUser } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [license, setLicense] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('-');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoChanged, setPhotoChanged] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [saving, setSaving] = useState(false);
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [drivers, vehicles] = await Promise.all([
        dataRepository.getDrivers(),
        dataRepository.getVehicles(),
      ]);
      const mine =
        drivers.find(d => d.id === user.driverId) ??
        drivers.find(d => d.name === user.name);
      if (mine) {
        setName(mine.name);
        setPhone(mine.phone);
        setAddress(mine.address ?? '');
        setLicense(mine.license);
        setPhotoUri(mine.photoUri ?? null);
      }
      const vehicle = vehicles.find(
        v => v.driver === mine?.name || v.driver === user.name
      );
      if (vehicle) setVehicleNumber(`${vehicle.number} · ${vehicle.type}`);
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const changePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      Alert.alert(
        'Permission needed',
        'Allow photo library access to set a profile picture.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.5,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled || result.assets.length === 0) return;
    setPhotoUri(result.assets[0].uri);
    setPhotoChanged(true);
  };

  const handleSave = async () => {
    if (!user) return;
    const nextErrors: { name?: string; phone?: string } = {};
    if (!name.trim()) nextErrors.name = 'Name is required.';
    if (!phone.trim()) nextErrors.phone = 'Phone number is required.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await saveDriverProfile(user, {
        name: name.trim(),
        phone: phone.trim(),
        address,
        photoUri:
          photoChanged ? photoUri : undefined,
      });
      await refreshUser?.();
      Alert.alert(
        'Profile updated',
        'Your changes now show everywhere your driver profile appears.'
      );
      navigation.goBack();
    } catch (error) {
      console.error('Failed to save profile:', error);
      Alert.alert('Save failed', 'Could not save your profile. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <DriverScreenHeader title="Edit Profile" showBackButton onBackPress={goBack} />
        <LoadingState message="Loading profile…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader title="Edit Profile" subtitle="Shown across the platform" showBackButton onBackPress={goBack} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Photo */}
        <View style={styles.photoSection}>
          <TouchableOpacity onPress={changePhoto} activeOpacity={0.8}>
            <Avatar uri={photoUri} name={name || user?.name || 'DR'} size={96} />
            <View style={[styles.photoEditBadge, { backgroundColor: colors.accent }]}>
              <Icon name="camera" size={14} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
          <Text style={[styles.photoHint, { color: colors.textSecondary }]}>
            Tap the camera to change your photo
          </Text>
        </View>

        {/* Fields */}
        <FormInput
          label="Full Name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Ali Raza"
          error={errors.name}
        />
        <FormInput
          label="Phone Number *"
          value={phone}
          onChangeText={setPhone}
                    placeholder="e.g. 050-1234567"
          keyboardType="phone-pad"
          error={errors.phone}
        />
        <FormInput
          label="Address"
          value={address}
          onChangeText={setAddress}
          placeholder="City / area"
        />

        {/* Read-only assignment info */}
        <View
          style={[
            styles.readonlyCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.readonlyRow}>
            <Icon name="driver" size={17} color={colors.textSecondary} />
            <Text style={[styles.readonlyLabel, { color: colors.textSecondary }]}>License</Text>
            <Text style={[styles.readonlyValue, { color: colors.text }]}>{license || '-'}</Text>
          </View>
          <View style={[styles.readonlyRow, { borderTopColor: colors.border }]}>
            <Icon name="vehicle" size={17} color={colors.textSecondary} />
            <Text style={[styles.readonlyLabel, { color: colors.textSecondary }]}>
              Assigned Vehicle
            </Text>
            <Text style={[styles.readonlyValue, { color: colors.text }]}>{vehicleNumber}</Text>
          </View>
          <Text style={[styles.readonlyNote, { color: colors.textMuted }]}>
            License and vehicle assignment are managed by fleet operations.
          </Text>
        </View>

        <PrimaryButton
          title={saving ? 'Saving…' : 'Save Changes'}
          onPress={handleSave}
          disabled={saving}
          style={styles.saveBtn}
        />
        <Text style={[styles.syncNote, { color: colors.textMuted }]}>
          Name changes propagate to your trips and orders, including the
          customer tracking screen.
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  photoSection: {
    alignItems: 'center',
    marginVertical: 20,
  },
  photoEditBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  photoHint: {
    fontSize: 12,
    marginTop: 8,
  },
  readonlyCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginTop: 4,
    marginBottom: 20,
  },
  readonlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    paddingVertical: 12,
  },
  readonlyLabel: {
    fontSize: 13.5,
    flex: 1,
  },
  readonlyValue: {
    fontSize: 13.5,
    fontWeight: '700',
    maxWidth: '50%',
    textAlign: 'right',
  },
  readonlyNote: {
    fontSize: 11,
    fontStyle: 'italic',
    paddingVertical: 10,
    borderTopWidth: 0,
  },
  saveBtn: {
    marginTop: 6,
  },
  syncNote: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
});

export default DriverEditProfile;


