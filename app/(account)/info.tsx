import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../utils/ThemeContext';
import { auth, db } from '@/utils/firebaseConfig';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

// ✅ Built-in avatars
const avatars: Record<string, any> = {
  boy: require('@/assets/images/boy.png'),
  girl: require('@/assets/images/girl.png'),
};

export default function AccountInfoPage() {
  const router = useRouter();
  const [profileImage, setProfileImage] = useState<any>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const { isDarkMode } = useTheme();
  const user = auth.currentUser;
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  useEffect(() => {
    const fetchUserInfo = async () => {
      if (!user) return;
      try {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as any;
          setName(data.name || 'No Name');
          setPhone(data.phoneNumber || data.phone || user.phoneNumber || '');
          if (data.avatarChoice && avatars[data.avatarChoice]) {
            setProfileImage(avatars[data.avatarChoice]);
          }
        } else {
          setName(user.displayName || 'No Name');
          setPhone(user.phoneNumber || '');
        }
      } catch (error) {
        setName('Error loading profile');
      } finally {
        setLoading(false);
      }
    };
    fetchUserInfo();
  }, []);

  const chooseAvatar = async (choice: 'boy' | 'girl') => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { avatarChoice: choice });
      setProfileImage(avatars[choice]);
      setShowAvatarPicker(false);
      Alert.alert('Success', 'Avatar updated!');
    } catch (e) {
      Alert.alert('Error', 'Failed to update avatar.');
    }
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isDarkMode ? '#222' : '#ff894b' },
      ]}
    >
      <View style={[styles.card, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}>
        {/* Avatar */}
        <TouchableOpacity
          style={styles.avatarContainer}
          onPress={() => setShowAvatarPicker(true)}
        >
          <Image
            source={profileImage || require('@/assets/images/placeholder.png')}
            style={styles.avatar}
          />
          <View style={styles.cameraIcon}>
            <MaterialIcons name="cached" size={16} color="#fff" />
          </View>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator size="large" color="#FF6347" style={{ marginTop: 10 }} />
        ) : (
          <>
            <Text style={[styles.name, { color: isDarkMode ? '#fff' : '#333' }]}>{name}</Text>
            <Text style={[styles.email, { color: isDarkMode ? '#ccc' : '#666' }]}>{user?.email || 'No email'}</Text>
            {phone ? (
              <Text style={[styles.phone, { color: isDarkMode ? '#ccc' : '#666' }]}>Phone: {phone}</Text>
            ) : (
              <Text style={[styles.phone, { color: '#d9534f' }]}>No phone number linked</Text>
            )}
          </>
        )}

        {/* Options */}
        <TouchableOpacity
          style={styles.option}
          onPress={() => router.push('/(account)/password')}
        >
          <MaterialIcons name="lock" size={20} color="#FF6347" />
          <View style={styles.optionText}>
            <Text style={[styles.optionTitle, { color: isDarkMode ? '#fff' : '#333' }]}>
              Password & Security
            </Text>
            <Text style={[styles.optionSubtitle, { color: isDarkMode ? '#aaa' : '#777' }]}>
              Update your password and security settings
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={isDarkMode ? '#999' : '#ccc'} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.option}
          onPress={() => router.push('/(account)/email')}
        >
          <MaterialIcons name="email" size={20} color="#FF6347" />
          <View style={styles.optionText}>
            <Text style={[styles.optionTitle, { color: isDarkMode ? '#fff' : '#333' }]}>
              Email & Phone Settings
            </Text>
            <Text style={[styles.optionSubtitle, { color: isDarkMode ? '#aaa' : '#777' }]}>
              Manage your contact information
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={isDarkMode ? '#999' : '#ccc'} />
        </TouchableOpacity>
      </View>

      {/* Avatar Picker Modal */}
      <Modal visible={showAvatarPicker} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContainer,
              { backgroundColor: isDarkMode ? '#333' : '#fff' },
            ]}
          >
            <Text style={[styles.modalTitle, { color: isDarkMode ? '#fff' : '#000' }]}>
              Choose Your Avatar
            </Text>

            <View style={styles.avatarRow}>
              <TouchableOpacity onPress={() => chooseAvatar('boy')} style={styles.avatarChoice}>
                <Image source={avatars.boy} style={styles.avatarOption} />
                <Text style={[styles.avatarLabel, { color: isDarkMode ? '#fff' : '#000' }]}>
                  Boy Farmer
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => chooseAvatar('girl')} style={styles.avatarChoice}>
                <Image source={avatars.girl} style={styles.avatarOption} />
                <Text style={[styles.avatarLabel, { color: isDarkMode ? '#fff' : '#000' }]}>
                  Girl Farmer
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={() => setShowAvatarPicker(false)} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', paddingTop: 30 },
  card: { borderRadius: 16, padding: 20, width: '90%' },
  avatarContainer: { alignSelf: 'center', position: 'relative', marginBottom: 10 },
  avatar: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#eee',
    borderWidth: 2, borderColor: '#FF6347',
  },
  cameraIcon: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#FF6347', borderRadius: 12, padding: 4 },
  name: { fontSize: 18, fontWeight: 'bold', alignSelf: 'center', marginTop: 10 },
  email: { fontSize: 14, alignSelf: 'center', marginBottom: 4 },
  phone: { fontSize: 14, alignSelf: 'center', marginBottom: 15 },

  option: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  optionText: { flex: 1, marginLeft: 10 },
  optionTitle: { fontSize: 16, fontWeight: '600' },
  optionSubtitle: { fontSize: 12 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  modalContainer: { borderRadius: 16, padding: 20, alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%' },
  avatarChoice: { alignItems: 'center' },
  avatarOption: { width: 80, height: 80, borderRadius: 40, marginBottom: 8 },
  avatarLabel: { fontSize: 14, fontWeight: '500' },
  cancelButton: { marginTop: 20, paddingVertical: 10, paddingHorizontal: 20 },
  cancelText: { color: '#FF6347', fontWeight: '600', fontSize: 14, textAlign: 'center' },
});
