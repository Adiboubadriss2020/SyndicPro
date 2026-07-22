import React from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Text, Avatar } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { LinearGradient } from 'expo-linear-gradient';
import i18n from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { useState } from 'react';
import { navigationRef } from '../../navigation/RootNavigator';
import { CommonActions } from '@react-navigation/native';

interface SidebarProps {
    activeRoute: string;
    onNavigate: (routeName: string, params?: any) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeRoute, onNavigate }) => {
    const { user } = useAuth();
    const menuItems = [
        { id: 'Dashboard', route: 'Dashboard', icon: 'view-dashboard', label: i18n.t('nav.dashboard') },
        { id: 'Properties', route: 'Properties', params: { screen: 'ResidenceList' }, icon: 'office-building', label: i18n.t('nav.properties') },
        { id: 'Financial', route: 'Financial', icon: 'finance', label: i18n.t('nav.financial') },
        { id: 'Expenses', route: 'Expenses', icon: 'receipt', label: i18n.t('nav.incidents') },
        { id: 'PaymentManagement', route: 'PaymentManagement', icon: 'cash-multiple', label: i18n.t('nav.paymentManagement'), useDirectNav: true },
        { id: 'WhatsApp', route: 'Settings', params: { screen: 'WhatsAppSettings' }, icon: 'whatsapp', label: 'WhatsApp' },
        { id: 'Settings', route: 'Settings', icon: 'cog', label: i18n.t('nav.settings') || 'Paramètres' },
    ];

    return (
        <LinearGradient
            colors={[Colors.primary, Colors.primary + "dd", Colors.primary + "99"]}
            locations={[0, 0.6, 1]}
            style={styles.sidebar}
        >
            <View style={styles.header}>
                <Avatar.Icon size={40} icon="shield-home" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }} color="white" />
                <Text variant="titleLarge" style={styles.logoText}>SyndicPro</Text>
            </View>

            <ScrollView style={styles.menu}>
                {menuItems.map((item) => {
                    // Define which screens belong to each navigator
                    const dashboardScreens = ['DashboardMain', 'NotificationHistory'];
                    const propertiesScreens = ['ResidenceList', 'ResidenceDetail', 'Buildings', 'BuildingDetail', 'Apartments', 'ApartmentDetail', 'Services'];
                    const paymentScreens = ['BuildingPaymentScreen'];
                    const settingsScreens = ['MainSettings', 'DataManagement', 'ExcelGuide', 'WhatsAppSettings'];

                    let isActive = false;

                    if (item.id === 'Dashboard') {
                        isActive = dashboardScreens.includes(activeRoute) || activeRoute === 'Dashboard';
                    } else if (item.id === 'Properties') {
                        isActive = propertiesScreens.includes(activeRoute);
                    } else if (item.id === 'PaymentManagement') {
                        isActive = paymentScreens.includes(activeRoute);
                    } else if (item.id === 'Settings') {
                        isActive = settingsScreens.includes(activeRoute) || activeRoute === 'Settings';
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
                                    // Direct navigation to nested screen
                                    navigationRef.dispatch(
                                        CommonActions.navigate({
                                            name: 'Properties',
                                            params: { screen: 'BuildingPaymentScreen' }
                                        })
                                    );
                                } else {
                                    onNavigate(item.route, item.params);
                                }
                            }}
                            activeOpacity={0.7}
                        >
                            <MaterialCommunityIcons
                                name={item.icon as any}
                                size={24}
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
                    <Avatar.Icon
                        size={36}
                        icon="account"
                    />
                    <View style={styles.profileInfo}>
                        <Text variant="labelLarge" style={{ fontWeight: 'bold', color: 'white' }}>
                            {user?.displayName || i18n.t('common.admin')}
                        </Text>
                        <Text variant="bodySmall" style={{ color: 'rgba(255,255,255,0.7)' }}>
                            {i18n.t('common.syndic')}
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
        padding: 24,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#F8F9FA',
    },
    logoText: {
        fontWeight: 'bold',
        color: '#fff',
        letterSpacing: -0.5,
    },
    menu: {
        flex: 1,
        paddingTop: 16,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 24,
        gap: 16,
        position: 'relative',
    },
    activeMenuItem: {
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    menuLabel: {
        fontSize: 15,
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
        padding: 20,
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
