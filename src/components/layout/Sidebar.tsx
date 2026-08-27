import React from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Platform, Image } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { LinearGradient } from 'expo-linear-gradient';
import i18n from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { navigationRef } from '../../navigation/RootNavigator';
import { CommonActions } from '@react-navigation/native';
import { isSellerAdmin, isWhatsAppOn } from '../../utils/sellerAdmin';
import { UserAvatar } from '../UserAvatar';
import { paymentManagementParams } from '../../utils/paymentNav';

import { useLanguage } from '../../context/LanguageContext';

const LOGO_URL = 'https://res.cloudinary.com/df112e0ze/image/upload/v1786463169/syndikna.png';

interface SidebarProps {
    activeRoute: string;
    onNavigate: (routeName: string, params?: any) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeRoute, onNavigate }) => {
    const { user } = useAuth();
    const { userProfile } = useData();
    const { language } = useLanguage();
    // ON = show, OFF = hide (from seller plan on this account; admin always sees it)
    const showWhatsApp = isWhatsAppOn(userProfile, user?.email);
    const menuItems = React.useMemo(() => [
        { id: 'Dashboard', route: 'Dashboard', icon: 'view-dashboard', label: i18n.t('nav.dashboard') },
        { id: 'Properties', route: 'Properties', params: { screen: 'ResidenceList' }, icon: 'office-building', label: i18n.t('nav.properties') },
        { id: 'Financial', route: 'Financial', icon: 'finance', label: i18n.t('nav.financial') },
        { id: 'Expenses', route: 'Expenses', icon: 'receipt', label: i18n.t('nav.incidents') },
        { id: 'PaymentManagement', route: 'PaymentManagement', icon: 'cash-multiple', label: i18n.t('nav.paymentManagement'), useDirectNav: true },
        ...(showWhatsApp
            ? [{ id: 'WhatsApp', route: 'Settings', params: { screen: 'WhatsAppSettings' }, icon: 'whatsapp', label: 'WhatsApp' }]
            : []),
        { id: 'Settings', route: 'Settings', icon: 'cog', label: i18n.t('nav.settings') || 'Paramètres' },
        { id: 'Documentation', route: 'Settings', params: { screen: 'Documentation' }, icon: 'book-open-variant', label: language === 'ma' ? 'دليل الاستعمال' : 'Documentation' },
        ...(isSellerAdmin(user?.email)
            ? [{ id: 'SellerAdmin', route: 'Settings', params: { screen: 'SellerAdmin' }, icon: 'account-supervisor', label: language === 'ma' ? 'الزبناء' : 'Clients' }]
            : []),
    ], [showWhatsApp, user?.email, language]);

    return (
        <LinearGradient
            colors={[Colors.primary, Colors.primary + "dd", Colors.primary + "99"]}
            locations={[0, 0.6, 1]}
            style={styles.sidebar}
        >
            <View style={styles.header}>
                <Image source={{ uri: LOGO_URL }} style={styles.logoImage} resizeMode="contain" />
            </View>

            <ScrollView style={styles.menu}>
                {menuItems.map((item) => {
                    // Define which screens belong to each navigator
                    const dashboardScreens = ['DashboardMain', 'NotificationHistory'];
                    const propertiesScreens = ['ResidenceList', 'ResidenceDetail', 'Buildings', 'BuildingDetail', 'Apartments', 'ApartmentDetail', 'Services'];
                    const paymentScreens = ['BuildingPaymentScreen'];
                    // Settings main stack only - not WhatsApp / SellerAdmin (own sidebar entries)
                    const settingsOnlyScreens = ['MainSettings', 'DataManagement', 'ExcelGuide'];
                    const whatsappScreens = ['WhatsAppSettings', 'WhatsAppSendTest'];

                    let isActive = false;

                    if (item.id === 'Dashboard') {
                        isActive = dashboardScreens.includes(activeRoute) || activeRoute === 'Dashboard';
                    } else if (item.id === 'Properties') {
                        isActive = propertiesScreens.includes(activeRoute);
                    } else if (item.id === 'PaymentManagement') {
                        isActive = paymentScreens.includes(activeRoute);
                    } else if (item.id === 'WhatsApp') {
                        isActive = whatsappScreens.includes(activeRoute);
                    } else if (item.id === 'SellerAdmin') {
                        isActive = activeRoute === 'SellerAdmin';
                    } else if (item.id === 'Documentation') {
                        isActive = activeRoute === 'Documentation';
                    } else if (item.id === 'Settings') {
                        isActive =
                            settingsOnlyScreens.includes(activeRoute) ||
                            activeRoute === 'Settings';
                    } else {
                        isActive = activeRoute === item.route || activeRoute === item.id;
                    }

                    return (
                        <TouchableOpacity
                            key={item.id}
                            style={[
                                styles.menuItem,
                                isActive && styles.activeMenuItem,
                                Platform.OS === 'web' && { cursor: 'pointer' } as any
                            ]}
                            onPress={() => {
                                console.log(`Sidebar item clicked: ${item.id} targeting ${item.route}`);
                                if (item.useDirectNav && navigationRef.isReady()) {
                                    navigationRef.dispatch(
                                        CommonActions.navigate({
                                            name: 'Properties',
                                            params: {
                                                screen: 'BuildingPaymentScreen',
                                                params: paymentManagementParams(),
                                            }
                                        })
                                    );
                                } else if (item.id === 'Settings') {
                                    // Always land on main settings, not a leftover nested screen
                                    onNavigate('Settings', { screen: 'MainSettings' });
                                } else if (item.id === 'Documentation') {
                                    onNavigate('Settings', { screen: 'Documentation' });
                                } else {
                                    onNavigate(item.route, item.params);
                                }
                            }}
                            activeOpacity={0.7}
                        >
                            <MaterialCommunityIcons
                                name={item.icon as any}
                                size={20}
                                color={isActive ? "white" : "rgba(255,255,255,0.9)"}
                            />
                            <Text style={[styles.menuLabel, isActive && styles.activeMenuLabel]}>
                                {item.label}
                            </Text>
                            {isActive && <View style={styles.activeIndicator} />}
                        </TouchableOpacity>
                    );
                })}

            </ScrollView>

            <View style={styles.footer}>
                <TouchableOpacity
                    style={styles.profileBox}
                    onPress={() => onNavigate('Profile')}
                >
                    <UserAvatar size={32} />
                    <View style={styles.profileInfo}>
                        <Text variant="labelLarge" style={{ fontWeight: 'bold', color: 'white' }}>
                            {userProfile?.displayName || user?.displayName || i18n.t('common.admin')}
                        </Text>
                        <Text variant="bodySmall" style={{ color: 'rgba(255,255,255,0.7)' }}>
                            {user?.email || userProfile?.email || i18n.t('common.syndic')}
                        </Text>
                    </View>
                </TouchableOpacity>
            </View>

            {/* Month Selector Modal */}
        </LinearGradient>
    );
};

const styles = StyleSheet.create({
    sidebar: {
        width: 250,
        height: '100%',
        borderRightWidth: 1,
        borderRightColor: 'rgba(255,255,255,0.1)',
    },
    header: {
        backgroundColor: '#fff',
        paddingVertical: 8,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        margin: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 4,
    },
    logoImage: {
        width: 120,
        height: 38,
    },
    logoText: {
        fontWeight: 'bold',
        color: '#fff',
        letterSpacing: -0.5,
    },
    menu: {
        flex: 1,
        paddingTop: 6,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 9,
        paddingHorizontal: 20,
        gap: 12,
        position: 'relative',
    },
    activeMenuItem: {
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    menuLabel: {
        fontSize: 13,
        color: 'rgba(255,255,255,0.7)',
        fontWeight: '500',
    },
    activeMenuLabel: {
        color: '#fff',
        fontWeight: 'bold',
    },
    activeIndicator: {
        position: 'absolute',
        right: 0,
        top: '15%',
        bottom: '15%',
        width: 4,
        backgroundColor: Colors.primary,
        borderTopLeftRadius: 4,
        borderBottomLeftRadius: 4,
    },
    footer: {
        padding: 14,
        borderTopWidth: 1,
        borderTopColor: '#F8F9FA',
    },
    profileBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    profileInfo: {
        flex: 1,
    },
    smartAnalysisButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'white',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 12,
        gap: 10,
        shadowColor: '#8B5CF6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    smartAnalysisText: {
        flex: 1,
        fontSize: 15,
        fontWeight: 'bold',
        color: '#8B5CF6',
    },
    modalContainer: {
        backgroundColor: 'white',
        padding: 24,
        marginHorizontal: Platform.OS === 'web' || Platform.OS === 'windows' ? '35%' : 40,
        borderRadius: 16,
        maxHeight: '80%',
        maxWidth: Platform.OS === 'web' || Platform.OS === 'windows' ? 450 : undefined,
        alignSelf: 'center',
        width: '100%',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 20,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    modalTitle: {
        fontWeight: 'bold',
        color: '#333',
    },
    monthList: {
        maxHeight: 400,
    },
    monthItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 8,
        marginBottom: 8,
        backgroundColor: '#f8f9fa',
        gap: 12,
    },
    monthText: {
        flex: 1,
        fontSize: 15,
        color: '#333',
        fontWeight: '500',
        textTransform: 'capitalize',
    },
});
