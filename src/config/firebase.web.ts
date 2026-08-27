import { initializeApp } from 'firebase/app';
import { initializeAuth, Auth, indexedDBLocalPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyADuw0AJm9hkNsJhTGD2p73sRwwBerZOdQ",
    authDomain: "syndicpro-b4816.firebaseapp.com",
    projectId: "syndicpro-b4816",
    storageBucket: "syndicpro-b4816.firebasestorage.app",
    messagingSenderId: "927527581488",
    appId: "1:927527581488:web:2c34fddcfa3932d797faf5",
    measurementId: "G-JEPS0G2X9R"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
console.log("Firebase DB initialized:", db ? "SUCCESS" : "FAILED");


const auth: Auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence]
});

export { auth, db };
export default app;
