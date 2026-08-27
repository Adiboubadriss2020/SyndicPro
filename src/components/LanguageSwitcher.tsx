import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Menu } from 'react-native-paper';
import { Colors } from '../constants/Colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useData } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

interface LanguageSwitcherProps {
    onLanguageChange?: () => void;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ onLanguageChange }) => {
    const { user } = useAuth();
    const { setAppLanguage } = useData();
    const { language, changeLanguage } = useLanguage();
    const [visible, setVisible] = useState(false);

    const languages = [
        { code: 'fr', label: 'Français', flag: '🇫🇷' },
        { code: 'ma', label: 'الدارجة', flag: '🇲🇦' },
        { code: 'en', label: 'English', flag: '🇬🇧' },
    ];

    const switchLanguage = async (code: string) => {
        await changeLanguage(code, user?.uid);
        await setAppLanguage(code);
        setVisible(false);
        onLanguageChange?.();
    };

    const currentLanguage = languages.find(l => l.code === language) || languages[0];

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
                    onPress={() => switchLanguage(lang.code)}
                    title={
                        <View style={styles.menuItem}>
                            <Text style={styles.menuFlag}>{lang.flag}</Text>
                            <Text style={[
                                styles.menuLabel,
                                language === lang.code && styles.activeLabel
                            ]}>
                                {lang.label}
                            </Text>
                            {language === lang.code && (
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
