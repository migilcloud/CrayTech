import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { useTheme } from '../../utils/ThemeContext';
import { auth, db, database } from '@/utils/firebaseConfig';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import Toast from 'react-native-toast-message';
import { ref as rtdbRef, set as rtdbSet } from 'firebase/database';

const POND_ID = 'FnG68AEU5bdIMoBDXk5I';

export default function ContactSettingsPage() {
  const { isDarkMode } = useTheme();

  const [showEmailSection, setShowEmailSection] = useState(false);
  const [showPhoneSection, setShowPhoneSection] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');

  const [newPhone, setNewPhone] = useState('');
  const [currentPhone, setCurrentPhone] = useState<string | null>(null);

  useEffect(() => {
    const fetchPhone = async () => {
      const user = auth.currentUser;
      if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists() && userDoc.data().phoneNumber) {
          setCurrentPhone(userDoc.data().phoneNumber);
        }
      }
    };
    fetchPhone();
  }, []);

  // === EMAIL (with verification) ===
  const confirmEmailChange = async () => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      Toast.show({ type: 'error', text1: 'No logged-in user.' });
      return;
    }

    if (!newEmail.trim()) {
      Toast.show({ type: 'error', text1: 'Please enter a new email.' });
      return;
    }

    try {
      // Step 1 – reauthenticate first
      const credential = EmailAuthProvider.credential(user.email, passwordInput);
      await reauthenticateWithCredential(user, credential);

      // Step 2 – send verification link to new email
      await verifyBeforeUpdateEmail(user, newEmail.trim());

      // Step 3 – (Optionally) mirror in Firestore so UI shows the pending change
      await updateDoc(doc(db, 'users', user.uid), { email: newEmail.trim() });

      Toast.show({
        type: 'success',
        text1: 'Verification sent!',
        text2: 'Check your new email to confirm the change.',
      });

      setNewEmail('');
      setPasswordInput('');
      setShowPasswordModal(false);
    } catch (error: any) {
      console.error('[Email change error]', error);
      let message = 'Something went wrong.';
      if (
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        message = 'Incorrect password.';
      } else if (error.code === 'auth/email-already-in-use') {
        message = 'That email is already in use.';
      } else if (error.code === 'auth/invalid-email') {
        message = 'That email is invalid.';
      } else if (error.code === 'auth/requires-recent-login') {
        message = 'Please log out and sign in again, then retry.';
      }
      Toast.show({ type: 'error', text1: message });
    }
  };

  // === PHONE (simple save without OTP) ===
  const savePhoneNumber = async () => {
    const user = auth.currentUser;
    if (!user) {
      Toast.show({ type: 'error', text1: 'No logged-in user.' });
      return;
    }

    if (!newPhone.trim()) {
      Toast.show({ type: 'error', text1: 'Please enter a phone number.' });
      return;
    }

    try {
      await updateDoc(doc(db, 'users', user.uid), { phoneNumber: newPhone });
      await rtdbSet(rtdbRef(database, `/ponds/${POND_ID}/settings/phone`), newPhone);

      setCurrentPhone(newPhone);
      setNewPhone('');

      Toast.show({
        type: 'success',
        text1: 'Phone number updated!',
      });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Failed to save phone number',
        text2: err.message,
      });
    }
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isDarkMode ? '#222' : '#ff894b' },
      ]}
    >
      <Text style={[styles.header, { color: '#fff' }]}>
        Email and Phone Settings
      </Text>

      {/* Email Section */}
      <TouchableOpacity
        style={[
          styles.sectionButton,
          { backgroundColor: isDarkMode ? '#333' : '#fff' },
        ]}
        onPress={() => setShowEmailSection(!showEmailSection)}
      >
        <Text style={[styles.sectionButtonText, { color: '#FF6347' }]}>
          Change Email
        </Text>
      </TouchableOpacity>

      {showEmailSection && (
        <View
          style={[
            styles.sectionBox,
            { backgroundColor: isDarkMode ? '#333' : '#fff' },
          ]}
        >
          <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>
            New Email Address
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDarkMode ? '#444' : '#f2f2f2',
                color: isDarkMode ? '#fff' : '#000',
              },
            ]}
            placeholder="Enter new email"
            placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
            keyboardType="email-address"
            autoCapitalize="none"
            value={newEmail}
            onChangeText={setNewEmail}
          />
          <Text style={styles.warningText}>
            ⚠️ After changing, verify your email through the link sent.
          </Text>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={() => setShowPasswordModal(true)}
          >
            <Text style={styles.saveButtonText}>Save Email</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Phone Section */}
      <TouchableOpacity
        style={[
          styles.sectionButton,
          { backgroundColor: isDarkMode ? '#333' : '#fff' },
        ]}
        onPress={() => setShowPhoneSection(!showPhoneSection)}
      >
        <Text style={[styles.sectionButtonText, { color: '#FF6347' }]}>
          {currentPhone ? 'Change Phone Number' : 'Add Phone Number'}
        </Text>
      </TouchableOpacity>

      {showPhoneSection && (
        <View
          style={[
            styles.sectionBox,
            { backgroundColor: isDarkMode ? '#333' : '#fff' },
          ]}
        >
          {currentPhone && (
            <Text style={[styles.currentPhone, { color: '#FF6347' }]}>
              Current Phone: {currentPhone}
            </Text>
          )}

          <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>
            {currentPhone ? 'New Phone Number' : 'Phone Number'}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDarkMode ? '#444' : '#f2f2f2',
                color: isDarkMode ? '#fff' : '#000',
              },
            ]}
            placeholder="Enter phone (e.g. +639123456789)"
            placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
            keyboardType="phone-pad"
            value={newPhone}
            onChangeText={setNewPhone}
          />
          <TouchableOpacity style={styles.saveButton} onPress={savePhoneNumber}>
            <Text style={styles.saveButtonText}>Save Phone</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Password Modal */}
      <Modal visible={showPasswordModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalBox,
              { backgroundColor: isDarkMode ? '#333' : '#fff' },
            ]}
          >
            <Text style={[styles.label, { color: isDarkMode ? '#fff' : '#000' }]}>
              Enter Current Password
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDarkMode ? '#444' : '#f2f2f2',
                  color: isDarkMode ? '#fff' : '#000',
                },
              ]}
              placeholder="Password"
              placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
              secureTextEntry
              value={passwordInput}
              onChangeText={setPasswordInput}
            />
            <TouchableOpacity
              style={styles.saveButton}
              onPress={confirmEmailChange}
            >
              <Text style={styles.saveButtonText}>Confirm</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.sendButton}
              onPress={() => setShowPasswordModal(false)}
            >
              <Text style={styles.sendButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Toast />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  header: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },
  sectionButton: {
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionButtonText: { fontSize: 16, fontWeight: 'bold' },
  sectionBox: { borderRadius: 10, padding: 15, marginBottom: 20 },
  label: { fontSize: 14, marginBottom: 6, marginTop: 10 },
  input: {
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 15,
    fontSize: 14,
  },
  currentPhone: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  warningText: {
    marginTop: 8,
    color: '#d9534f',
    fontSize: 13,
    fontStyle: 'italic',
  },
  saveButton: {
    backgroundColor: '#FF6347',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 15,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sendButton: {
    backgroundColor: '#888',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  sendButtonText: { color: '#fff', fontSize: 15 },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalBox: {
    width: '80%',
    borderRadius: 12,
    padding: 20,
  },
});
