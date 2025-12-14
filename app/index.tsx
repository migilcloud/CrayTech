import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { collection, doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/utils/firebaseConfig';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/utils/ThemeContext';
import Toast from 'react-native-toast-message';

export default function AuthLandingPage() {
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotVisible, setForgotVisible] = useState(false);
  const router = useRouter();
  const { isDarkMode, toggleDarkMode } = useTheme();

  // --- SIGNUP (Email Verification + Phone Save) ---
  const handleSignup = async () => {
    if (!name || !email || !password || !phone) {
      Toast.show({ type: 'error', text1: 'All fields are required.' });
      return;
    }

    if (!phone.startsWith('+63')) {
      Toast.show({ type: 'error', text1: 'Phone must start with +63.' });
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // ✅ Save user info to Firestore
      await setDoc(doc(collection(db, 'users'), user.uid), {
        uid: user.uid,
        name,
        email,
        phone,
        createdAt: new Date(),
      });

      // ✅ Send verification email
      await sendEmailVerification(user);

      Toast.show({
        type: 'info',
        text1: 'Verify your email',
        text2: 'A verification link has been sent to your inbox.',
      });

      // Reset fields
      setName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setActiveTab('login');
    } catch (error: any) {
      const message = getSignupErrorMessage(error.code);
      console.log('⚠️ Signup failed:', message);
      Toast.show({
        type: 'error',
        text1: 'Signup Failed',
        text2: message,
      });
    }
  };

  // --- LOGIN ---
  const handleLogin = async () => {
    if (!email || !password) {
      Toast.show({ type: 'error', text1: 'Please fill in all fields.' });
      return;
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      if (!user.emailVerified) {
        Toast.show({
          type: 'error',
          text1: 'Email not verified',
          text2: 'Please verify your email first before logging in.',
        });
        return;
      }

      // ✅ Load user settings for dark mode
      const ref = doc(db, 'userSettings', user.uid);
      const snapshot = await getDoc(ref);
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (typeof data.isDarkMode === 'boolean' && data.isDarkMode !== isDarkMode) {
          toggleDarkMode();
        }
      }

      // ✅ Show Welcome toast
      Toast.show({
        type: 'success',
        text1: 'Welcome!',
        text2: `Logged in as ${user.email}`,
      });

      // 🕒 Delay navigation slightly so toast shows fully
      setTimeout(() => {
        router.replace('/(tabs)/dashboard');
      }, 2000);
    } catch (error: any) {
      const message = getLoginErrorMessage(error.code);
      Toast.show({
        type: 'error',
        text1: 'Login Failed',
        text2: message,
      });
    }
  };

  // --- FORGOT PASSWORD ---
  const handleForgotPassword = async () => {
    if (!email) {
      Toast.show({ type: 'error', text1: 'Enter your registered email.' });
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);
      Toast.show({
        type: 'success',
        text1: 'Password reset email sent!',
        text2: 'Check your inbox to reset your password.',
      });
      setForgotVisible(false);
    } catch (error: any) {
      const message = getSignupErrorMessage(error.code);
      console.log('⚠️ Reset failed:', message);
      Toast.show({
        type: 'error',
        text1: 'Failed to send reset email',
        text2: message,
      });
    }
  };

  // --- Error message helpers ---
  const getSignupErrorMessage = (code: string): string => {
    switch (code) {
      case 'auth/email-already-in-use':
        return 'This email is already registered.';
      case 'auth/invalid-email':
        return 'Invalid email address.';
      case 'auth/weak-password':
        return 'Password must be at least 6 characters.';
      case 'auth/network-request-failed':
        return 'Network error. Please check your internet connection.';
      default:
        return 'An unexpected error occurred. Please try again.';
    }
  };

  const getLoginErrorMessage = (code: string): string => {
    switch (code) {
      case 'auth/invalid-email':
        return 'Invalid email address.';
      case 'auth/user-not-found':
        return 'No account found with that email.';
      case 'auth/wrong-password':
      case 'auth/invalid-credential': // ✅ handles Firebase unified error
        return 'Incorrect email or password.';
      case 'auth/too-many-requests':
        return 'Too many login attempts. Please try again later.';
      case 'auth/network-request-failed':
        return 'Network error. Please check your internet connection.';
      default:
        return 'Login failed. Please try again.';
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.select({ ios: 'padding', android: undefined })}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <Image
          source={require('@/assets/images/landing_icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        <View style={styles.card}>
          {/* Tabs */}
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'login' && styles.activeTab]}
              onPress={() => setActiveTab('login')}
            >
              <Text style={[styles.tabText, activeTab === 'login' && styles.activeTabText]}>
                Login
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'signup' && styles.activeTab]}
              onPress={() => setActiveTab('signup')}
            >
              <Text style={[styles.tabText, activeTab === 'signup' && styles.activeTabText]}>
                Sign Up
              </Text>
            </TouchableOpacity>
          </View>

          {/* Forms */}
          <View style={styles.form}>
            {activeTab === 'signup' && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Full Name"
                  placeholderTextColor="#999"
                  value={name}
                  onChangeText={setName}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Phone Number (e.g. +639123456789)"
                  placeholderTextColor="#999"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </>
            )}

            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#999"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <View style={{ width: '100%', marginBottom: 15 }}>
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor="#999"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={{ position: 'absolute', right: 16, top: 12 }}
              >
                <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={22} color="#FF6347" />
              </TouchableOpacity>
            </View>

            {activeTab === 'signup' ? (
              <TouchableOpacity style={styles.primaryButton} onPress={handleSignup}>
                <Text style={styles.primaryButtonText}>Sign Up</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.primaryButton} onPress={handleLogin}>
                <Text style={styles.primaryButtonText}>Log In</Text>
              </TouchableOpacity>
            )}

            {activeTab === 'login' && (
              <TouchableOpacity onPress={() => setForgotVisible(true)}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Forgot Password Modal */}
      <Modal visible={forgotVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>🔐 Forgot Password</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Enter your email"
              placeholderTextColor="#aaa"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <TouchableOpacity style={styles.primaryButton} onPress={handleForgotPassword}>
              <Text style={styles.primaryButtonText}>Send Reset Password</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => setForgotVisible(false)}
            >
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Toast />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ff894b' },
  scroll: { alignItems: 'center', padding: 30, paddingTop: 60 },
  logo: { width: 280, height: 200, marginBottom:-20 },
  card: { width: '90%', backgroundColor: '#fff', borderRadius: 16, padding: 20, elevation: 6 },
  tabBar: { flexDirection: 'row', backgroundColor: '#eee', borderRadius: 10, overflow: 'hidden', marginBottom: 20 },
  tabButton: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  activeTab: { backgroundColor: '#FF6347' },
  tabText: { color: '#FF6347', fontWeight: 'bold' },
  activeTabText: { color: '#fff' },
  form: { width: '100%', alignItems: 'center' },
  input: {
    backgroundColor: '#f9f9f9',
    width: '100%',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginBottom: 15,
    color: '#000',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  primaryButton: {
    backgroundColor: '#FF6347',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
    width: '80%',
  },
  primaryButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  forgotText: { marginTop: 15, color: '#FF6347', fontWeight: 'bold', textDecorationLine: 'underline' },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalCard: { width: '85%', backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 20, color: '#FF6347', textAlign: 'center' },
  modalInput: {
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 15,
    fontSize: 14,
    color: '#333',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  secondaryButton: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 15,
    backgroundColor: '#eee',
  },
  secondaryButtonText: { color: '#333', fontWeight: '600', fontSize: 15 },
});
