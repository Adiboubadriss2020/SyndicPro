import React from 'react';
import { ScrollView, View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNotifications, NotificationItem } from '../../hooks/useNotifications';
import { useData } from '../../context/DataContext';

import i18n from '../../i18n';

export const NotificationHistoryScreen = ({ navigation }: any) => {
    const { notifications } = useNotifications();
    const { markNotificationsAsSeen } = useData();
    const [activeFilter, setActiveFilter] = React.useState<'all' | NotificationItem['type']>('all');

    React.useEffect(() => {
        markNotificationsAsSeen();
    }, []);

    const filteredNotifications = React.useMemo(() => {
        if (activeFilter === 'all') return notifications;
        return notifications.filter(n => n.type === activeFilter);
    }, [notifications, activeFilter]);

    const getRelativeDate = (dateStr: string) => {
        try {
            const date = new Date(dateStr);
            const today = new Date();
            const yesterday = new Date();
            yesterday.setDate(today.getDate() - 1);

            if (date.toDateString() === today.toDateString()) return i18n.t('notifications.today');
            if (date.toDateString() === yesterday.toDateString()) return i18n.t('notifications.yesterday');
            return dateStr;
        } catch {
            return dateStr;
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={Colors.gradients.primary as [string, string, ...string[]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.headerBG}
            />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                        <MaterialCommunityIcons name="arrow-left" size={22} color="white" />
                    </TouchableOpacity>
                    <Text variant="titleLarge" style={styles.headerTitle}>{i18n.t('notifications.activityHistory')}</Text>
                    <View style={{ width: 40 }} />
                </View>

                {/* Grid Filter Bar - 2 per row */}
                <View style={styles.gridFilterContainer}>
                    <View style={styles.filterRow}>
                        <GridFilterChip
                            label={i18n.t('notifications.allActivity')}
                            isActive={activeFilter === 'all'}
                            onPress={() => setActiveFilter('all')}
                        />
                        <GridFilterChip
                            label={i18n.t('notifications.received')}
                            icon="check-circle"
                            isActive={activeFilter === 'payment_received'}
                            activeColor={Colors.success}
                            onPress={() => setActiveFilter('payment_received')}
                        />
                    </View>
                    <View style={styles.filterRow}>
                        <GridFilterChip
                            label={i18n.t('notifications.toPayLate')}
                            icon="alert-circle"
                            isActive={activeFilter === 'payment_late'}
                            activeColor={Colors.error}
                            onPress={() => setActiveFilter('payment_late')}
                        />
                        <GridFilterChip
                            label={i18n.t('notifications.expenses')}
                            icon="receipt-text"
                            isActive={activeFilter === 'expense'}
                            activeColor="#FF9800"
                            onPress={() => setActiveFilter('expense')}
                        />
                    </View>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                    {filteredNotifications.length > 0 ? filteredNotifications.map(item => (
                        <TouchableOpacity
                            key={item.id}
                            onPress={() => {
                                if (item.type === 'expense') {
                                    navigation.navigate('Expenses', { searchText: item.subtitle });
                                } else if (item.apartmentId) {
                                    navigation.navigate('Properties', {
                                        screen: 'ApartmentDetail',
                                        params: { apartmentId: item.apartmentId }
                                    });
                                } else {
                                    navigation.navigate('Financial');
                                }
                            }}
                            activeOpacity={0.7}
                        >
                            <Surface style={styles.activityCard} elevation={0}>
                                <View style={styles.activityContent}>
                                    <View style={[styles.notiIconBg, { backgroundColor: item.color + '10' }]}>
                                        <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <View style={{ flex: 1 }}>
                                                <Text variant="labelLarge" style={{ fontWeight: '700', color: '#1A1A1A' }}>{item.title}</Text>
                                                <Text variant="bodySmall" style={{ color: Colors.textSecondary, marginTop: 1 }}>{item.subtitle}</Text>
                                            </View>
                                            <View style={{ alignItems: 'flex-end' }}>
                                                <Text style={[styles.amountText, { color: item.color }]}>{item.amount}</Text>
                                                <Text style={styles.notiDate}>{getRelativeDate(item.date)}</Text>
                                            </View>
                                        </View>
                                    </View>
                                </View>
                            </Surface>
                        </TouchableOpacity>
                    )) : (
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons name="filter-variant-remove" size={48} color="#DDD" />
                            <Text style={styles.emptyText}>{i18n.t('notifications.noActivity')}</Text>
                        </View>
                    )}
                </ScrollView>
            </SafeAreaView>
        </View>
    );
};

const GridFilterChip = ({ label, icon, isActive, activeColor, onPress }: any) => (
    <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        style={[
            styles.gridChip,
            isActive && { backgroundColor: 'white', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2 }
        ]}
    >
        {icon && <MaterialCommunityIcons name={icon as any} size={14} color={isActive ? (activeColor || Colors.primary) : 'rgba(255,255,255,0.7)'} style={{ marginRight: 6 }} />}
        <Text style={[
            styles.gridChipText,
            isActive && { color: activeColor || Colors.primary, fontWeight: '700' }
        ]}>{label}</Text>
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    headerBG: { position: 'absolute', top: 0, left: 0, right: 0, height: 160, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 16, paddingTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle: { color: 'white', fontWeight: 'bold' },
    backBtn: { padding: 4 },
    scrollContent: { padding: 16, paddingBottom: 60 },
    activityCard: {
        backgroundColor: 'white',
        borderRadius: 12,
        marginBottom: 8,
        padding: 12,
        borderWidth: 1,
        borderColor: '#F0F0F0'
    },
    activityContent: { flexDirection: 'row', alignItems: 'center' },
    notiIconBg: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    notiDate: { fontSize: 10, color: Colors.textSecondary, marginTop: 2 },
    amountText: { fontWeight: 'bold', fontSize: 14 },
    gridFilterContainer: { paddingHorizontal: 16, marginTop: 15, marginBottom: 5 },
    filterRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    gridChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        width: '48.5%', // 2 per row
        height: 38
    },
    gridChipText: { fontSize: 12, color: 'white', fontWeight: '600' },
    emptyState: { alignItems: 'center', marginTop: 100 },
    emptyText: { color: '#999', marginTop: 10, fontSize: 14 }
});
