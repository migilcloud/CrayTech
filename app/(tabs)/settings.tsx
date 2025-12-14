import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Switch, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../utils/ThemeContext';
import { auth, db, database } from '../../utils/firebaseConfig'; // ⬅️ add database
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ref as rtdbRef, set as rtdbSet } from 'firebase/database'; // ⬅️ RTDB helpers

// Replace with your actual pond id source if you have one elsewhere
const POND_ID = 'FnG68AEU5bdIMoBDXk5I';

export default function SettingsPage() {
  const router = useRouter();
  const { isDarkMode, toggleDarkMode } = useTheme();

  // 🔔 SMS state
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [smsSaving, setSmsSaving] = useState(false);
  const [phone, setPhone] = useState<string>('');

  // Load saved settings + phone once
  useEffect(() => {
    const fetchAll = async () => {
      const user = auth.currentUser;
      if (!user) return;

      // theme + smsEnabled from Firestore
      try {
        const prefRef = doc(db, 'userSettings', user.uid);
        const prefSnap = await getDoc(prefRef);
        if (prefSnap.exists()) {
          const data = prefSnap.data() as any;
          if (typeof data.isDarkMode === 'boolean' && data.isDarkMode !== isDarkMode) {
            toggleDarkMode();
          }
          if (typeof data.smsEnabled === 'boolean') {
            setSmsEnabled(data.smsEnabled);
          }
        }
      } catch {}

      // phone
      try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const d = userSnap.data() as any;
          setPhone(d.phoneNumber || d.phone || user.phoneNumber || '');
        } else {
          setPhone(user.phoneNumber || '');
        }
      } catch {}
    };
    fetchAll();
  }, []);

  // Save theme
  const handleDarkModeToggle = () => {
    toggleDarkMode();
    const user = auth.currentUser;
    if (user) {
      const ref = doc(db, 'userSettings', user.uid);
      setDoc(ref, { isDarkMode: !isDarkMode }, { merge: true });
    }
  };

  // ✅ Save SMS to Firestore AND mirror to RTDB for ESP1
  const handleSmsToggle = async (val: boolean) => {
    const user = auth.currentUser;
    if (!user) return;
    setSmsSaving(true);
    try {
      // Firestore (keeps your app prefs)
      await setDoc(doc(db, 'userSettings', user.uid), { smsEnabled: val }, { merge: true });
      // RTDB (drives ESP1 behavior)
      await rtdbSet(rtdbRef(database, `/ponds/${POND_ID}/settings/smsEnabled`), val);

      setSmsEnabled(val);
    } catch (e) {
      Alert.alert('Error', 'Failed to update SMS setting. Please try again.');
    } finally {
      setSmsSaving(false);
    }
  };

  const disabledSms = !phone || smsSaving;

  return (
    <View style={[styles.container, { backgroundColor: isDarkMode ? '#222' : '#ff894b' }]}>
      {/* Account Info */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}
        onPress={() => router.push('/(account)/info')}
      >
        <Ionicons name="person-circle-outline" size={24} color={isDarkMode ? '#fff' : '#000'} style={styles.icon} />
        <View style={styles.itemContent}>
          <Text style={[styles.title, { color: isDarkMode ? '#fff' : '#000' }]}>Account Information</Text>
          <Text style={[styles.subtitle, { color: isDarkMode ? '#ccc' : '#888' }]}>Profile, security, email</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={isDarkMode ? '#ccc' : '#aaa'} />
      </TouchableOpacity>

      {/* Notification Logs link (kept) */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}
        onPress={() => router.push('/(account)/notifLogs')}
      >
        <Ionicons name="notifications-outline" size={24} color="#333" style={styles.icon} />
        <View style={styles.itemContent}>
          <Text style={[styles.title, { color: isDarkMode ? '#fff' : '#333' }]}>
            Notification Logs
          </Text>
          <Text style={[styles.subtitle, { color: isDarkMode ? '#ccc' : '#888' }]}>
            View your notification logs
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={isDarkMode ? '#ccc' : '#aaa'} />
      </TouchableOpacity>

      {/* Dark Mode */}
      <View style={[styles.item, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}>
        <Ionicons name="moon-outline" size={24} color={isDarkMode ? '#fff' : '#000'} style={styles.icon} />
        <View style={styles.itemContent}>
          <Text style={[styles.title, { color: isDarkMode ? '#fff' : '#000' }]}>Dark Mode</Text>
          <Text style={[styles.subtitle, { color: isDarkMode ? '#ccc' : '#888' }]}>Change app appearance</Text>
        </View>
        <Switch
          value={isDarkMode}
          onValueChange={handleDarkModeToggle}
          trackColor={{ false: '#ccc', true: '#FF6347' }}
          thumbColor="#fff"
        />
      </View>

      {/* ✅ SMS Messages toggle */}
      <View style={[styles.item, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}>
        <Ionicons name="chatbox-ellipses-outline" size={24} color="#333" style={styles.icon} />
        <View style={styles.itemContent}>
          <Text style={[styles.title, { color: isDarkMode ? '#fff' : '#000' }]}>SMS Messages</Text>
          <Text style={[styles.subtitle, { color: isDarkMode ? '#ccc' : '#888' }]}>
            {phone ? `Receive important updates via SMS (${phone})` : 'Add a phone number to enable SMS alerts'}
          </Text>
        </View>
        <Switch
          value={smsEnabled}
          onValueChange={handleSmsToggle}
          disabled={disabledSms}
          trackColor={{ false: '#ccc', true: '#FF6347' }}
          thumbColor="#fff"
        />
      </View>

      {/* Logout */}
      <TouchableOpacity
        style={[styles.logout, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}
        onPress={() =>
          Alert.alert('Log Out', 'Are you sure you want to log out?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log Out', style: 'destructive', onPress: () => router.replace('/') },
          ])
        }
      >
        <Ionicons name="log-out-outline" size={22} color="#FF6347" />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingBottom: 100 },
  item: {
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemContent: { flex: 1, marginLeft: 10 },
  icon: { marginRight: 5 },
  title: { fontSize: 16, fontWeight: '600' },
  subtitle: { fontSize: 12 },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 12,
    marginTop: 'auto',
    marginBottom: 20,
  },
  logoutText: { marginLeft: 10, color: '#FF6347', fontSize: 16, fontWeight: 'bold' },
});
