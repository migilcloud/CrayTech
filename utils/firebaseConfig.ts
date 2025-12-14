import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  getReactNativePersistence,
  Auth,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getStorage } from 'firebase/storage';
import { getDatabase } from 'firebase/database';

// ✅ Firebase config
const firebaseConfig = {
  apiKey: 'AIzaSyA9AKMkFtKz5dPOL87ijKQjYG4uZptmHCE',
  authDomain: 'craytech99.firebaseapp.com',
  projectId: 'craytech99',
  storageBucket: 'craytech99.appspot.com',
  databaseURL: 'https://craytech99-default-rtdb.firebaseio.com',
  messagingSenderId: '488939299312',
  appId: '1:488939299312:android:e2bc2f710dc47b13f6fd35',
};

// ✅ Initialize Firebase app
const app = initializeApp(firebaseConfig);

// ✅ Realtime Database
const database = getDatabase(app);

// ✅ Handle possible double init for auth
let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (e) {
  auth = getAuth(app);
}

// ✅ Firestore
const db = getFirestore(app);

// ✅ Storage
const storage = getStorage(app);

export { auth, db, storage, database, firebaseConfig };
