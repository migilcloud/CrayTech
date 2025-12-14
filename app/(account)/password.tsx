import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useTheme } from '../../utils/ThemeContext';
import { auth } from '@/utils/firebaseConfig';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut,
} from 'firebase/auth';
import Toast from 'react-native-toast-message';
import { useRouter } from 'expo-router';

export default function PasswordPage() {
  const { isDarkMode } = useTheme();
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleConfirmSave = () => {
    Alert.alert(
      'Confirm Changes',
      'Are you sure you want to update your password?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes, Save', onPress: handleSave },
      ]
    );
  };

  const handleSave = async () => {
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      Toast.show({ type: 'error', text1: 'All fields are required.' });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      Toast.show({ type: 'error', text1: 'New passwords do not match.' });
      return;
    }

    try {
      const user = auth.currentUser;
      if (!user || !user.email) {
        Toast.show({ type: 'error', text1: 'No user is logged in.' });
        return;
      }

      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);

      Toast.show({ type: 'success', text1: 'Password changed successfully!' });

      setTimeout(async () => {
        await signOut(auth);
        router.replace('/'); // Redirect to login screen
      }, 1500);
    } catch (error: any) {
        console.error('Password update error:', error);

        let message = 'Something went wrong.';

        if (
          error.code === 'auth/wrong-password' ||
          error.code === 'auth/invalid-credential'
        ) {
          message = 'Incorrect current password.';
        } else if (error.code === 'auth/weak-password') {
          message = 'New password is too weak (min 6 characters).';
        }

        Toast.show({ type: 'error', text1: message });
      }
  };

  return (
    <View style={[styles.container, { backgroundColor: isDarkMode ? '#222' : '#ff894b' }]}>
      <Text style={[styles.header, { color: '#fff' }]}>Change Password</Text>

      <Text style={[styles.label, { color: '#fff' }]}>Current Password</Text>
      <TextInput
        style={[styles.input, { backgroundColor: isDarkMode ? '#444' : '#fff', color: isDarkMode ? '#fff' : '#000' }]}
        placeholder="Enter current password"
        secureTextEntry
        placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
        value={currentPassword}
        onChangeText={setCurrentPassword}
      />

      <Text style={[styles.label, { color: '#fff' }]}>New Password</Text>
      <TextInput
        style={[styles.input, { backgroundColor: isDarkMode ? '#444' : '#fff', color: isDarkMode ? '#fff' : '#000' }]}
        placeholder="Enter new password"
        secureTextEntry
        placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
        value={newPassword}
        onChangeText={setNewPassword}
      />

      <Text style={[styles.label, { color: '#fff' }]}>Confirm New Password</Text>
      <TextInput
        style={[styles.input, { backgroundColor: isDarkMode ? '#444' : '#fff', color: isDarkMode ? '#fff' : '#000' }]}
        placeholder="Confirm new password"
        secureTextEntry
        placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
        value={confirmNewPassword}
        onChangeText={setConfirmNewPassword}
      />

      <TouchableOpacity
        style={[styles.button, { backgroundColor: isDarkMode ? '#fff' : '#fff' }]}
        onPress={handleConfirmSave}
      >
        <Text style={[styles.buttonText, { color: '#FF6347' }]}>Save Changes</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  header: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  button: {
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 30,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
});
