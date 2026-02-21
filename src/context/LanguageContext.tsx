import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../i18n';

interface LanguageContextType {
    language: string;
    changeLanguage: (lang: string) => Promise<void>;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANGUAGE_KEY = '@syndicpro_language';

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
    const [language, setLanguage] = useState('fr');

    // SYNC i18n instance WITH state during EVERY RENDER
    // This ensures children see the correct locale immediately upon remount
    i18n.locale = language;

    useEffect(() => {
        loadLanguage();
    }, []);

    const loadLanguage = async () => {
        try {
            const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
            if (savedLanguage) {
                setLanguage(savedLanguage);
                i18n.locale = savedLanguage;
            }
        } catch (error) {
            console.error('Error loading language:', error);
        }
    };

    const changeLanguage = async (lang: string) => {
        try {
            console.log('--- CHANGE LANGUAGE CALLED ---', lang);
            // Set locale immediately before state change to be ready for remount
            i18n.locale = lang;
            console.log('i18n.locale set to:', i18n.locale);

            await AsyncStorage.setItem(LANGUAGE_KEY, lang);
            console.log('AsyncStorage updated');

            setLanguage(lang);
            console.log('State updated to:', lang);
        } catch (error) {
            console.error('Error saving language:', error);
        }
    };

    return (
        <LanguageContext.Provider value={{ language, changeLanguage }}>
            <View key={language} style={{ flex: 1 }}>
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
