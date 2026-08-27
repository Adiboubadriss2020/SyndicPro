import React, { useState } from 'react';
import { ScrollView, View, StyleSheet, TouchableOpacity, Alert, Platform, Dimensions, Image, ActivityIndicator } from 'react-native';
import { Text, Card, Avatar, Button, Surface, Portal, Modal, TextInput, IconButton, FAB, Checkbox } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenHeader } from '../../components/layout/ScreenHeader';
import * as ImagePicker from 'expo-image-picker';
import i18n from '../../i18n';
import { ExportService } from '../../services/ExportService';
import { DeleteConfirmationDialog } from '../../components/DeleteConfirmationDialog';
import { CenteredNotification } from '../../components/CenteredNotification';
import { useResponsive } from '../../hooks/useResponsive';
import { CountUpText } from '../../components/CountUpText';
import { uploadImageAsync } from '../../services/cloudinaryUpload';
import { downloadTemplate, pickAndReadWorkbook, parseBuildingImport, showExcelImportErrors, formatImportErrors } from '../../utils/excelHelper';
import { ExcelImportBanner } from '../../components/ExcelImportBanner';

export const ResidenceDetailScreen = ({ route, navigation }: any) => {
    const residenceId = route.params.residenceId;
    const { residences, buildings, updateResidence, deleteResidence, addBuilding, bulkAddBuildings, profileLoading, userProfile } = useData();
    const { isMobile } = useResponsive();
    const formScrollMaxH = Math.min(Dimensions.get('window').height * 0.72, 640);

    const residence = residences.find(r => r.id === residenceId);
    const residenceBuildings = buildings.filter(b => b.residenceId === residenceId);

    const [isEditModalVisible, setEditModalVisible] = useState(false);
    const [isAddBuildingVisible, setAddBuildingVisible] = useState(false);
    const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });
    const [isExportModalVisible, setExportModalVisible] = useState(false);
    const [isBulkMode, setIsBulkMode] = useState(false);
    const [excelFeedback, setExcelFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
    const [excelBusy, setExcelBusy] = useState(false);

    // Form states
    const [editName, setEditName] = useState(residence?.name || '');
    const [editAddress, setEditAddress] = useState(residence?.address || '');
    const [editBuildingCount, setEditBuildingCount] = useState(residence?.totalBuildings.toString() || '0');
    const [editDesc, setEditDesc] = useState(residence?.description || '');

    // Building Form states
    const [newBldName, setNewBldName] = useState('');
    const [newBldFloors, setNewBldFloors] = useState('');
    const [newBldUnits, setNewBldUnits] = useState('');
    const [newBldManager, setNewBldManager] = useState('');
    const [newBldPhone, setNewBldPhone] = useState('');
    const [newBldImage, setNewBldImage] = useState<string | null>(null);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [syndicAmount, setSyndicAmount] = useState('');

    if (!residence) return null;

    const pickImage = async () => {
        if (uploadingImage) return;
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.8,
        });

        if (result.canceled) return;

        const localUri = result.assets[0].uri;
        setNewBldImage(localUri);
        setUploadingImage(true);
        try {
            const { secure_url } = await uploadImageAsync(localUri);
            setNewBldImage(secure_url);
        } catch (e) {
            console.error('Building image upload failed:', e);
            setNewBldImage(null);
            setNotification({
                visible: true,
                message: i18n.t('errors.uploadFailed'),
                type: 'error',
            });
        } finally {
            setUploadingImage(false);
        }
    };

    const handleUpdate = () => {
        if (!editName || !editAddress) return;
        updateResidence({
            ...residence,
            name: editName,
            address: editAddress,
            totalBuildings: 0, // Ignored by enrichment
            description: editDesc
        });
        setEditModalVisible(false);
        showNotification(i18n.t('residenceDetail.residenceUpdated'));
    };

    const handleDeleteConfirm = () => {
        setDeleteDialogVisible(true);
    };

    const handleDelete = () => {
        deleteResidence(residence.id);
        setDeleteDialogVisible(false);
        navigation.goBack();
    };

    const handleAddBuilding = async () => {
        if (!newBldName.trim()) {
            showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('buildings.buildingNameLabel') }), 'error');
            return;
        }
        const floorsInt = parseInt(newBldFloors);
        if (isNaN(floorsInt) || floorsInt <= 0) {
            showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('buildings.floors') }), 'error');
            return;
        }
        const unitsInt = parseInt(newBldUnits);
        if (isNaN(unitsInt) || unitsInt <= 0) {
            showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('buildings.totalApartments') }), 'error');
            return;
        }

        // Validate Building Quota
        if (userProfile && userProfile.maxBuildings != null && userProfile.maxBuildings >= 0) {
            const remainingBld = Math.max(0, userProfile.maxBuildings - buildings.length);
            if (remainingBld <= 0) {
                showNotification(`Quota d'immeubles dépassé ! (Quota admin: ${userProfile.maxBuildings}, Utilisés: ${buildings.length}). Impossible d'ajouter un nouvel immeuble.`, 'error');
                return;
            }
        }

        // Uniqueness check: building names within this residence
        const isDuplicate = residenceBuildings.some(b => b.name.toLowerCase() === newBldName.trim().toLowerCase());
        if (isDuplicate) {
            setNotification({ visible: true, message: i18n.t('errors.alreadyExists', { name: newBldName.trim() }), type: 'error' });
            return;
        }

        try {
            await addBuilding({
            id: `bld-${Date.now()}`,
            residenceId: residence.id,
            name: newBldName,
            address: residence.address,
            floors: parseInt(newBldFloors) || 5,
            totalApartments: parseInt(newBldUnits) || 0,
            managerName: newBldManager,
            managerPhone: newBldPhone,
            image: newBldImage,
            assignedServices: [],
            syndicAmount: parseFloat(syndicAmount) || residence.defaultSyndicAmount || 0
            });
        } catch (e: any) {
            showNotification(e?.message || "Limite immeubles atteinte", 'error');
            return;
        }
        resetBldForm();
        setAddBuildingVisible(false);
        showNotification(i18n.t('residenceDetail.buildingAdded'));
    };

    const handleBulkImportBuildings = async () => {
        if (!residence) return;
        setExcelFeedback(null);
        setExcelBusy(true);
        try {
            const workbook = await pickAndReadWorkbook();
            if (!workbook) return;

            const { items, errors, duplicates } = parseBuildingImport(workbook, {
                residences,
                buildings,
                fallbackResidenceId: residence.id,
                defaultAddress: residence.address,
                defaultSyndicAmount: residence.defaultSyndicAmount,
                existingCount: residenceBuildings.length,
                capacityLimit: residence.totalBuildings,
            });

            if (errors.length > 0) {
                showExcelImportErrors(errors);
                setExcelFeedback({ type: 'error', message: formatImportErrors(errors) });
                return;
            }

            if (items.length > 0) {
                try {
                    await bulkAddBuildings(items);
                } catch (quotaErr: any) {
                    const msg = quotaErr?.message || "Limite immeubles atteinte";
                    setExcelFeedback({ type: 'error', message: msg });
                    setNotification({ visible: true, message: msg, type: 'error' });
                    return;
                }
                setAddBuildingVisible(false);
                setIsBulkMode(false);
                setExcelFeedback(null);
                const msg = i18n.t('residences.importSuccess', { count: items.length });
                const detail = duplicates.length > 0 ? ` (${duplicates.length} ${i18n.t('errors.ignoredDuplicates')})` : "";
                setNotification({ visible: true, message: msg + detail, type: 'success' });
            } else if (duplicates.length > 0) {
                const msg = i18n.t('errors.alreadyExists', { name: duplicates.slice(0, 2).join(", ") + (duplicates.length > 2 ? "..." : "") });
                setExcelFeedback({ type: 'error', message: msg });
                setNotification({ visible: true, message: msg, type: 'error' });
            } else {
                const msg = i18n.t('errors.excelNoValidRows');
                setExcelFeedback({ type: 'error', message: msg });
                setNotification({ visible: true, message: msg, type: 'error' });
            }
        } catch (e: any) {
            console.error("Bulk Import Error:", e);
            const msg = `${i18n.t('errors.importError')}: ${e.message}`;
            setExcelFeedback({ type: 'error', message: msg });
            setNotification({ visible: true, message: msg, type: 'error' });
        } finally {
            setExcelBusy(false);
        }
    };

    const resetBldForm = () => {
        setNewBldName('');
        setNewBldFloors('');
        setNewBldUnits('');
        setNewBldManager('');
        setNewBldPhone('');
        setNewBldImage(null);
        setUploadingImage(false);
        setSyndicAmount('');
    };

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const handleDownload = () => {
        setExportModalVisible(true);
    };

    const confirmExport = async (format: 'PDF' | 'CSV') => {
        setExportModalVisible(false);
        try {
            if (format === 'PDF') {
                const columns = ['name', 'address', 'totalApartments'];
                await ExportService.exportToPDF(`${residence.name} - Report`, residenceBuildings, columns);
            } else {
                // Enrich buildings with residenceName for export mapping
                const exportData = residenceBuildings.map(b => ({ ...b, residenceName: residence.name }));
                const columns = ['residenceName', 'name', 'address', 'floors', 'totalApartments'];
                await ExportService.exportToExcel(`${residence.name.replace(/\s/g, '_')}_immeubles`, exportData, columns);
            }
        } catch (error) {
            console.error("Export error:", error);
            showNotification("Export failed", 'error');
        }
    };

    return (
        <View style={styles.container}>
            <ScreenHeader
                title={residence.name}
                onBack={() => navigation.goBack()}
                right={
                    <View style={{ flexDirection: 'row' }}>
                        <IconButton icon="pencil-outline" size={22} iconColor="white" onPress={() => {
                            setEditName(residence.name);
                            setEditAddress(residence.address);
                            setEditBuildingCount(residence.totalBuildings.toString());
                            setEditDesc(residence.description || '');
                            setEditModalVisible(true);
                        }} />
                        <IconButton icon="delete-outline" size={22} iconColor="white" onPress={handleDeleteConfirm} />
                    </View>
                }
            />
            <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
                    <View style={styles.content}>
                        <View style={styles.webContainer}>
                            {/* Summary Metrics (Widget Style) */}
                            <Surface style={[styles.summaryCard, !isMobile && styles.webSummaryCard]} elevation={2}>
                                <View style={[styles.summaryStats, !isMobile && styles.summaryStatsDesktop]}>
                                    <View style={[styles.statWidget, styles.horizontalWidget]}>
                                        <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                                            <MaterialCommunityIcons name="home-group" size={isMobile ? 20 : 24} color={Colors.primary} />
                                        </View>
                                        <View style={styles.statTextCol}>
                                            <Text style={styles.statLabel}>{i18n.t('residenceDetail.occupancy')}</Text>
                                            <CountUpText
                                                value={residence.occupancyRate}
                                                suffix="%"
                                                style={[styles.statValue, { color: Colors.primary, fontSize: isMobile ? 16 : 20 }]}
                                            />
                                            {!isMobile && <Text style={styles.statSub}>Taux d'occupation</Text>}
                                        </View>
                                    </View>

                                    {isMobile ? <View style={styles.dividerVertical} /> : <View style={styles.webDividerVertical} />}

                                    {/* Buildings */}
                                    <View style={[styles.statWidget, styles.horizontalWidget]}>
                                        <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                                            <MaterialCommunityIcons name="office-building" size={isMobile ? 20 : 24} color={Colors.secondary} />
                                        </View>
                                        <View style={styles.statTextCol}>
                                            <Text style={styles.statLabel}>{i18n.t('residenceDetail.buildings')}</Text>
                                            <CountUpText
                                                value={residence.actualBuildingsCount || 0}
                                                style={[styles.statValue, { color: Colors.secondary, fontSize: isMobile ? 16 : 20 }]}
                                            />
                                            {!isMobile && <Text style={styles.statSub}>Immeubles actifs</Text>}
                                        </View>
                                    </View>

                                    {isMobile ? <View style={styles.dividerVertical} /> : <View style={styles.webDividerVertical} />}

                                    {/* Revenue */}
                                    <View style={[styles.statWidget, styles.horizontalWidget]}>
                                        <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                                            <MaterialCommunityIcons name="trending-up" size={isMobile ? 20 : 24} color={Colors.success} />
                                        </View>
                                        <View style={styles.statTextCol}>
                                            <Text style={styles.statLabel}>{i18n.t('financial.revenue')}</Text>
                                            <CountUpText
                                                value={(residence as any).financials.totalRevenue}
                                                prefix="+"
                                                suffix=" MAD"
                                                style={[styles.statValue, { color: Colors.success, fontSize: isMobile ? 13 : 18 }]}
                                            />
                                            {!isMobile && <Text style={styles.statSub}>{i18n.t('financial.paid')}</Text>}
                                        </View>
                                    </View>
                                </View>
                            </Surface>

                            {/* Quick Actions */}
                            <View style={styles.section}>
                                <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('residenceDetail.residenceAnalytics')}</Text>
                                <View style={styles.actionGrid}>
                                    <ActionCard icon="finance" label={i18n.t('residenceDetail.financials')} color="#4CAF50" onPress={() => navigation.navigate('Financial', { residenceId: residence.id })} />
                                    <ActionCard icon="receipt" label={i18n.t('residenceDetail.incidents')} color="#FF9800" onPress={() => navigation.navigate('Expenses', { residenceId: residence.id })} />
                                    <ActionCard icon="file-download" label={i18n.t('residenceDetail.export')} color="#9C27B0" onPress={handleDownload} />
                                </View>
                            </View>

                            {/* Buildings List */}
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('residenceDetail.buildings')}</Text>
                                    <TouchableOpacity onPress={() => navigation.navigate('Buildings', { residenceId: residence.id })}>
                                        <Text style={styles.seeAll}>{i18n.t('residenceDetail.seeAll')}</Text>
                                    </TouchableOpacity>
                                </View>

                                {residenceBuildings.map(building => (
                                    <Card key={building.id} style={styles.buildingCard} onPress={() => navigation.navigate('BuildingDetail', { buildingId: building.id })}>
                                        <Card.Content style={styles.buildingContent}>
                                            {building.image ? (
                                                <Avatar.Image key={building.image} size={40} source={{ uri: building.image }} style={{ backgroundColor: 'transparent' }} />
                                            ) : (
                                                <Avatar.Icon size={40} icon="office-building" style={{ backgroundColor: Colors.primary + '20' }} color={Colors.primary} />
                                            )}
                                            <View style={{ flex: 1, marginLeft: 15 }}>
                                                <Text variant="titleMedium" style={{ fontWeight: 'bold' }}>{building.name}</Text>
                                                <Text variant="bodySmall" style={{ color: Colors.textSecondary }}>{residence.address}</Text>
                                            </View>
                                            <MaterialCommunityIcons name="chevron-right" size={24} color={Colors.textSecondary} />
                                        </Card.Content>
                                    </Card>
                                ))}
                            </View>
                        </View>
                    </View>
                </ScrollView>
                <FAB
                    icon="plus"
                    style={styles.fab}
                    onPress={() => {
                        setAddBuildingVisible(true);
                        if (residence.defaultSyndicAmount) {
                            setSyndicAmount(residence.defaultSyndicAmount.toString());
                        }
                    }}
                    color="white"
                    label={i18n.t('residenceDetail.addBuilding')}
                />
            </SafeAreaView>

            {/* Modals */}
            <Portal>
                <Modal visible={isEditModalVisible} onDismiss={() => setEditModalVisible(false)} contentContainerStyle={styles.modal}>
                    <Text variant="titleLarge" style={styles.modalMainTitle}>{i18n.t('residences.editResidence')}</Text>
                    <TextInput label={i18n.t('residences.residenceName')} value={editName} onChangeText={setEditName} style={styles.input} mode="outlined" />
                    <TextInput label={i18n.t('residences.address')} value={editAddress} onChangeText={setEditAddress} style={styles.input} mode="outlined" />
                    <TextInput label={i18n.t('residences.descriptionOptional')} value={editDesc} onChangeText={setEditDesc} style={styles.input} mode="outlined" multiline numberOfLines={3} />
                    <View style={styles.modalActions}>
                        <Button mode="contained" onPress={handleUpdate} style={styles.flexBtn}>{i18n.t('residences.updateResidence')}</Button>
                        <Button onPress={() => setEditModalVisible(false)} textColor="#666" style={styles.flexBtn}>{i18n.t('common.cancel')}</Button>
                    </View>
                </Modal>

                <Modal visible={isAddBuildingVisible} onDismiss={() => {
                    setAddBuildingVisible(false);
                    setIsBulkMode(false);
                    resetBldForm();
                }} contentContainerStyle={styles.modal}>
                    <View style={styles.modalTabs}>
                        <TouchableOpacity onPress={() => setIsBulkMode(false)} style={[styles.modalTab, !isBulkMode && styles.activeTab]}>
                            <Text style={[styles.tabText, !isBulkMode && styles.activeTabText]}>{i18n.t('residences.singleAdd')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setIsBulkMode(true)} style={[styles.modalTab, isBulkMode && styles.activeTab]}>
                            <Text style={[styles.tabText, isBulkMode && styles.activeTabText]}>{i18n.t('residences.bulkImport')}</Text>
                        </TouchableOpacity>
                    </View>

                    <Text variant="titleLarge" style={styles.modalMainTitle}>{isBulkMode ? i18n.t('residences.importExcelFile') : i18n.t('residenceDetail.addBuilding')}</Text>

                    {!isBulkMode ? (
                        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: formScrollMaxH }} keyboardShouldPersistTaps="handled">
                            {newBldImage ? (
                                <TouchableOpacity onPress={pickImage} disabled={uploadingImage} style={{ marginBottom: 15, alignItems: 'center' }}>
                                    <View style={{ width: '100%', height: 150, borderRadius: 12, overflow: 'hidden' }}>
                                        <Image source={{ uri: newBldImage }} style={{ width: '100%', height: 150, borderRadius: 12 }} />
                                        {uploadingImage && (
                                            <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' }}>
                                                <ActivityIndicator color="#fff" />
                                                <Text style={{ color: '#fff', marginTop: 8, fontSize: 12 }}>{i18n.t('common.uploadingPhoto')}</Text>
                                            </View>
                                        )}
                                    </View>
                                    <Text style={{ marginTop: 5, color: Colors.primary }}>{i18n.t('residences.changePhoto')}</Text>
                                </TouchableOpacity>
                            ) : (
                                <Button icon="camera" mode="outlined" onPress={pickImage} loading={uploadingImage} disabled={uploadingImage} style={{ marginBottom: 15 }}>
                                    {i18n.t('residences.addOptionalPhoto')}
                                </Button>
                            )}

                            <TextInput label={i18n.t('buildings.buildingNameLabel')} value={newBldName} onChangeText={setNewBldName} style={styles.input} mode="outlined" />

                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                <TextInput label={i18n.t('buildings.floors')} value={newBldFloors} onChangeText={setNewBldFloors} style={[styles.input, { flex: 1 }]} mode="outlined" keyboardType="numeric" />
                                <TextInput label={i18n.t('buildings.totalApartments')} value={newBldUnits} onChangeText={setNewBldUnits} style={[styles.input, { flex: 1 }]} mode="outlined" keyboardType="numeric" />
                            </View>

                            <TextInput label={i18n.t('buildings.managerName')} value={newBldManager} onChangeText={setNewBldManager} style={styles.input} mode="outlined" />
                            <TextInput label={i18n.t('buildings.managerPhone')} value={newBldPhone} onChangeText={setNewBldPhone} style={styles.input} mode="outlined" keyboardType="phone-pad" />

                            <TextInput
                                label={i18n.t('buildings.syndicAmount')}
                                value={syndicAmount}
                                onChangeText={setSyndicAmount}
                                style={styles.input}
                                mode="outlined"
                                keyboardType="numeric"
                            />
                        </ScrollView>
                    ) : (
                        <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                            <MaterialCommunityIcons name="file-excel" size={60} color={Colors.success} style={{ marginBottom: 15 }} />
                            <Text style={{ textAlign: 'center', color: '#666', marginBottom: 20 }}>
                                {i18n.t('residences.uploadExcelMessage')} {'\n'}
                                <Text style={{ fontWeight: 'bold' }}>{i18n.t('buildings.excelColumns')}</Text>
                            </Text>
                            <Button
                                mode="outlined"
                                icon="download"
                                onPress={() => downloadTemplate('buildings')}
                                style={[styles.modalBtn, { width: '100%', marginBottom: 8 }]}
                            >
                                {i18n.t('residences.downloadTemplate')}
                            </Button>
                            <ExcelImportBanner message={excelFeedback?.message} type={excelFeedback?.type} />
                            <Button mode="contained" icon="upload" onPress={handleBulkImportBuildings} style={[styles.modalBtn, { width: '100%' }]} loading={excelBusy} disabled={excelBusy}>
                                {i18n.t('residences.pickExcelFile')}
                            </Button>
                        </View>
                    )}
                    <View style={styles.modalActions}>
                        {!isBulkMode && (
                            <Button
                                mode="contained"
                                onPress={handleAddBuilding}
                                style={styles.flexBtn}
                                disabled={profileLoading || uploadingImage}
                                loading={profileLoading || uploadingImage}
                            >
                                {profileLoading ? "Chargement profil…" : i18n.t('residenceDetail.addBuilding')}
                            </Button>
                        )}
                        <Button onPress={() => {
                            setAddBuildingVisible(false);
                            resetBldForm();
                            setIsBulkMode(false);
                        }} textColor="#666" style={styles.flexBtn}>{i18n.t('common.cancel')}</Button>
                    </View>
                </Modal>

                <DeleteConfirmationDialog
                    visible={deleteDialogVisible}
                    onDismiss={() => setDeleteDialogVisible(false)}
                    onConfirm={handleDelete}
                    title={i18n.t('residences.deleteTitle')}
                    message={i18n.t('residences.deleteMessage')}
                />

                <CenteredNotification
                    visible={notification.visible}
                    message={notification.message}
                    type={notification.type}
                    onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
                />
            </Portal>

            {/* Export Choice Modal */}
            <Portal>
                <Modal visible={isExportModalVisible} onDismiss={() => setExportModalVisible(false)} contentContainerStyle={styles.exportModal}>
                    <View style={styles.exportIconHeader}>
                        <MaterialCommunityIcons name="file-export-outline" size={48} color={Colors.primary} />
                    </View>
                    <Text variant="headlineSmall" style={styles.exportTitle}>{i18n.t('residenceDetail.export')}</Text>
                    <Text style={styles.exportSubtitle}>{i18n.t('residences.pickFormat')}</Text>

                    <View style={styles.exportOptions}>
                        <TouchableOpacity style={styles.exportOption} onPress={() => confirmExport('PDF')}>
                            <View style={[styles.exportOptionIcon, { backgroundColor: '#FFEBEE' }]}>
                                <MaterialCommunityIcons name="file-pdf-box" size={32} color="#D32F2F" />
                            </View>
                            <Text style={styles.exportOptionText}>PDF Report</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.exportOption} onPress={() => confirmExport('CSV')}>
                            <View style={[styles.exportOptionIcon, { backgroundColor: '#E8F5E9' }]}>
                                <MaterialCommunityIcons name="file-excel" size={32} color="#2E7D32" />
                            </View>
                            <Text style={styles.exportOptionText}>CSV Data</Text>
                        </TouchableOpacity>
                    </View>

                    <Button onPress={() => setExportModalVisible(false)} style={{ marginTop: 20 }}>{i18n.t('common.cancel')}</Button>
                </Modal>
            </Portal>

        </View >
    );
};

const ActionCard = ({ icon, label, color, onPress }: any) => {
    const styles = actionStyles;
    return (
        <TouchableOpacity style={styles.actionCard} onPress={onPress}>
            <View style={[styles.actionIcon, { backgroundColor: color + '15' }]}>
                <MaterialCommunityIcons name={icon} size={28} color={color} />
            </View>
            <Text variant="labelMedium" style={styles.actionLabel}>{label}</Text>
        </TouchableOpacity>
    );
};

const actionStyles = StyleSheet.create({
    actionCard: {
        width: 100,
        alignItems: 'center',
        paddingVertical: 15,
        backgroundColor: 'white',
        borderRadius: 20,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
    },
    actionIcon: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    actionLabel: { color: Colors.textPrimary, textAlign: 'center', fontSize: 12, fontWeight: '500' },
});

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10, alignItems: 'center' },
    webContainer: { width: '100%', maxWidth: 800 },
    summaryCard: {
        backgroundColor: 'rgba(255,255,255,0.9)',
        borderRadius: 20,
        padding: 12,
        marginBottom: 16,
        width: '100%',
    },
    webSummaryCard: { padding: 14 },
    summaryStats: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
        gap: 12,
        flexWrap: 'wrap',
    },
    summaryStatsDesktop: {
        gap: 16,
    },
    statWidget: {
        flexGrow: 0,
        flexShrink: 1,
        flexBasis: 'auto',
        paddingVertical: 2,
        minWidth: 0,
    },
    horizontalWidget: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    statTextCol: {
        marginLeft: 8,
        minWidth: 0,
        flexShrink: 1,
    },
    statIconBox: {
        width: 42,
        height: 42,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'white',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    mobileStatIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
    },
    statLabel: { color: Colors.textSecondary, fontSize: 10, fontWeight: '600', marginBottom: 1 },
    statValue: { fontWeight: 'bold', flexShrink: 1 },
    statSub: { fontSize: 10, color: Colors.textTertiary, marginTop: 1 },
    dividerVertical: { width: 1, height: 36, backgroundColor: '#EEE', marginHorizontal: 4 },
    webDividerVertical: { width: 1, height: 44, backgroundColor: '#F0F0F0', marginHorizontal: 8 },
    section: { marginBottom: 25, width: '100%' },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    sectionTitle: { fontWeight: 'bold', color: Colors.textPrimary },
    seeAll: { color: Colors.primary, fontWeight: '600' },
    actionGrid: {
        flexDirection: 'row',
        marginTop: 10,
        gap: 20,
        justifyContent: 'center'
    },
    buildingCard: {
        backgroundColor: 'white',
        borderRadius: 20,
        marginBottom: 12,
        elevation: 1,
    },
    buildingContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
    },
    addBuildingBtn: {
        marginTop: 10,
        borderRadius: 12,
        borderColor: Colors.primary,
    },
    modal: {
        backgroundColor: 'white',
        padding: 24,
        marginHorizontal: 16,
        marginVertical: 20,
        borderRadius: 28,
        maxWidth: Platform.OS === 'web' ? 680 : 560,
        width: '92%',
        alignSelf: 'center',
    },
    modalMainTitle: { fontWeight: 'bold', marginBottom: 20, color: '#1A1A1A' },
    input: { marginBottom: 12, backgroundColor: 'white' },
    modalBtn: { borderRadius: 12, paddingVertical: 6, marginTop: 10 },
    modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 20 },
    flexBtn: { flex: 1, borderRadius: 12 },
    modalTabs: { flexDirection: 'row', backgroundColor: '#F5F5F5', borderRadius: 12, padding: 4, marginBottom: 20 },
    modalTab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
    activeTab: { backgroundColor: 'white', elevation: 2 },
    tabText: { color: '#666', fontWeight: 'bold' },
    activeTabText: { color: Colors.primary },
    deleteModal: { backgroundColor: 'white', padding: 30, margin: 20, borderRadius: 24, alignItems: 'center' },
    deleteIconContainer: { marginBottom: 20 },
    deleteTitle: { fontWeight: 'bold', color: '#1A1A1A', marginBottom: 12, textAlign: 'center' },
    deleteMessage: { color: '#666', textAlign: 'center', marginBottom: 24, lineHeight: 22 },
    deleteActions: { flexDirection: 'row', gap: 12, width: '100%' },
    cancelButton: { flex: 1, borderRadius: 12 },
    deleteButton: { flex: 1, borderRadius: 12 },
    fab: {
        position: 'absolute',
        margin: 16,
        right: 0,
        bottom: 80,
        backgroundColor: Colors.primary,
        borderRadius: 24,
        elevation: 4
    },
    exportModal: { backgroundColor: 'white', padding: 30, margin: 20, borderRadius: 28, alignItems: 'center', maxWidth: 400, width: '100%', alignSelf: 'center' },
    exportIconHeader: { marginBottom: 15 },
    exportTitle: { fontWeight: 'bold', color: '#1A1A1A', marginBottom: 5 },
    exportSubtitle: { color: '#666', marginBottom: 25, textAlign: 'center' },
    exportOptions: { flexDirection: 'row', gap: 20, width: '100%', justifyContent: 'center' },
    exportOption: { alignItems: 'center', width: 100 },
    exportOptionIcon: { width: 64, height: 64, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    exportOptionText: { fontWeight: '600', color: '#333', fontSize: 13 },
});
