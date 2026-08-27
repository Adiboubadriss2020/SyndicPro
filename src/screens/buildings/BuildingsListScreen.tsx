import React, { useState } from 'react';
import { View, FlatList, StyleSheet, TouchableOpacity, Alert, Platform, ScrollView, Dimensions, ActivityIndicator } from 'react-native';
import { Text, Searchbar, FAB, Portal, Modal, TextInput, Button, IconButton, Surface, Menu, Checkbox } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { Building } from '../../types';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenHeader } from '../../components/layout/ScreenHeader';
import { ExportService } from '../../services/ExportService';
import * as ImagePicker from 'expo-image-picker';
import i18n from '../../i18n';
import { Image } from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { DeleteConfirmationDialog } from '../../components/DeleteConfirmationDialog';
import { CenteredNotification } from '../../components/CenteredNotification';
import { downloadTemplate, pickAndReadWorkbook, parseBuildingImport, showExcelImportErrors, formatImportErrors } from '../../utils/excelHelper';
import { ExcelImportBanner } from '../../components/ExcelImportBanner';
import { formatQuotaLabel } from '../../utils/sellerAdmin';
import { uploadImageAsync } from '../../services/cloudinaryUpload';

export const BuildingsListScreen = ({ route, navigation }: any) => {
    const residenceId = route?.params?.residenceId;
    const { buildings, residences, apartments, addBuilding, updateBuilding, deleteBuilding, bulkAddBuildings, profileLoading, userProfile } = useData();
    const formScrollMaxH = Math.min(Dimensions.get('window').height * 0.72, 640);
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalVisible, setModalVisible] = useState(false);
    const [isBulkMode, setIsBulkMode] = useState(false);
    const [excelFeedback, setExcelFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
    const [excelBusy, setExcelBusy] = useState(false);
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
    const [menuVisible, setMenuVisible] = useState(false);
    const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<string | null>(null);

    const { isMobile, getColumns } = useResponsive();
    const numColumns = getColumns(1, 2, 3, 3);

    // Selection mode state
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // Edit mode state
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form state
    const [newName, setNewName] = useState('');
    const [newFloors, setNewFloors] = useState('');
    const [newAptCount, setNewAptCount] = useState('');
    const [newManagerName, setNewManagerName] = useState('');
    const [newManagerPhone, setNewManagerPhone] = useState('');
    const [newImage, setNewImage] = useState<string | null>(null);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [syndicAmount, setSyndicAmount] = useState('');
    const [targetResId, setTargetResId] = useState(residenceId || (residences[0]?.id));
    const [targetResMenuVisible, setTargetResMenuVisible] = useState(false);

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
        setNewImage(localUri);
        setUploadingImage(true);
        try {
            const { secure_url } = await uploadImageAsync(localUri);
            setNewImage(secure_url);
        } catch (e) {
            console.error('Building image upload failed:', e);
            setNewImage(null);
            setNotification({
                visible: true,
                message: i18n.t('errors.uploadFailed'),
                type: 'error',
            });
        } finally {
            setUploadingImage(false);
        }
    };

    const filteredBuildings = buildings.filter(b => {
        const matchesResidence = residenceId ? b.residenceId === residenceId : true;
        const matchesSearch = b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            b.managerName?.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesResidence && matchesSearch;
    });

    const residence = residenceId ? residences.find(r => r.id === residenceId) : null;

    const handleAdd = async () => {
        if (!newName.trim()) {
            showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('buildings.buildingNameLabel') }), 'error');
            return;
        }
        const floorsInt = parseInt(newFloors);
        if (isNaN(floorsInt) || floorsInt <= 0) {
            showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('buildings.floors') }), 'error');
            return;
        }
        const aptCountInt = parseInt(newAptCount);
        if (isNaN(aptCountInt) || aptCountInt <= 0) {
            showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('buildings.totalApartments') }), 'error');
            return;
        }

        // Validate Building Quota
        if (userProfile && userProfile.maxBuildings != null && userProfile.maxBuildings >= 0 && !isEditMode) {
            const remainingBld = Math.max(0, userProfile.maxBuildings - buildings.length);
            if (remainingBld <= 0) {
                showNotification(`Quota d'immeubles dépassé ! (Quota admin: ${userProfile.maxBuildings}, Utilisés: ${buildings.length}). Impossible d'ajouter un nouvel immeuble.`, 'error');
                return;
            }
        }

        // Validate Apartment Quota for aptCountInt
        if (userProfile && userProfile.maxApartments != null && userProfile.maxApartments >= 0 && !isEditMode) {
            const remainingApt = Math.max(0, userProfile.maxApartments - apartments.length);
            if (aptCountInt > remainingApt) {
                showNotification(`Quota d'appartements dépassé ! Vous spécifiez ${aptCountInt} appartements, mais votre limite disponible est de ${remainingApt} (Quota admin: ${userProfile.maxApartments}, Utilisés: ${apartments.length}).`, 'error');
                return;
            }
        }

        // Uniqueness check: building names within the selected residence
        const isDuplicate = buildings.some(b =>
            b.residenceId === targetResId &&
            b.name.toLowerCase() === newName.trim().toLowerCase() &&
            b.id !== editingId
        );

        if (isDuplicate) {
            showNotification(i18n.t('errors.alreadyExists', { name: newName.trim() }), 'error');
            return;
        }

        if (isEditMode && editingId) {
            const currentBld = buildings.find(b => b.id === editingId);
            if (!currentBld) return;
            const res = residences.find(r => r.id === currentBld.residenceId);
            updateBuilding({
                ...currentBld,
                name: newName,
                address: res?.address || currentBld.address,
                floors: parseInt(newFloors) || 0,
                totalApartments: parseInt(newAptCount) || 0,
                managerName: newManagerName,
                managerPhone: newManagerPhone,
                image: newImage,
                syndicAmount: parseFloat(syndicAmount) || 0
            });
            showNotification(i18n.t('buildings.buildingUpdated'));
        } else {
            const res = residences.find(r => r.id === targetResId);
            const newBuilding: Building = {
                id: Date.now().toString(),
                residenceId: targetResId,
                residenceName: res?.name,
                name: newName,
                address: res?.address || '',
                floors: parseInt(newFloors) || 0,
                totalApartments: parseInt(newAptCount) || 0,
                managerName: newManagerName,
                managerPhone: newManagerPhone,
                assignedServices: [],
                image: newImage,
                syndicAmount: parseFloat(syndicAmount) || 0
            };
            try {
                await addBuilding(newBuilding);
            } catch (e: any) {
                Alert.alert("Limite", e?.message || "Limite immeubles atteinte");
                return;
            }
            showNotification(i18n.t('residenceDetail.buildingAdded'));
        }

        resetForm();
        setModalVisible(false);
        setIsEditMode(false);
        setEditingId(null);
    };

    const handleEdit = (building: Building) => {
        setIsEditMode(true);
        setEditingId(building.id);
        setNewName(building.name);
        setNewFloors(building.floors.toString());
        setNewAptCount(building.totalApartments.toString());
        setNewManagerName(building.managerName || '');
        setNewManagerPhone(building.managerPhone || '');
        setNewImage(building.image || null);
        setSyndicAmount(building.syndicAmount?.toString() || '');
        setTargetResId(building.residenceId);
        setIsBulkMode(false);
        setModalVisible(true);
    };

    const handleDeleteConfirm = (id: string) => {
        setItemToDelete(id);
        setDeleteDialogVisible(true);
    };

    const handleDeleteFromDialog = async () => {
        if (itemToDelete) {
            try {
                await deleteBuilding(itemToDelete);
                showNotification(i18n.t('buildings.buildingDeleted'));
            } catch (error) {
                console.error('Error deleting building:', error);
                showNotification(i18n.t('errors.generic') || 'Une erreur est survenue', 'error');
            } finally {
                setDeleteDialogVisible(false);
                setItemToDelete(null);
            }
        }
    };

    const toggleSelection = (id: string) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleBulkDelete = () => {
        Alert.alert(
            i18n.t('common.confirm'),
            `${i18n.t('residences.bulkDeleteConfirm')} ${selectedIds.length} ${i18n.t('nav.buildings')}.\n\n${i18n.t('buildings.deleteMessage')}`,
            [
                { text: i18n.t('common.cancel'), style: 'cancel' },
                {
                    text: i18n.t('common.delete'),
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            for (const id of selectedIds) {
                                await deleteBuilding(id);
                            }
                            showNotification(`${selectedIds.length} ${i18n.t('buildings.buildingsDeleted')}`);
                        } catch (error) {
                            console.error('Error bulk deleting buildings:', error);
                            showNotification(i18n.t('errors.generic') || 'Une erreur est survenue', 'error');
                        } finally {
                            setSelectedIds([]);
                            setSelectionMode(false);
                        }
                    }
                }
            ]
        );
    };

    const handleBulkImport = async () => {
        setExcelFeedback(null);
        setExcelBusy(true);
        try {
            const workbook = await pickAndReadWorkbook();
            if (!workbook) return;

            const res = residences.find(r => r.id === targetResId);
            const { items, errors, duplicates } = parseBuildingImport(workbook, {
                residences,
                buildings,
                fallbackResidenceId: targetResId,
                defaultAddress: res?.address,
                defaultSyndicAmount: res?.defaultSyndicAmount,
                existingCount: buildings.filter(b => b.residenceId === targetResId).length,
                capacityLimit: res?.totalBuildings || 0,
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
                setModalVisible(false);
                setIsBulkMode(false);
                setExcelFeedback(null);
                const msg = i18n.t('residences.importSuccess', { count: items.length });
                const detail = duplicates.length > 0 ? ` (${duplicates.length} ${i18n.t('errors.ignoredDuplicates')})` : "";
                showNotification(msg + detail);
            } else if (duplicates.length > 0) {
                const msg = i18n.t('errors.alreadyExists', { name: duplicates.slice(0, 2).join(", ") + (duplicates.length > 2 ? "..." : "") });
                setExcelFeedback({ type: 'error', message: msg });
                showNotification(msg, 'error');
            } else {
                const msg = i18n.t('errors.excelNoValidRows');
                setExcelFeedback({ type: 'error', message: msg });
                showNotification(msg, 'error');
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

    const resetForm = () => {
        setNewName('');
        setNewFloors('');
        setNewAptCount('');
        setNewManagerName('');
        setNewManagerPhone('');
        setNewImage(null);
        setUploadingImage(false);
        setSyndicAmount('');
    };

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const handleDownload = async (format: 'PDF' | 'EXCEL') => {
        setMenuVisible(false);
        const columns = ['name', 'address', 'floors', 'totalApartments', 'managerName', 'managerPhone'];
        const title = residence ? `${residence.name} ${i18n.t('nav.buildings')}` : i18n.t('buildings.reportTitle');
        if (format === 'PDF') {
            await ExportService.exportToPDF(title, filteredBuildings, columns);
        } else {
            await ExportService.exportToCSV('buildings_report', filteredBuildings, columns);
        }
    };

    const renderItem = ({ item }: any) => {
        const isSelected = selectedIds.includes(item.id);
        const hasImage = !!item.image;

        return (

            <View style={[styles.cardWrapper, numColumns > 1 && { flex: 1 / numColumns }]}>
                <Surface style={[styles.modernCard, isSelected && styles.selectedCard]} elevation={2}>
                    {selectionMode && (
                        <View style={styles.checkboxContainer}>
                            <Checkbox
                                status={isSelected ? 'checked' : 'unchecked'}
                                onPress={() => toggleSelection(item.id)}
                                color={Colors.primary}
                            />
                        </View>
                    )}

                    <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => selectionMode ? toggleSelection(item.id) : navigation.navigate('BuildingDetail', { buildingId: item.id })}
                        onLongPress={() => { setSelectionMode(true); toggleSelection(item.id); }}
                    >
                        {hasImage ? (
                            <Image key={item.image} source={{ uri: item.image }} style={styles.cardImage} />
                        ) : (
                            <View style={styles.iconPlaceholder}>
                                <MaterialCommunityIcons name="office-building" size={60} color={Colors.primary} />
                            </View>
                        )}
                    </TouchableOpacity>

                    <View style={[styles.cardContent, { paddingRight: 8 }]}>
                        <TouchableOpacity
                            style={{ flex: 1 }}
                            activeOpacity={0.7}
                            onPress={() => selectionMode ? toggleSelection(item.id) : navigation.navigate('BuildingDetail', { buildingId: item.id })}
                            onLongPress={() => { setSelectionMode(true); toggleSelection(item.id); }}
                        >
                            <View>
                                <Text variant="titleMedium" style={{ fontWeight: 'bold' }}>{item.name}</Text>
                                <Text variant="bodySmall" style={{ color: Colors.textSecondary }}>{item.address}</Text>
                                <View style={styles.minimalStats}>
                                    <Text style={styles.statText}>{item.floors} {i18n.t('buildings.floors')}</Text>
                                    <View style={styles.dot} />
                                    <Text style={styles.statText}>{item.totalApartments} {i18n.t('buildings.units')}</Text>
                                </View>
                            </View>
                        </TouchableOpacity>

                        {!selectionMode && (
                            <View style={styles.actionButtons}>
                                <IconButton
                                    icon="pencil"
                                    size={20}
                                    iconColor={Colors.primary}
                                    onPress={() => handleEdit(item)}
                                />
                                <IconButton
                                    icon="delete"
                                    size={20}
                                    iconColor="#D32F2F"
                                    onPress={() => handleDeleteConfirm(item.id)}
                                />
                            </View>
                        )}
                        {selectionMode && !isSelected && (
                            <MaterialCommunityIcons name="checkbox-blank-circle-outline" size={24} color="#CCC" />
                        )}
                        {selectionMode && isSelected && (
                            <MaterialCommunityIcons name="check-circle" size={24} color={Colors.primary} />
                        )}
                        {!selectionMode && (
                            <View style={{ marginLeft: 4 }} pointerEvents="none">
                                <MaterialCommunityIcons name="chevron-right" size={24} color={Colors.textSecondary} />
                            </View>
                        )}
                    </View>
                </Surface>
            </View>
        );

    };

    return (
        <View style={styles.container}>
            <ScreenHeader
                title={residence ? `${residence.name}` : i18n.t('buildings.allBuildings')}
                subtitle={selectionMode ? `${selectedIds.length} ${i18n.t('residences.selected')}` : i18n.t('nav.buildings')}
                onBack={() => navigation.goBack()}
                right={
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {!isMobile && (
                            <View style={styles.viewToggleContainer}>
                                <IconButton
                                    icon="view-grid"
                                    iconColor={viewMode === 'grid' ? '#fff' : 'rgba(255,255,255,0.65)'}
                                    containerColor={viewMode === 'grid' ? 'rgba(255,255,255,0.22)' : 'transparent'}
                                    onPress={() => setViewMode('grid')}
                                    size={20}
                                />
                                <IconButton
                                    icon="format-list-bulleted"
                                    iconColor={viewMode === 'table' ? '#fff' : 'rgba(255,255,255,0.65)'}
                                    containerColor={viewMode === 'table' ? 'rgba(255,255,255,0.22)' : 'transparent'}
                                    onPress={() => setViewMode('table')}
                                    size={20}
                                />
                            </View>
                        )}
                        {selectionMode ? (
                            <IconButton
                                icon="close"
                                iconColor="#fff"
                                onPress={() => {
                                    setSelectionMode(false);
                                    setSelectedIds([]);
                                }}
                            />
                        ) : (
                            <Menu
                                visible={menuVisible}
                                onDismiss={() => setMenuVisible(false)}
                                anchor={
                                    <IconButton
                                        icon="file-export-outline"
                                        mode="contained"
                                        containerColor="rgba(255,255,255,0.2)"
                                        iconColor="white"
                                        onPress={() => setMenuVisible(true)}
                                    />
                                }
                            >
                                <Menu.Item onPress={() => handleDownload('PDF')} title={i18n.t('residences.exportAsPdf')} leadingIcon="file-pdf-box" />
                                <Menu.Item onPress={() => handleDownload('EXCEL')} title={i18n.t('residences.exportAsExcel')} leadingIcon="file-excel" />
                            </Menu>
                        )}
                    </View>
                }
            />
            <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
                <View style={styles.searchContainer}>
                    <Searchbar
                        placeholder={i18n.t('buildings.searchPlaceholder')}
                        onChangeText={setSearchQuery}
                        value={searchQuery}
                        style={styles.searchBar}
                        inputStyle={{ fontSize: 14 }}
                        iconColor={Colors.primary}
                        elevation={0}
                    />
                </View>

                {viewMode === 'grid' || isMobile ? (
                    <FlatList
                        key={`bld-list-${numColumns}`}
                        data={filteredBuildings}
                        renderItem={renderItem}
                        numColumns={numColumns}
                        keyExtractor={item => item.id}
                        contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
                        columnWrapperStyle={numColumns > 1 ? { gap: 15 } : null}
                        showsVerticalScrollIndicator={false}
                    />
                ) : (
                    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
                        <Surface style={styles.tableCard} elevation={2}>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.tableHeaderText, { flex: 1.5 }]}>{i18n.t('buildings.buildingNameLabel')}</Text>
                                <Text style={[styles.tableHeaderText, { flex: 0.8 }]}>{i18n.t('buildings.floors')}</Text>
                                <Text style={[styles.tableHeaderText, { flex: 1 }]}>{i18n.t('buildings.units')}</Text>
                                <Text style={[styles.tableHeaderText, { flex: 2 }]}>{i18n.t('buildings.managerName')}</Text>
                                <Text style={[styles.tableHeaderText, { flex: 1, textAlign: 'right' }]}>{i18n.t('common.actions')}</Text>
                            </View>
                            {filteredBuildings.map((item) => (
                                <TouchableOpacity
                                    key={item.id}
                                    style={styles.tableRow}
                                    onPress={() => selectionMode ? toggleSelection(item.id) : navigation.navigate('BuildingDetail', { buildingId: item.id })}
                                    activeOpacity={0.7}
                                >
                                    <View style={{ flex: 1.5, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                        <Surface style={styles.tableBldBadge} elevation={1}>
                                            <MaterialCommunityIcons name="office-building" size={20} color={Colors.primary} />
                                        </Surface>
                                        <View>
                                            <Text style={{ fontWeight: 'bold' }}>{item.name}</Text>
                                            <Text variant="bodySmall" style={{ color: '#666' }} numberOfLines={1}>{item.address}</Text>
                                        </View>
                                    </View>
                                    <Text style={[styles.tableCell, { flex: 0.8 }]}>{item.floors}</Text>
                                    <Text style={[styles.tableCell, { flex: 1 }]}>{item.totalApartments}</Text>
                                    <Text style={[styles.tableCell, { flex: 2 }]}>{item.managerName || '-'}</Text>
                                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end' }}>
                                        <IconButton icon="pencil" size={18} iconColor={Colors.primary} onPress={() => handleEdit(item)} />
                                        <IconButton icon="delete" size={18} iconColor="#D32F2F" onPress={() => handleDeleteConfirm(item.id)} />
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </Surface>
                    </ScrollView>
                )}

                <Portal>
                    <Modal visible={isModalVisible} onDismiss={() => {
                        setModalVisible(false);
                        setIsEditMode(false);
                        setEditingId(null);
                        resetForm();
                    }} contentContainerStyle={styles.modal}>
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            style={{ maxHeight: formScrollMaxH }}
                            contentContainerStyle={{ paddingBottom: 8 }}
                            keyboardShouldPersistTaps="handled"
                        >
                        <View style={styles.modalTabs}>
                            <TouchableOpacity onPress={() => setIsBulkMode(false)} style={[styles.modalTab, !isBulkMode && styles.activeTab]}>
                                <Text style={[styles.tabText, !isBulkMode && styles.activeTabText]}>{isEditMode ? i18n.t('common.edit') : i18n.t('residences.singleAdd')}</Text>
                            </TouchableOpacity>
                            {!isEditMode && (
                                <TouchableOpacity onPress={() => setIsBulkMode(true)} style={[styles.modalTab, isBulkMode && styles.activeTab]}>
                                    <Text style={[styles.tabText, isBulkMode && styles.activeTabText]}>{i18n.t('residences.bulkImport')}</Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        <Text variant="titleLarge" style={styles.modalMainTitle}>
                            {isEditMode ? i18n.t('buildings.editBuilding') : (isBulkMode ? i18n.t('residences.importExcelFile') : i18n.t('buildings.addBuildingTitle'))}
                        </Text>

                        {!residenceId && !isEditMode && (
                            <View style={{ marginBottom: 15, alignSelf: 'flex-start' }}>
                                <Text variant="labelMedium" style={{ marginBottom: 5, color: Colors.textSecondary }}>Sélectionner une résidence :</Text>
                                <Menu
                                    visible={targetResMenuVisible}
                                    onDismiss={() => setTargetResMenuVisible(false)}
                                    anchor={<Button mode="outlined" onPress={() => setTargetResMenuVisible(true)} icon="home-city">{residences.find(r => r.id === targetResId)?.name || "Sélectionner"}</Button>}
                                >
                                    {residences.map(r => (
                                        <Menu.Item key={r.id} onPress={() => { setTargetResId(r.id); setTargetResMenuVisible(false); }} title={r.name} />
                                    ))}
                                </Menu>
                            </View>
                        )}

                        {!isBulkMode ? (
                            <View>
                                {newImage ? (
                                    <TouchableOpacity onPress={pickImage} disabled={uploadingImage} style={{ marginBottom: 15, alignItems: 'center' }}>
                                        <View style={{ width: '100%', height: 150, borderRadius: 12, overflow: 'hidden' }}>
                                            <Image source={{ uri: newImage }} style={{ width: '100%', height: 150, borderRadius: 12 }} />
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
                                <TextInput label={i18n.t('buildings.buildingNameLabel')} value={newName} onChangeText={setNewName} style={styles.input} mode="outlined" />
                                <View style={{ flexDirection: 'row', gap: 10 }}>
                                    <TextInput label={i18n.t('buildings.floors')} value={newFloors} onChangeText={setNewFloors} style={[styles.input, { flex: 1 }]} mode="outlined" keyboardType="numeric" />
                                    <TextInput label={i18n.t('buildings.totalApartments')} value={newAptCount} onChangeText={setNewAptCount} style={[styles.input, { flex: 1 }]} mode="outlined" keyboardType="numeric" />
                                </View>
                                <TextInput label={i18n.t('buildings.managerName')} value={newManagerName} onChangeText={setNewManagerName} style={styles.input} mode="outlined" />
                                <TextInput label={i18n.t('buildings.managerPhone')} value={newManagerPhone} onChangeText={setNewManagerPhone} style={styles.input} mode="outlined" keyboardType="phone-pad" />

                                <TextInput
                                    label={i18n.t('buildings.syndicAmount')}
                                    value={syndicAmount}
                                    onChangeText={setSyndicAmount}
                                    style={styles.input}
                                    mode="outlined"
                                    keyboardType="numeric"
                                />

                                <View style={styles.modalActions}>
                                    <Button
                                        mode="contained"
                                        onPress={handleAdd}
                                        style={styles.flexBtn}
                                        disabled={profileLoading || uploadingImage}
                                        loading={profileLoading || uploadingImage}
                                    >
                                        {profileLoading
                                            ? "Chargement profil…"
                                            : (isEditMode ? i18n.t('common.update') : i18n.t('common.add'))}
                                    </Button>
                                    <Button onPress={() => {
                                        setModalVisible(false);
                                        setIsEditMode(false);
                                        setEditingId(null);
                                        resetForm();
                                    }} textColor="#666" style={styles.flexBtn}>{i18n.t('common.cancel')}</Button>
                                </View>
                            </View>
                        ) : (
                            <View style={{ alignItems: 'center', paddingVertical: 10 }}>
                                <MaterialCommunityIcons name="file-excel" size={60} color={Colors.success} style={{ marginBottom: 12 }} />
                                <Text style={{ textAlign: 'center', color: '#1A1A1A', fontWeight: 'bold', fontSize: 16, marginBottom: 5 }}>
                                    Importer des Immeubles via Excel
                                </Text>
                                <Text style={{ textAlign: 'center', color: '#666', fontSize: 13, marginBottom: 15 }}>
                                    Téléchargez le modèle, remplissez-le et importez-le. Pas besoin d'ID.
                                </Text>
                                <Button
                                    mode="outlined"
                                    icon="download"
                                    onPress={() => downloadTemplate('buildings')}
                                    style={{ width: '100%', marginBottom: 10, borderColor: Colors.success }}
                                    textColor={Colors.success}
                                >
                                    Télécharger le modèle
                                </Button>
                                <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginBottom: 15, alignSelf: 'flex-start' }}>
                                    Colonnes : Nom, Adresse, Etages, Appartements, Gestionnaire, Contact, Syndic
                                </Text>
                                <ExcelImportBanner message={excelFeedback?.message} type={excelFeedback?.type} />
                                <Button
                                    mode="contained"
                                    icon="upload"
                                    onPress={handleBulkImport}
                                    style={[styles.modalBtn, { width: '100%' }]}
                                    disabled={profileLoading || excelBusy}
                                    loading={excelBusy}
                                >
                                    {profileLoading ? "Chargement profil…" : i18n.t('residences.pickExcelFile')}
                                </Button>
                                <Button onPress={() => { setIsBulkMode(false); }} textColor="#666" style={{ marginTop: 8 }}>
                                    {i18n.t('common.cancel')}
                                </Button>
                            </View>
                        )}
                        </ScrollView>
                    </Modal>
                </Portal>

                {
                    selectionMode && selectedIds.length > 0 ? (
                        <FAB
                            icon="delete"
                            style={[styles.fab, { backgroundColor: '#D32F2F' }]}
                            onPress={handleBulkDelete}
                            color="white"
                            label={`${i18n.t('common.delete')} (${selectedIds.length})`}
                        />
                    ) : (
                        <FAB
                            icon={profileLoading ? "account-clock-outline" : "plus"}
                            style={styles.fab}
                            disabled={profileLoading}
                            onPress={() => {
                                if (profileLoading) {
                                    setNotification({ visible: true, message: "Chargement profil…", type: 'error' });
                                    return;
                                }
                                if (residences.length === 0) {
                                    setNotification({ visible: true, message: "Vous devez d'abord créer une résidence.", type: 'error' });
                                    return;
                                }
                                setIsEditMode(false);
                                setEditingId(null);
                                resetForm();
                                setTargetResId(residenceId || residences[0]?.id);
                                const res = residences.find(r => r.id === (residenceId || residences[0]?.id));
                                if (res?.defaultSyndicAmount) {
                                    setSyndicAmount(res.defaultSyndicAmount.toString());
                                }
                                setModalVisible(true);
                            }}
                            color="white"
                            label={profileLoading ? "Chargement profil…" : i18n.t('residenceDetail.addBuilding')}
                        />
                    )
                }
                <DeleteConfirmationDialog
                    visible={deleteDialogVisible}
                    onDismiss={() => setDeleteDialogVisible(false)}
                    onConfirm={handleDeleteFromDialog}
                    title={i18n.t('buildings.deleteBuilding')}
                    message={i18n.t('buildings.deleteMessage')}
                />
                <CenteredNotification
                    visible={notification.visible}
                    message={notification.message}
                    type={notification.type}
                    onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
                />
            </SafeAreaView >
        </View >
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    searchContainer: { paddingHorizontal: 16, paddingTop: 12 },
    searchBar: { backgroundColor: 'white', borderRadius: 12, borderWidth: 1, borderColor: '#F0F0F0' },
    cardWrapper: { marginBottom: 16 },
    modernCard: { backgroundColor: 'white', borderRadius: 20, overflow: 'hidden' },
    selectedCard: { borderWidth: 2, borderColor: Colors.primary },
    checkboxContainer: { position: 'absolute', top: 10, right: 10, zIndex: 10, backgroundColor: 'white', borderRadius: 20 },
    cardImage: { height: 180, width: '100%', resizeMode: 'cover' },
    iconPlaceholder: { 
        height: 180, 
        backgroundColor: Colors.primary + '08', 
        justifyContent: 'center', 
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0'
    },
    cardContent: { flexDirection: 'row', alignItems: 'center', padding: 16 },
    minimalStats: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    statText: { fontSize: 13, color: '#666' },
    dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#DDD', marginHorizontal: 8 },
    actionButtons: { flexDirection: 'row', marginLeft: 8 },
    fab: { position: 'absolute', margin: 16, right: 0, bottom: 80, backgroundColor: Colors.primary, borderRadius: 24, elevation: 4 },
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
    modalTabs: { flexDirection: 'row', backgroundColor: '#F5F5F5', borderRadius: 12, padding: 4, marginBottom: 20 },
    modalTab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
    activeTab: { backgroundColor: 'white', elevation: 2 },
    tabText: { color: '#666', fontWeight: 'bold' },
    activeTabText: { color: Colors.primary },
    viewToggleContainer: {
        flexDirection: 'row',
        backgroundColor: 'rgba(255,255,255,0.12)',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
        padding: 2,
        marginRight: 6,
    },
    tableCard: {
        backgroundColor: 'white',
        borderRadius: 20,
        overflow: 'hidden',
    },
    tableHeader: {
        flexDirection: 'row',
        backgroundColor: '#F8F9FA',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#EEE',
    },
    tableHeaderText: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#666',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
    },
    tableCell: {
        fontSize: 14,
        color: '#333',
    },
    tableBldBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: Colors.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalMainTitle: { fontWeight: 'bold', marginBottom: 20, color: '#1A1A1A' },
    input: { marginBottom: 12, backgroundColor: 'white' },
    modalBtn: { borderRadius: 12, paddingVertical: 6, marginTop: 10 },
    modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 20 },
    flexBtn: { flex: 1, borderRadius: 12 },
});
