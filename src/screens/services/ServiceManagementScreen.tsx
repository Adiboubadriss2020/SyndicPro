import React, { useState, useMemo } from 'react';
import { ScrollView, View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text, Card, Avatar, Button, Surface, Chip, IconButton, Portal, Modal, TextInput, Switch } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ExportService } from '../../services/ExportService';
import i18n from '../../i18n';
import { DeleteConfirmationDialog } from '../../components/DeleteConfirmationDialog';
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { CenteredNotification } from '../../components/CenteredNotification';

export const ServiceManagementScreen = ({ route, navigation }: any) => {
    const residenceId = route?.params?.residenceId;
    const { services, buildings, residences, updateService, deleteService } = useData();
    const [isScoped, setIsScoped] = useState(!!residenceId);
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });
    const [isModalVisible, setModalVisible] = useState(false);
    const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
    const [serviceToDelete, setServiceToDelete] = useState<string | null>(null);

    const { isMobile, getColumns } = useResponsive();
    const numColumns = getColumns(1, 2, 2, 3);

    const displayedServices = useMemo(() => {
        if (!isScoped || !residenceId) return services;
        const resBuildings = buildings.filter(b => b.residenceId === residenceId).map(b => b.id);
        return services.filter(s => s.targetId === residenceId || resBuildings.includes(s.targetId));
    }, [services, isScoped, residenceId, buildings]);

    const residence = residenceId ? residences.find(r => r.id === residenceId) : null;

    // Filter/Form state
    const [newName, setNewName] = useState('');
    const [newContact, setNewContact] = useState('');

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const handleDownload = async (format: 'PDF' | 'CSV') => {
        const columns = ['name', 'category', 'contactPerson', 'phone', 'cost'];
        const title = isScoped && residence ? `${residence.name} - ${i18n.t('services.title')}` : i18n.t('services.title');
        if (format === 'PDF') await ExportService.exportToPDF(title, displayedServices, columns);
        else await ExportService.exportToCSV('services_report', displayedServices, columns);
    };

    const handleAdd = () => {
        showNotification('Service saved! (Simulated)');
        setModalVisible(false);
    };

    const confirmDelete = (id: string) => {
        setServiceToDelete(id);
        setDeleteDialogVisible(true);
    };

    const handleDelete = () => {
        if (serviceToDelete) {
            deleteService(serviceToDelete);
            showNotification(i18n.t('common.success'));
            setDeleteDialogVisible(false);
            setServiceToDelete(null);
        }
    };

    const getCategoryIcon = (cat: string) => {
        switch (cat) {
            case 'Security': return 'shield-check';
            case 'Cleaning': return 'broom';
            case 'Maintenance': return 'wrench';
            case 'Lift': return 'elevator';
            default: return 'hammer';
        }
    }

    return (
        <View style={styles.container}>
            <LinearGradient colors={Colors.gradients.primary as [string, string, ...string[]]} style={styles.headerBG} />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><MaterialCommunityIcons name="arrow-left" size={24} color="white" /></TouchableOpacity>
                    <Text variant="headlineSmall" style={styles.headerTitle}>{isScoped && residence ? residence.name : i18n.t('services.title')}</Text>
                    <View style={{ flexDirection: 'row' }}>
                        <IconButton icon="file-pdf-box" iconColor="white" onPress={() => handleDownload('PDF')} />
                        <IconButton icon="file-excel" iconColor="white" onPress={() => handleDownload('CSV')} />
                    </View>
                </View>

                <View style={{ marginBottom: 10, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' }}>
                    {residenceId && (
                        <Chip selected={isScoped} onPress={() => setIsScoped(!isScoped)} style={{ backgroundColor: isScoped ? 'white' : 'rgba(255,255,255,0.2)' }} textStyle={{ color: isScoped ? Colors.primary : 'white' }} icon={isScoped ? "home-city" : "earth"}>
                            {isScoped ? residence?.name : i18n.t('services.allSites')}
                        </Chip>
                    )}
                </View>

                <ResponsiveLayout contentContainerStyle={{ paddingBottom: 100 }}>
                    <View style={styles.content}>
                        <View style={numColumns > 1 ? { flexDirection: 'row', flexWrap: 'wrap', gap: 15 } : null}>
                            {displayedServices.map(service => {
                                const target = residences.find(r => r.id === service.targetId) || buildings.find(b => b.id === service.targetId);
                                return (
                                    <Card key={service.id} style={[styles.serviceCard, numColumns > 1 && { width: `${100 / numColumns - 2}%` }]}>
                                        <Card.Content>
                                            <View style={styles.serviceHeader}>
                                                <View style={[styles.iconBox, !service.isActive && { backgroundColor: '#F0F0F0' }]}><MaterialCommunityIcons name={getCategoryIcon(service.category)} size={28} color={service.isActive ? Colors.primary : Colors.textSecondary} /></View>
                                                <View style={{ flex: 1, marginLeft: 15 }}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text variant="titleMedium" style={[{ fontWeight: 'bold' }, !service.isActive && { color: Colors.textSecondary }]}>{service.name}</Text><Switch value={service.isActive} onValueChange={(val) => updateService({ ...service, isActive: val })} color={Colors.primary} /></View>
                                                    <Text variant="bodySmall" style={{ color: Colors.textSecondary }}>{i18n.t(`services.${service.category.toLowerCase()}`)} • {target?.name || i18n.t('services.allSites')}</Text>
                                                </View>
                                            </View>
                                            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: -10, marginBottom: 10 }}><Text variant="titleMedium" style={[{ fontWeight: 'bold', color: Colors.primary }, !service.isActive && { color: Colors.textSecondary, textDecorationLine: 'line-through' }]}>{service.cost} MAD</Text></View>
                                            <View style={styles.staffInfo}>
                                                <View style={styles.infoRow}><MaterialCommunityIcons name="account" size={16} color={Colors.textSecondary} /><Text style={styles.infoText}>{service.contactPerson}</Text></View>
                                                <View style={styles.infoRow}><MaterialCommunityIcons name="phone" size={16} color={Colors.textSecondary} /><Text style={styles.infoText}>{service.phone}</Text></View>
                                            </View>
                                            <View style={styles.actions}>
                                                <Button mode="outlined" style={styles.actionBtn} onPress={() => showNotification(`Calling ${service.contactPerson}...`)}>{i18n.t('services.contact')}</Button>
                                                <Button mode="contained" style={[styles.actionBtn, { backgroundColor: Colors.primary }]} onPress={() => showNotification('Viewing contract details...')}>{i18n.t('services.details')}</Button>
                                                <IconButton icon="delete-outline" iconColor={Colors.error} size={24} onPress={() => confirmDelete(service.id)} />
                                            </View>
                                        </Card.Content>
                                    </Card>
                                );
                            })}
                        </View>
                        <Button mode="contained-tonal" icon="plus" style={styles.addBtn} onPress={() => setModalVisible(true)}>{i18n.t('services.addNewService')}</Button>
                    </View>
                </ResponsiveLayout>
            </SafeAreaView>

            <Portal>
                <Modal visible={isModalVisible} onDismiss={() => setModalVisible(false)} contentContainerStyle={styles.modal}>
                    <Text variant="headlineSmall" style={styles.modalTitle}>{i18n.t('services.addServiceProvider')}</Text>
                    <TextInput label={i18n.t('services.serviceNameLabel')} value={newName} onChangeText={setNewName} style={styles.input} mode="outlined" />
                    <TextInput label={i18n.t('services.contactPersonLabel')} value={newContact} onChangeText={setNewContact} style={styles.input} mode="outlined" />
                    <View style={styles.modalActions}>
                        <Button mode="contained" onPress={handleAdd} style={styles.flexBtn}>{i18n.t('services.createEntry')}</Button>
                        <Button onPress={() => setModalVisible(false)} textColor="#666" style={styles.flexBtn}>{i18n.t('common.cancel')}</Button>
                    </View>
                </Modal>
                <DeleteConfirmationDialog visible={deleteDialogVisible} onDismiss={() => setDeleteDialogVisible(false)} onConfirm={handleDelete} title={i18n.t('common.delete')} message={i18n.t('residences.deleteMessage')} />
            </Portal>
            <CenteredNotification
                visible={notification.visible}
                message={notification.message}
                type={notification.type}
                onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    headerBG: { position: 'absolute', top: 0, left: 0, right: 0, height: 150, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle: { color: 'white', fontWeight: 'bold', marginLeft: 10, flex: 1 },
    backBtn: { padding: 8 },
    content: { padding: 20 },
    serviceCard: { backgroundColor: 'white', borderRadius: 20, marginBottom: 20, elevation: 2 },
    serviceHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    iconBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: Colors.primary + '10', justifyContent: 'center', alignItems: 'center' },
    staffInfo: { flexDirection: 'row', gap: 20, marginBottom: 15, paddingHorizontal: 5 },
    infoRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    infoText: { color: Colors.textSecondary, fontSize: 13 },
    actions: { flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: '#F5F5F5', paddingTop: 15 },
    actionBtn: { flex: 1, borderRadius: 10 },
    addBtn: { marginTop: 10, borderRadius: 12 },
    modal: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 20, maxWidth: 400, width: '90%', alignSelf: 'center' },
    modalTitle: { marginBottom: 20, fontWeight: 'bold', color: Colors.primary },
    input: { marginBottom: 15 },
    modalBtn: { marginTop: 10, borderRadius: 10, paddingVertical: 5 },
    modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 20 },
    flexBtn: { flex: 1, borderRadius: 12 },
});
