import React, { createContext, useContext, useState, useEffect } from 'react';
import {
    onAuthStateChanged,
    User,
    signInWithEmailAndPassword,
    signOut,
    updateProfile
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (email: string, pass: string) => Promise<void>;
    logout: () => Promise<void>;
    updateUserProfile: (displayName: string, photoURL?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setUser(user);
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const login = async (email: string, pass: string) => {
        await signInWithEmailAndPassword(auth, email, pass);
    };

    const logout = async () => {
        await signOut(auth);
    };

    const updateUserProfile = async (displayName: string, photoURL?: string) => {
        if (!auth.currentUser) return;

        await updateProfile(auth.currentUser, {
            displayName,
            photoURL,
        });

        // Keep Firestore profile in sync (DataContext onSnapshot + UI avatars)
        try {
            await setDoc(
                doc(db, 'users', auth.currentUser.uid),
                {
                    displayName,
                    ...(photoURL !== undefined ? { photoURL } : {}),
                },
                { merge: true }
            );
        } catch (e) {
            console.warn('Could not sync displayName to Firestore profile', e);
        }

        await auth.currentUser.reload();
        // updateProfile mutates currentUser in place — force a new state identity
        // so React re-renders consumers (Sidebar, headers, ProfileScreen).
        const refreshed = auth.currentUser;
        setUser(refreshed ? ({ ...refreshed } as User) : null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, logout, updateUserProfile }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
