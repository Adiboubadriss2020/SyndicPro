import { initializeApp } from 'firebase/app';
import { initializeAuth, Auth, browserLocalPersistence, indexedDBLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyADuw0AJm9hkNsJhTGD2p73sRwwBerZOdQ",
    authDomain: "syndicpro-b4816.firebaseapp.com",
    projectId: "syndicpro-b4816",
    storageBucket: "syndicpro-b4816.firebasestorage.app",
    messagingSenderId: "927527581488",
    appId: "1:927527581488:web:2c34fddcfa3932d797faf5",
    measurementId: "G-JEPS0G2X9R"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Initialize Auth with platform-appropriate persistence
let auth: Auth;

if (Platform.OS === 'web') {
    auth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence]
    });
} else {
    // For native, use AsyncStorage with React Native persistence
    const { getReactNativePersistence } = require('firebase/auth/react-native');
    auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage)
    });
}

export { auth, db };
export default app;
