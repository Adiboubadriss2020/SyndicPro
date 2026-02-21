import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence, Auth } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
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

// Initialize Auth with AsyncStorage persistence
let auth: Auth;
if (typeof getReactNativePersistence === 'function') {
    auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage)
    });
} else {
    // Fallback if the function is not available (e.g. during some build steps or misconfiguration)
    const { getAuth } = require('firebase/auth');
    auth = getAuth(app);
}

export { auth };
export default app;
