import React, { useState, useMemo } from 'react';
import { ScrollView, View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text, Card, Avatar, Button, Surface, Chip, IconButton, Portal, Modal, TextInput, Switch, SegmentedButtons, Menu } from 'react-native-paper';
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
import { Service } from '../../types';

export const ServiceManagementScreen = ({ route, navigation }: any) => {
    const residenceId = route?.params?.residenceId;
    const { services, buildings, residences, addService, updateService, deleteService } = useData();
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

    // Form state
    const [newName, setNewName] = useState('');
    const [newContact, setNewContact] = useState('');
    const [newPhone, setNewPhone] = useState('');
    const [newCost, setNewCost] = useState('');
    const [newCategory, setNewCategory] = useState<any>('Maintenance');
    const [newTargetId, setNewTargetId] = useState(residenceId || residences[0]?.id || '');
    const [targetMenuVisible, setTargetMenuVisible] = useState(false);

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const handleDownload = async (format: 'PDF' | 'CSV') => {
        const columns = ['name', 'category', 'contactPerson', 'phone', 'cost'];
        const title = isScoped && residence ? `${residence.name} - ${i18n.t('services.title')}` : i18n.t('services.title');
        if (format === 'PDF') await ExportService.exportToPDF(title, displayedServices, columns);
        else await ExportService.exportToCSV('services_report', displayedServices, columns);
    };

    const handleAdd = async () => {
        if (!newName || !newCost || !newTargetId) {
            showNotification('Veuillez remplir tous les champs obligatoires', 'error');
            return;
        }

        const isBuilding = buildings.some(b => b.id === newTargetId);
        
        const newService: Service = {
            id: Date.now().toString(),
            name: newName,
            category: newCategory,
            contactPerson: newContact,
            phone: newPhone,
            cost: parseFloat(newCost) || 0,
            isActive: true,
            targetId: newTargetId,
            targetType: isBuilding ? 'building' : 'residence'
        };

        try {
            await addService(newService);
            showNotification(i18n.t('common.success'));
            setModalVisible(false);
            // Reset form
            setNewName('');
            setNewContact('');
            setNewPhone('');
            setNewCost('');
        } catch (error) {
            showNotification('Error saving service', 'error');
        }
    };

    const confirmDelete = (id: string) => {
        setServiceToDelete(id);
        setDeleteDialogVisible(true);
    };

    const handleDelete = async () => {
        if (serviceToDelete) {
            await deleteService(serviceToDelete);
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
            case 'Electricity': return 'lightning-bolt';
            case 'Plumbing': return 'pipe-leak';
            default: return 'hammer';
        }
    }

    const availableTargets = useMemo(() => {
        const list = residences.map(r => ({ id: r.id, name: r.name, type: 'Résidence' }));
        buildings.forEach(b => {
            const res = residences.find(r => r.id === b.residenceId);
            list.push({ id: b.id, name: `${res?.name || ''} - ${b.name}`, type: 'Bâtiment' });
        });
        return list;
    }, [residences, buildings]);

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
                            {displayedServices.length > 0 ? (
                                displayedServices.map(service => {
                                    const target = residences.find(r => r.id === service.targetId) || buildings.find(b => b.id === service.targetId);
                                    return (
                                        <Card key={service.id} style={[styles.serviceCard, numColumns > 1 && { width: `${100 / numColumns - 2}%` }]}>
                                            <Card.Content>
                                                <View style={styles.serviceHeader}>
                                                    <View style={[styles.iconBox, !service.isActive && { backgroundColor: '#F0F0F0' }]}><MaterialCommunityIcons name={getCategoryIcon(service.category)} size={28} color={service.isActive ? Colors.primary : Colors.textSecondary} /></View>
                                                    <View style={{ flex: 1, marginLeft: 15 }}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text variant="titleMedium" style={[{ fontWeight: 'bold' }, !service.isActive && { color: Colors.textSecondary }]}>{service.name}</Text><Switch value={service.isActive} onValueChange={(val) => updateService({ ...service, isActive: val })} color={Colors.primary} /></View>
                                                        <Text variant="bodySmall" style={{ color: Colors.textSecondary }}>{i18n.t(`services.${service.category?.toLowerCase() || 'maintenance'}`)} • {target?.name || i18n.t('services.allSites')}</Text>
                                                    </View>
                                                </View>
                                                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: -10, marginBottom: 10 }}><Text variant="titleMedium" style={[{ fontWeight: 'bold', color: Colors.primary }, !service.isActive && { color: Colors.textSecondary, textDecorationLine: 'line-through' }]}>{(service.cost || 0).toLocaleString()} MAD</Text></View>
                                                <View style={styles.staffInfo}>
                                                    <View style={styles.infoRow}><MaterialCommunityIcons name="account" size={16} color={Colors.textSecondary} /><Text style={styles.infoText}>{service.contactPerson}</Text></View>
                                                    <View style={styles.infoRow}><MaterialCommunityIcons name="phone" size={16} color={Colors.textSecondary} /><Text style={styles.infoText}>{service.phone}</Text></View>
                                                </View>
                                                <View style={styles.actions}>
                                                    <IconButton icon="phone-outline" iconColor={Colors.primary} onPress={() => Alert.alert('Appel', `Appeler ${service.contactPerson} (${service.phone})?`)} />
                                                    <IconButton icon="delete-outline" iconColor={Colors.error} onPress={() => confirmDelete(service.id)} />
                                                </View>
                                            </Card.Content>
                                        </Card>
                                    );
                                })
                            ) : (
                                <View style={styles.emptyContainer}>
                                    <MaterialCommunityIcons name="wrench-outline" size={60} color="#DDD" />
                                    <Text style={styles.emptyText}>{i18n.t('services.noServicesFound') || 'Aucun prestataire trouvé'}</Text>
                                </View>
                            )}
                        </View>
                        <Button mode="contained-tonal" icon="plus" style={styles.addBtn} onPress={() => setModalVisible(true)}>{i18n.t('services.addNewService')}</Button>
                    </View>
                </ResponsiveLayout>
            </SafeAreaView>

            <Portal>
                <Modal visible={isModalVisible} onDismiss={() => setModalVisible(false)} contentContainerStyle={styles.modal}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Text variant="headlineSmall" style={styles.modalTitle}>{i18n.t('services.addServiceProvider')}</Text>
                        
                        {!residenceId && (
                            <View style={{ marginBottom: 15, alignSelf: 'flex-start' }}>
                                <Text variant="bodySmall" style={{ marginBottom: 5, color: Colors.textSecondary }}>Cible (Résidence ou Immeuble)</Text>
                                <Menu
                                    visible={targetMenuVisible}
                                    onDismiss={() => setTargetMenuVisible(false)}
                                    anchor={<Button mode="outlined" onPress={() => setTargetMenuVisible(true)} icon="map-marker-radius">{availableTargets.find(t => t.id === newTargetId)?.name || 'Sélectionner'}</Button>}
                                >
                                    {availableTargets.map(t => (
                                        <Menu.Item key={t.id} onPress={() => { setNewTargetId(t.id); setTargetMenuVisible(false); }} title={t.name} />
                                    ))}
                                </Menu>
                            </View>
                        )}

                        <TextInput label={i18n.t('services.serviceNameLabel')} value={newName} onChangeText={setNewName} style={styles.input} mode="outlined" />
                        
                        <View style={{ marginBottom: 15 }}>
                            <Text variant="bodySmall" style={{ marginBottom: 8, color: Colors.textSecondary }}>Catégorie</Text>
                            <SegmentedButtons
                                value={newCategory}
                                onValueChange={setNewCategory}
                                buttons={[
                                    { value: 'Maintenance', icon: 'wrench', label: 'Main' },
                                    { value: 'Security', icon: 'shield', label: 'Sec' },
                                    { value: 'Cleaning', icon: 'broom', label: 'Clean' },
                                ]}
                            />
                        </View>

                        <TextInput label="Coût mensuel (MAD)" value={newCost} onChangeText={setNewCost} keyboardType="numeric" style={styles.input} mode="outlined" />
                        <TextInput label={i18n.t('services.contactPersonLabel')} value={newContact} onChangeText={setNewContact} style={styles.input} mode="outlined" />
                        <TextInput label="Téléphone" value={newPhone} onChangeText={setNewPhone} keyboardType="phone-pad" style={styles.input} mode="outlined" />

                        <View style={styles.modalActions}>
                            <Button mode="contained" onPress={handleAdd} style={styles.flexBtn}>{i18n.t('services.createEntry')}</Button>
                            <Button onPress={() => setModalVisible(false)} textColor="#666" style={styles.flexBtn}>{i18n.t('common.cancel')}</Button>
                        </View>
                    </ScrollView>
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
    staffInfo: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10, paddingHorizontal: 5 },
    infoRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    infoText: { color: Colors.textSecondary, fontSize: 13 },
    actions: { flexDirection: 'row', justifyContent: 'flex-end', borderTopWidth: 1, borderTopColor: '#F5F5F5', marginTop: 5 },
    addBtn: { marginTop: 10, borderRadius: 12 },
    modal: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 20, maxWidth: 500, width: '95%', alignSelf: 'center', maxHeight: '80%' },
    modalTitle: { marginBottom: 20, fontWeight: 'bold', color: Colors.primary },
    input: { marginBottom: 15 },
    modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 10 },
    flexBtn: { flex: 1, borderRadius: 12 },
    emptyContainer: { padding: 40, alignItems: 'center' },
    emptyText: { marginTop: 20, color: Colors.textSecondary, textAlign: 'center' },
});
