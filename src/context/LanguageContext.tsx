import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../i18n';

interface LanguageContextType {
    language: string;
    changeLanguage: (lang: string, userId?: string) => Promise<void>;
    setLanguageLocally: (lang: string) => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
    // Default language is ALWAYS French ('fr')
    const [language, setLanguage] = useState('fr');

    // Ensure i18n default and current locale stay French by default
    i18n.defaultLocale = 'fr';
    i18n.locale = language || 'fr';

    useEffect(() => {
        loadDefaultLanguage();
    }, []);

    const loadDefaultLanguage = async () => {
        try {
            const savedLanguage = await AsyncStorage.getItem('user-language');
            if (savedLanguage) {
                setLanguage(savedLanguage);
                i18n.locale = savedLanguage;
            } else {
                setLanguage('fr');
                i18n.locale = 'fr';
            }
        } catch (error) {
            console.error('Error loading default language:', error);
            setLanguage('fr');
            i18n.locale = 'fr';
        }
    };

    const setLanguageLocally = (lang: string) => {
        const nextLang = lang || 'fr';
        i18n.locale = nextLang;
        setLanguage(nextLang);
    };

    const changeLanguage = async (lang: string, userId?: string) => {
        try {
            const nextLang = lang || 'fr';
            i18n.locale = nextLang;

            // Save under user-specific key if userId provided, plus global fallback
            if (userId) {
                await AsyncStorage.setItem(`user-language-${userId}`, nextLang);
            }
            await AsyncStorage.setItem('user-language', nextLang);

            setLanguage(nextLang);
        } catch (error) {
            console.error('Error saving language:', error);
        }
    };

    return (
        <LanguageContext.Provider value={{ language, changeLanguage, setLanguageLocally }}>
            <View style={{ flex: 1 }}>
                {children}
            </View>
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within LanguageProvider');
    }
    return context;
};
