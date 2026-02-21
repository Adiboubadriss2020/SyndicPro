import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Menu, Button } from 'react-native-paper';
import { Colors } from '../constants/Colors';
import i18n from '../i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

interface LanguageSwitcherProps {
    onLanguageChange?: () => void;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ onLanguageChange }) => {
    const { setAppLanguage } = useData();
    const [visible, setVisible] = useState(false);
    const [locale, setLocale] = useState(i18n.locale);

    const languages = [
        { code: 'fr', label: 'Français', flag: '🇫🇷' },
        { code: 'ma', label: 'الدارجة', flag: '🇲🇦' },
        { code: 'en', label: 'English', flag: '🇬🇧' },
    ];

    useEffect(() => {
        // Load saved language on mount
        const loadLanguage = async () => {
            try {
                const saved = await AsyncStorage.getItem('user-language');
                if (saved) {
                    i18n.locale = saved;
                    setLocale(saved);
                }
            } catch (e) {
                console.error("Failed to load language", e);
            }
        };
        loadLanguage();
    }, []);

    const changeLanguage = async (code: string) => {
        // Use context to update global app state
        setAppLanguage(code);

        // Local state update for immediate feedback (optional if context is fast enough)
        setLocale(code);
        setVisible(false);
        try {
            await AsyncStorage.setItem('user-language', code);
        } catch (e) {
            console.error("Failed to save language", e);
        }

        // Force update or callback (legacy support)
        if (onLanguageChange) onLanguageChange();
    };

    const currentLanguage = languages.find(l => l.code === locale) || languages[0];

    return (
        <Menu
            visible={visible}
            onDismiss={() => setVisible(false)}
            anchor={
                <TouchableOpacity
                    style={styles.button}
                    onPress={() => setVisible(true)}
                >
                    <Text style={styles.flag}>{currentLanguage.flag}</Text>
                    <Text style={styles.code}>{currentLanguage.code.toUpperCase()}</Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color="white" />
                </TouchableOpacity>
            }
            contentStyle={styles.menuContent}
        >
            {languages.map((lang) => (
                <Menu.Item
                    key={lang.code}
                    onPress={() => changeLanguage(lang.code)}
                    title={
                        <View style={styles.menuItem}>
                            <Text style={styles.menuFlag}>{lang.flag}</Text>
                            <Text style={[
                                styles.menuLabel,
                                locale === lang.code && styles.activeLabel
                            ]}>
                                {lang.label}
                            </Text>
                            {locale === lang.code && (
                                <MaterialCommunityIcons name="check" size={16} color={Colors.primary} />
                            )}
                        </View>
                    }
                />
            ))}
        </Menu>
    );
};

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        gap: 6,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    flag: {
        fontSize: 16,
    },
    code: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 12,
    },
    menuContent: {
        borderRadius: 12,
        marginTop: 5,
        backgroundColor: 'white',
        elevation: 5,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minWidth: 120,
    },
    menuFlag: {
        fontSize: 18,
    },
    menuLabel: {
        fontSize: 14,
        color: '#333',
        flex: 1,
    },
    activeLabel: {
        color: Colors.primary,
        fontWeight: 'bold',
    },
});
