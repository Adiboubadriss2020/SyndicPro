import React, { useState } from 'react';
import { View, FlatList, StyleSheet, Image, TouchableOpacity, Alert, Platform, ScrollView } from 'react-native';
import { Text, Searchbar, FAB, Portal, Modal, TextInput, Button, IconButton, Surface, Menu, Checkbox, Dialog, Avatar, Divider } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { Residence } from '../../types';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ExportService } from '../../services/ExportService';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as XLSX from 'xlsx';
import i18n from '../../i18n';
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { DeleteConfirmationDialog } from '../../components/DeleteConfirmationDialog';
import { CenteredNotification } from '../../components/CenteredNotification';
import { useGuide } from '../../context/GuideContext';
import { useAuth } from '../../context/AuthContext';
import { getRowValue, downloadTemplate } from '../../utils/excelHelper';

export const ResidenceListScreen = ({ navigation }: any) => {
    const { residences, addResidence, bulkAddResidences, updateResidence, deleteResidence, addBuilding, bulkAddBuildings, deleteBuilding } = useData();
    const { showGuide } = useGuide();
    const { user, logout } = useAuth();
    const [showAdminBox, setShowAdminBox] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalVisible, setModalVisible] = useState(false);
    const [isBulkMode, setIsBulkMode] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });

    const { isMobile, getColumns } = useResponsive();
    const numColumns = getColumns(1, 2, 3, 3);

    // Selection mode state
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // Edit mode state
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Delete confirmation
    const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<string | null>(null);

    // Form state
    const [newName, setNewName] = useState('');
    const [newAddress, setNewAddress] = useState('');
    const [newBuildingCount, setNewBuildingCount] = useState('');
    const [newDescription, setNewDescription] = useState('');
    const [newImage, setNewImage] = useState<string | null>(null);
    const [newDefaultSyndicAmount, setNewDefaultSyndicAmount] = useState('');

    // Streamlined creation state
    const [currentStep, setCurrentStep] = useState<1 | 2>(1);
    const [targetResId, setTargetResId] = useState<string | null>(null);
    const [pendingBuildings, setPendingBuildings] = useState<Array<{ id: string; name: string; floors: number; units: number }>>([]);
    const [pendingBulkData, setPendingBulkData] = useState<any[] | null>(null);
    const [quickBldName, setQuickBldName] = useState('');
    const [quickBldFloors, setQuickBldFloors] = useState('');
    const [quickBldUnits, setQuickBldUnits] = useState('');
    const [quickBldSyndicAmount, setQuickBldSyndicAmount] = useState('');
    const [isQuickAddExpanded, setIsQuickAddExpanded] = useState(false);

    const filteredResidences = residences.filter(res =>
        res.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleAdd = async () => {
        if (!newName.trim()) {
            showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('residences.residenceName') }));
            return;
        }
        if (!newAddress.trim()) {
            showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('residences.address') }));
            return;
        }
        const bldCount = parseInt(newBuildingCount);
        if (isNaN(bldCount) || bldCount <= 0) {
            showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('residences.numberOfBuildings') }));
            return;
        }

        // Check for duplicates
        const isDuplicate = residences.some(r =>
            r.name.toLowerCase() === newName.trim().toLowerCase() &&
            r.id !== editingId
        );

        if (isDuplicate) {
            setNotification({ visible: true, message: i18n.t('errors.alreadyExists', { name: newName.trim() }), type: 'error' });
            return;
        }

        if (isEditMode && editingId) {
            const updatedRes: Residence = {
                ...residences.find(r => r.id === editingId)!,
                id: editingId,
                name: newName,
                address: newAddress,
                totalBuildings: parseInt(newBuildingCount) || 0,
                description: newDescription,
                image: newImage,
                defaultSyndicAmount: parseFloat(newDefaultSyndicAmount) || 0
            };
            updateResidence(updatedRes);
            showSnackbar(i18n.t('residences.residenceUpdated'));
            setModalVisible(false);
            setIsEditMode(false);
            setEditingId(null);
        } else {
            const resId = `res-${Date.now()}`;
            const newRes: Residence = {
                id: resId,
                name: newName,
                address: newAddress,
                totalBuildings: parseInt(newBuildingCount) || 0,
                totalApartments: 0,
                actualBuildingsCount: 0,
                actualApartmentsCount: 0,
                occupancyRate: 0,
                description: newDescription,
                image: newImage,
                defaultSyndicAmount: parseFloat(newDefaultSyndicAmount) || 0
            };
            addResidence(newRes);
            setTargetResId(resId);
            setQuickBldSyndicAmount(newDefaultSyndicAmount);
            setCurrentStep(2);
            setIsQuickAddExpanded(true);
            showSnackbar(i18n.t('residences.residenceAdded'));
        }
    };

    const handleFinish = () => {
        resetForm();
        setModalVisible(false);
    };

    const resetForm = () => {
        setNewName('');
        setNewAddress('');
        setNewBuildingCount('');
        setNewDescription('');
        setNewImage(null);
        setPendingBuildings([]);
        setPendingBulkData(null);
        setQuickBldName('');
        setQuickBldFloors('');
        setQuickBldUnits('');
        setQuickBldSyndicAmount('');
        setNewDefaultSyndicAmount('');
        setIsQuickAddExpanded(false);
        setCurrentStep(1);
        setTargetResId(null);
    };

    const handleQuickAddBuilding = () => {
        if (!quickBldName.trim() || !targetResId) return;

        const limit = parseInt(newBuildingCount) || 0;
        const currentCount = pendingBuildings.length;

        if (limit > 0 && currentCount >= limit) {
            showSnackbar("Capacité maximale atteinte pour cette résidence", "error");
            return;
        }

        const bldData = {
            id: `bld-quick-${targetResId}-${Date.now()}`,
            residenceId: targetResId,
            name: quickBldName.trim(),
            address: newAddress,
            floors: parseInt(quickBldFloors) || 5,
            totalApartments: parseInt(quickBldUnits) || 0,
            assignedServices: [],
            syndicAmount: parseFloat(quickBldSyndicAmount) || parseFloat(newDefaultSyndicAmount) || 0
        };

        addBuilding(bldData);
        setPendingBuildings([...pendingBuildings, {
            id: bldData.id,
            name: quickBldName.trim(),
            floors: parseInt(quickBldFloors) || 5,
            units: parseInt(quickBldUnits) || 0
        }]);

        setQuickBldName('');
        setQuickBldFloors('');
        setQuickBldUnits('');
        setQuickBldSyndicAmount(newDefaultSyndicAmount);
    };

    const removePendingBuilding = (id: string) => {
        deleteBuilding(id);
        setPendingBuildings(prev => prev.filter(b => b.id !== id));
    };

    const handlePickBulkFile = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'],
                copyToCacheDirectory: true
            });

            if (result.canceled) return;

            const uri = result.assets[0].uri;
            let workbook;

            if (Platform.OS === 'web') {
                const response = await fetch(uri);
                const arrayBuffer = await response.arrayBuffer();
                workbook = XLSX.read(arrayBuffer, { type: 'array' });
            } else {
                const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
                workbook = XLSX.read(b64, { type: 'base64' });
            }

            const sheetName = workbook.SheetNames[0];
            const sheet = workbook.Sheets[sheetName];
            const data: any[] = XLSX.utils.sheet_to_json(sheet);

            if (data.length === 0) {
                showSnackbar(i18n.t('errors.fileEmpty'), 'error');
                return;
            }

            const limit = parseInt(newBuildingCount) || 0;
            const currentCount = pendingBuildings.length;
            const remaining = limit > 0 ? limit - currentCount : data.length;

            if (limit > 0 && remaining <= 0) {
                showSnackbar("Capacité maximale déjà atteinte", "error");
                return;
            }

            const dataToProcess = limit > 0 ? data.slice(0, remaining) : data;

            const buildingsToImport = dataToProcess.map((row, index) => {
                const bldName = getRowValue(row, ['nom', 'name', 'building', 'immeuble', 'nom_immeuble', 'nomimmeuble']).trim() || `Immeuble ${index + 1}`;
                const floorsVal = parseInt(getRowValue(row, ['etages', 'floors', 'etage', 'floor', 'nb_etages'])) || 5;
                const unitsVal = parseInt(getRowValue(row, ['appartements', 'apartments', 'units', 'nb_appartements', 'nombre_appartements'])) || 0;
                const syndicVal = parseFloat(getRowValue(row, ['syndic_fees', 'syndicfees', 'syndic_amount', 'syndicamount', 'frais_syndic', 'fraissyndic', 'frais'])) || parseFloat(newDefaultSyndicAmount) || 0;

                return {
                    id: `bld-bulk-${targetResId}-${Date.now()}-${index}`,
                    residenceId: targetResId!,
                    name: bldName,
                    address: newAddress,
                    floors: floorsVal,
                    totalApartments: unitsVal,
                    assignedServices: [],
                    syndicAmount: syndicVal
                };
            });

            if (buildingsToImport.length > 0) {
                bulkAddBuildings(buildingsToImport);
                setPendingBuildings([...pendingBuildings, ...buildingsToImport.map(b => ({
                    id: b.id,
                    name: b.name,
                    floors: b.floors,
                    units: b.totalApartments
                }))]);
                showSnackbar(i18n.t('residences.importSuccess', { count: buildingsToImport.length }));
            }

            if (limit > 0 && data.length > remaining) {
                showSnackbar(`Note: ${data.length - remaining} immeubles ignorés (limite atteinte)`, "error");
            }
        } catch (e: any) {
            console.error(e);
            showSnackbar(i18n.t('errors.importError'), 'error');
        }
    };

    const handleEdit = (residence: any) => {
        setIsEditMode(true);
        setEditingId(residence.id);
        setNewName(residence.name);
        setNewAddress(residence.address);
        setNewBuildingCount(residence.totalBuildings.toString());
        setNewDescription(residence.description || '');
        setNewImage(residence.image || null);
        setIsBulkMode(false);
        setModalVisible(true);
    };

    const handleDeleteConfirm = (id: string) => {
        setItemToDelete(id);
        setDeleteDialogVisible(true);
    };

    const handleDelete = async () => {
        if (itemToDelete) {
            try {
                await deleteResidence(itemToDelete);
                showSnackbar(i18n.t('residences.residenceDeleted'));
            } catch (error) {
                console.error('Error deleting residence:', error);
                showSnackbar(i18n.t('errors.generic') || 'Une erreur est survenue', 'error');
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
            `${i18n.t('residences.bulkDeleteConfirm')} ${selectedIds.length} ${i18n.t('residences.bulkDeleteConfirmSuffix')}\n\n${i18n.t('residences.deleteMessage')}`,
            [
                { text: i18n.t('common.cancel'), style: "cancel" },
                {
                    text: i18n.t('common.delete'),
                    style: "destructive",
                    onPress: async () => {
                        try {
                            for (const id of selectedIds) {
                                await deleteResidence(id);
                            }
                            showSnackbar(`${selectedIds.length} ${i18n.t('residences.residencesDeleted')}`);
                        } catch (error) {
                            console.error('Error bulk deleting residences:', error);
                            showSnackbar(i18n.t('errors.generic') || 'Une erreur est survenue', 'error');
                        } finally {
                            setSelectedIds([]);
                            setSelectionMode(false);
                        }
                    }
                }
            ]
        );
    };

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [4, 3],
            quality: 1,
        });

        if (!result.canceled) {
            setNewImage(result.assets[0].uri);
        }
    };

    const handleBulkImport = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'],
                copyToCacheDirectory: true
            });

            if (result.canceled) return;

            const uri = result.assets[0].uri;
            let workbook;

            try {
                if (Platform.OS === 'web') {
                    const response = await fetch(uri);
                    const arrayBuffer = await response.arrayBuffer();
                    workbook = XLSX.read(arrayBuffer, { type: 'array' });
                } else {
                    const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
                    workbook = XLSX.read(b64, { type: 'base64' });
                }
            } catch (readError) {
                console.error("File Read Error:", readError);
                setNotification({ visible: true, message: i18n.t('errors.readFailedMsg'), type: 'error' });
                return;
            }

            const sheetName = workbook.SheetNames[0];
            const sheet = workbook.Sheets[sheetName];
            const rawData: any[] = XLSX.utils.sheet_to_json(sheet);

            // Filter out completely empty or blank rows to prevent crashes
            const data = rawData.filter(row => {
                return Object.values(row).some(val => val !== null && val !== undefined && val.toString().trim() !== "");
            });

            if (data.length === 0) {
                Alert.alert(i18n.t('errors.importError'), i18n.t('errors.fileEmpty'));
                return;
            }

            const existingNames = new Set(residences.map(r => r.name.toLowerCase()));
            const newResToImport: Residence[] = [];
            const duplicates: string[] = [];

            data.forEach((row: any, index: number) => {
                const resName = getRowValue(row, ['nom', 'name', 'residence', 'nomresidence', 'nom_residence']).toString().trim();
                const cleanName = resName || `${i18n.t('errors.residencePrefix')} ${index + 1}`;
                
                const addressVal = getRowValue(row, ['adresse', 'address', 'localisation', 'localite', 'lieu'], i18n.t('errors.unknownAddress')).toString().trim();
                
                const bldCountRaw = getRowValue(row, ['immeubles', 'buildings', 'totalbuildings', 'total_immeubles', 'nb_immeubles', 'nombre_immeubles', 'etages', 'totalBuildings'], '0');
                const bldCount = parseInt(bldCountRaw);
                if (isNaN(bldCount) || bldCount < 0) {
                    throw new Error(`Le nombre d'immeubles "${bldCountRaw}" de la résidence "${cleanName}" est invalide (Rangée ${index + 1}).`);
                }

                if (existingNames.has(cleanName.toLowerCase())) {
                    duplicates.push(cleanName);
                    return;
                }
                existingNames.add(cleanName.toLowerCase());

                newResToImport.push({
                    id: `res-bulk-${Date.now()}-${index}`,
                    name: cleanName,
                    address: addressVal,
                    totalBuildings: bldCount,
                    totalApartments: 0,
                    occupancyRate: 0,
                    actualBuildingsCount: 0,
                    actualApartmentsCount: 0,
                    description: getRowValue(row, ['description', 'desc', 'details', 'commentaire']).toString().trim()
                });
            });

            if (newResToImport.length > 0) {
                bulkAddResidences(newResToImport);
                setModalVisible(false);
                setIsBulkMode(false);
                const msg = i18n.t('residences.importSuccess', { count: newResToImport.length });
                const detail = duplicates.length > 0 ? ` (${duplicates.length} ${i18n.t('errors.ignoredDuplicates')})` : "";
                setNotification({ visible: true, message: msg + detail, type: 'success' });
            } else if (duplicates.length > 0) {
                setNotification({
                    visible: true,
                    message: i18n.t('errors.allDuplicates', { count: duplicates.length }),
                    type: 'error'
                });
            }

        } catch (e: any) {
            console.error("Bulk Import Error:", e);
            setNotification({ visible: true, message: `${i18n.t('errors.importError')}: ${e.message}`, type: 'error' });
        }
    };


    const showSnackbar = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const handleDownload = async (format: 'PDF' | 'EXCEL') => {
        setMenuVisible(false);
        const columns = ['name', 'address', 'description', 'totalBuildings'];
        if (format === 'PDF') {
            await ExportService.exportToPDF('Residences List', residences, columns);
        } else {
            await ExportService.exportToExcel('residences_list', residences, columns);
        }
    };

    const renderItem = ({ item }: any) => {
        const hasImage = !!item.image;
        let imageSource = item.image ? { uri: item.image } : undefined;

        const isSelected = selectedIds.includes(item.id);

        return (
            <TouchableOpacity
                activeOpacity={0.97}
                onPress={() => selectionMode ? toggleSelection(item.id) : navigation.navigate('ResidenceDetail', { residenceId: item.id })}
                onLongPress={() => {
                    setSelectionMode(true);
                    toggleSelection(item.id);
                }}
                style={[styles.cardWrapper, numColumns > 1 && { flex: 1 / numColumns }]}
            >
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
                    {hasImage ? (
                        <Image source={imageSource} style={styles.cardImage} />
                    ) : (
                        <View style={styles.iconPlaceholder}>
                            <MaterialCommunityIcons name="home-city" size={60} color={Colors.primary} />
                        </View>
                    )}
                    <View style={styles.cardInfo}>
                        <View style={{ flex: 1 }}>
                            <Text variant="titleMedium" style={styles.resName}>{item.name}</Text>
                            <Text variant="bodySmall" style={{ color: '#666', marginBottom: 5 }}>{item.address}</Text>
                            <View style={styles.minimalStats}>
                                <Text style={styles.statText}>{item.actualBuildingsCount || 0} / {item.totalBuildings} {i18n.t('residences.buildings')}</Text>
                                <View style={styles.dot} />
                                <Text style={styles.statText}>{item.actualApartmentsCount || 0} {i18n.t('residences.units')}</Text>
                            </View>
                        </View>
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
                    </View>
                    {!selectionMode && (
                        <>
                            <Divider style={{ marginHorizontal: 16 }} />
                            <View style={styles.cardActionsRow}>
                                <TouchableOpacity
                                    style={styles.cardActionBtn}
                                    onPress={() => navigation.navigate('ResidenceDetail', { residenceId: item.id })}
                                >
                                    <View style={styles.iconCircle}>
                                        <MaterialCommunityIcons name="information-variant" size={16} color={Colors.primary} />
                                    </View>
                                    <Text style={styles.cardActionLabel}>{i18n.t('common.details')}</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.cardActionBtn}
                                    onPress={() => navigation.navigate('Buildings', { residenceId: item.id })}
                                >
                                    <View style={styles.iconCircle}>
                                        <MaterialCommunityIcons name="office-building" size={16} color={Colors.primary} />
                                    </View>
                                    <Text style={styles.cardActionLabel}>{i18n.t('residences.buildings')}</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.cardActionBtn}
                                    onPress={() => navigation.navigate('Apartments', { residenceId: item.id })}
                                >
                                    <View style={styles.iconCircle}>
                                        <MaterialCommunityIcons name="home-city-outline" size={16} color={Colors.primary} />
                                    </View>
                                    <Text style={styles.cardActionLabel}>{i18n.t('residences.units')}</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </Surface>
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={[Colors.primary, Colors.primary + "dd", Colors.primary + "99"]}
                style={styles.headerPadding}
                locations={[0, 0.6, 1]}
            />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={[styles.header, { borderBottomWidth: 0 }]}>
                    <View>
                        <Text variant="headlineMedium" style={{ color: 'white', fontWeight: 'bold' }}>{i18n.t('residences.title')}</Text>
                        <Text variant="bodySmall" style={{ color: 'rgba(255,255,255,0.8)' }}>
                            {selectionMode ? `${selectedIds.length} ${i18n.t('residences.selected')}` : i18n.t('residences.subtitle')}
                        </Text>
                    </View>
                    {selectionMode ? (
                        <View style={{ flexDirection: 'row' }}>
                            <IconButton
                                icon="help-circle-outline"
                                iconColor="white"
                                onPress={showGuide}
                            />
                            <IconButton
                                icon="close"
                                iconColor="white"
                                onPress={() => {
                                    setSelectionMode(false);
                                    setSelectedIds([]);
                                }}
                            />
                        </View>
                    ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <IconButton
                                icon="help-circle-outline"
                                iconColor="white"
                                onPress={showGuide}
                            />

                            <View style={{ position: 'relative', zIndex: 10001 }}>
                                <TouchableOpacity onPress={() => setShowAdminBox(!showAdminBox)}>
                                    <Avatar.Icon
                                        size={40}
                                        icon="account"
                                    />
                                </TouchableOpacity>
                                {showAdminBox && (
                                    <Portal>
                                        <Surface style={[styles.popoverBox, { position: 'absolute', top: 70, right: isMobile ? 20 : 40, width: 220 }]} elevation={5}>
                                            <View style={styles.popoverHeader}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                    <Avatar.Icon size={30} icon="account" />
                                                    <Text variant="bodyMedium" style={{ fontWeight: 'bold' }}>Admin</Text>
                                                </View>
                                                <IconButton icon="close" size={18} onPress={() => setShowAdminBox(false)} />
                                            </View>
                                            <Divider />
                                            <View style={{ padding: 5 }}>
                                                <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); navigation.navigate('Profile'); }}>
                                                    <MaterialCommunityIcons name="account-outline" size={20} color={Colors.textPrimary} />
                                                    <Text style={styles.popoverLinkText}>Mon Profil</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); navigation.navigate('Settings'); }}>
                                                    <MaterialCommunityIcons name="cog-outline" size={20} color={Colors.textPrimary} />
                                                    <Text style={styles.popoverLinkText}>Paramètres</Text>
                                                </TouchableOpacity>
                                                <Divider style={{ marginVertical: 5 }} />
                                                <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); logout(); }}>
                                                    <MaterialCommunityIcons name="logout" size={20} color={Colors.error} />
                                                    <Text style={[styles.popoverLinkText, { color: Colors.error }]}>Se déconnecter</Text>
                                                </TouchableOpacity>
                                            </View>
                                        </Surface>
                                    </Portal>
                                )}
                            </View>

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
                        </View>
                    )}
                </View>

                <View style={styles.searchContainer}>
                    <Searchbar
                        placeholder={i18n.t('residences.searchPlaceholder')}
                        onChangeText={setSearchQuery}
                        value={searchQuery}
                        style={styles.searchBar}
                        inputStyle={{ fontSize: 14 }}
                        iconColor={Colors.primary}
                        elevation={0}
                    />
                </View>

                <FlatList
                    key={`res-list-${numColumns}`}
                    data={filteredResidences}
                    renderItem={renderItem}
                    numColumns={numColumns}
                    keyExtractor={item => item.id}
                    contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
                    columnWrapperStyle={numColumns > 1 ? { gap: 15 } : null}
                    showsVerticalScrollIndicator={false}
                />

                <Portal>
                    <Modal visible={isModalVisible} onDismiss={() => {
                        setModalVisible(false);
                        setIsEditMode(false);
                        setEditingId(null);
                        resetForm();
                    }} contentContainerStyle={styles.modal}>
                        {!isEditMode && currentStep === 1 && (
                            <View style={styles.modalTabs}>
                                <TouchableOpacity onPress={() => setIsBulkMode(false)} style={[styles.modalTab, !isBulkMode && styles.activeTab]}>
                                    <Text style={[styles.tabText, !isBulkMode && styles.activeTabText]}>{i18n.t('residences.singleAdd')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => setIsBulkMode(true)} style={[styles.modalTab, isBulkMode && styles.activeTab]}>
                                    <Text style={[styles.tabText, isBulkMode && styles.activeTabText]}>{i18n.t('residences.bulkImport')}</Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {!isEditMode && !isBulkMode && (
                            <View style={styles.stepIndicatorContainer}>
                                <View style={styles.stepItem}>
                                    <View style={[styles.stepCircle, currentStep >= 1 && styles.activeStepCircle]}>
                                        <Text style={[styles.stepNumber, currentStep >= 1 && styles.activeStepNumber]}>1</Text>
                                    </View>
                                    <Text style={[styles.stepLabel, currentStep >= 1 && styles.activeStepLabel]}>{i18n.t('residences.detailsStep')}</Text>
                                </View>
                                <View style={[styles.stepLine, currentStep >= 2 && styles.activeStepLine]} />
                                <View style={styles.stepItem}>
                                    <View style={[styles.stepCircle, currentStep >= 2 && styles.activeStepCircle]}>
                                        <Text style={[styles.stepNumber, currentStep >= 2 && styles.activeStepNumber]}>2</Text>
                                    </View>
                                    <Text style={[styles.stepLabel, currentStep >= 2 && styles.activeStepLabel]}>{i18n.t('residences.buildingsStep')}</Text>
                                </View>
                            </View>
                        )}

                        <Text variant="titleLarge" style={styles.modalMainTitle}>
                            {currentStep === 1
                                ? (isEditMode ? i18n.t('residences.editResidence') : (isBulkMode ? i18n.t('residences.importExcelFile') : i18n.t('residences.newResidence')))
                                : i18n.t('residences.buildingConfig')
                            }
                        </Text>

                        {currentStep === 1 ? (
                            <>
                                {!isBulkMode ? (
                                    <>
                                        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                                            {newImage ? (
                                                <TouchableOpacity onPress={pickImage} style={{ marginBottom: 15, alignItems: 'center' }}>
                                                    <Image source={{ uri: newImage }} style={{ width: '100%', height: 150, borderRadius: 12 }} />
                                                    <Text style={{ marginTop: 5, color: Colors.primary }}>{i18n.t('residences.changePhoto')}</Text>
                                                </TouchableOpacity>
                                            ) : (
                                                <Button icon="camera" mode="outlined" onPress={pickImage} style={{ marginBottom: 15 }}>
                                                    {i18n.t('residences.addOptionalPhoto')}
                                                </Button>
                                            )}

                                            <TextInput label={i18n.t('residences.residenceName')} value={newName} onChangeText={setNewName} style={styles.input} mode="outlined" />
                                            <TextInput label={i18n.t('residences.address')} value={newAddress} onChangeText={setNewAddress} style={styles.input} mode="outlined" />
                                            <TextInput label={i18n.t('residences.numberOfBuildings')} value={newBuildingCount} onChangeText={setNewBuildingCount} style={styles.input} mode="outlined" keyboardType="numeric" />
                                            <TextInput label={i18n.t('buildings.syndicAmount') + " (Défaut pour tous)"} value={newDefaultSyndicAmount} onChangeText={setNewDefaultSyndicAmount} style={styles.input} mode="outlined" keyboardType="numeric" />
                                            <TextInput label={i18n.t('residences.descriptionOptional')} value={newDescription} onChangeText={setNewDescription} style={styles.input} mode="outlined" multiline numberOfLines={3} />
                                        </ScrollView>
                                        <View style={styles.modalActions}>
                                            <Button mode="contained" onPress={handleAdd} style={styles.flexBtn}>
                                                {isEditMode ? i18n.t('residences.updateResidence') : i18n.t('common.next')}
                                            </Button>
                                            <Button
                                                onPress={() => {
                                                    setModalVisible(false);
                                                    setIsEditMode(false);
                                                    setEditingId(null);
                                                    resetForm();
                                                }}
                                                textColor="#666"
                                                style={styles.flexBtn}
                                            >
                                                {i18n.t('common.cancel')}
                                            </Button>
                                        </View>
                                    </>
                                ) : (
                                    <View style={{ alignItems: 'center', paddingVertical: 10 }}>
                                        <MaterialCommunityIcons name="file-excel" size={60} color={Colors.success} style={{ marginBottom: 15 }} />
                                        <Text style={{ textAlign: 'center', color: '#1A1A1A', fontWeight: 'bold', fontSize: 16, marginBottom: 5 }}>
                                            Importer des Résidences via Excel
                                        </Text>
                                        <Text style={{ textAlign: 'center', color: '#666', fontSize: 13, marginBottom: 15 }}>
                                            Téléchargez le modèle, remplissez-le et importez-le ci-dessous. Les ID internes ne sont pas nécessaires.
                                        </Text>
                                        <Button 
                                            mode="outlined" 
                                            icon="download" 
                                            onPress={() => downloadTemplate('residences')} 
                                            style={{ width: '100%', marginBottom: 10, borderColor: Colors.success }}
                                            textColor={Colors.success}
                                        >
                                            Télécharger le modèle
                                        </Button>
                                        <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginBottom: 15, alignSelf: 'flex-start' }}>
                                            Colonnes supportées : Nom, Adresse, Description, Immeubles
                                        </Text>
                                        <Button mode="contained" icon="upload" onPress={handleBulkImport} style={[styles.modalBtn, { width: '100%', backgroundColor: Colors.primary }]}>
                                            {i18n.t('residences.pickExcelFile')}
                                        </Button>
                                        <Button onPress={() => { setIsBulkMode(false); setModalVisible(false); resetForm(); }} textColor="#666" style={{ marginTop: 10 }}>
                                            {i18n.t('common.cancel')}
                                        </Button>
                                    </View>
                                )}

                            </>
                        ) : (
                            <View>
                                <View style={styles.progressHeader}>
                                    <View style={styles.progressBarBg}>
                                        <View
                                            style={[
                                                styles.progressBarFill,
                                                { width: `${Math.min(100, (pendingBuildings.length / (parseInt(newBuildingCount) || 1)) * 100)}%` }
                                            ]}
                                        />
                                    </View>
                                    <Text variant="labelMedium" style={styles.progressText}>
                                        {pendingBuildings.length} / {newBuildingCount || "?"} {i18n.t('residences.immeublesAdded')}
                                    </Text>
                                </View>

                                <View style={styles.streamlinedContainer}>
                                    <View style={styles.quickAddContent}>
                                        <Text variant="bodySmall" style={{ marginBottom: 10, color: '#666' }}>
                                            Ajoutez les immeubles pour cette résidence.
                                        </Text>

                                        {/* Quick Add Form */}
                                        <View style={styles.quickAddForm}>
                                            <TextInput
                                                label={i18n.t('buildings.buildingNameLabel')}
                                                value={quickBldName}
                                                onChangeText={setQuickBldName}
                                                placeholder="Bâtiment A"
                                                style={[styles.input, { flex: 2 }]}
                                                mode="outlined"
                                                dense
                                                disabled={parseInt(newBuildingCount) > 0 && pendingBuildings.length >= parseInt(newBuildingCount)}
                                            />
                                            <View style={{ gap: 5 }}>
                                                <View style={{ flexDirection: 'row', gap: 5 }}>
                                                    <TextInput
                                                        label="Etages"
                                                        value={quickBldFloors}
                                                        onChangeText={setQuickBldFloors}
                                                        style={[styles.input, { flex: 1 }]}
                                                        mode="outlined"
                                                        keyboardType="numeric"
                                                        dense
                                                        disabled={parseInt(newBuildingCount) > 0 && pendingBuildings.length >= parseInt(newBuildingCount)}
                                                    />
                                                    <TextInput
                                                        label="Appts"
                                                        value={quickBldUnits}
                                                        onChangeText={setQuickBldUnits}
                                                        style={[styles.input, { flex: 1 }]}
                                                        mode="outlined"
                                                        keyboardType="numeric"
                                                        dense
                                                        disabled={parseInt(newBuildingCount) > 0 && pendingBuildings.length >= parseInt(newBuildingCount)}
                                                    />
                                                </View>

                                                <TextInput
                                                    label={i18n.t('buildings.syndicAmount')}
                                                    value={quickBldSyndicAmount}
                                                    onChangeText={setQuickBldSyndicAmount}
                                                    style={[styles.input, { marginBottom: 8 }]}
                                                    mode="outlined"
                                                    keyboardType="numeric"
                                                    dense
                                                    disabled={parseInt(newBuildingCount) > 0 && pendingBuildings.length >= parseInt(newBuildingCount)}
                                                />

                                                <Button
                                                    mode="contained"
                                                    onPress={handleQuickAddBuilding}
                                                    style={{ borderRadius: 8 }}
                                                    disabled={parseInt(newBuildingCount) > 0 && pendingBuildings.length >= parseInt(newBuildingCount)}
                                                >
                                                    {i18n.t('common.add')}
                                                </Button>
                                            </View>
                                        </View>

                                        {/* Pending Manual Buildings List */}
                                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pendingListScroll}>
                                            {pendingBuildings.map((b, idx) => (
                                                <Surface key={b.id || idx} style={styles.pendingItem} elevation={1}>
                                                    <View style={{ paddingRight: 5 }}>
                                                        <Text style={{ fontWeight: 'bold', fontSize: 13 }}>{b.name}</Text>
                                                        <Text variant="bodySmall" style={{ color: '#666', fontSize: 11 }}>{b.floors}E • {b.units}A</Text>
                                                    </View>
                                                    <IconButton
                                                        icon="close-circle"
                                                        size={18}
                                                        iconColor="#FF5252"
                                                        onPress={() => removePendingBuilding(b.id)}
                                                        style={{ margin: 0, padding: 0 }}
                                                    />
                                                </Surface>
                                            ))}
                                        </ScrollView>

                                        <Divider style={{ marginVertical: 15 }} />

                                        {/* Bulk Import Section */}
                                        <View style={{ backgroundColor: '#f0f9f0', borderRadius: 10, padding: 12, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: Colors.success }}>
                                            <Text style={{ fontWeight: 'bold', color: Colors.success, marginBottom: 6, fontSize: 12 }}>
                                                📋 Colonnes requises pour l'import immeubles :
                                            </Text>
                                            {[
                                                { col: 'nom', desc: 'Nom de l\'immeuble (ex: Bâtiment A)' },
                                                { col: 'etages', desc: 'Nombre d\'étages' },
                                                { col: 'appartements', desc: 'Capacité d\'appartements' },
                                                { col: 'syndic', desc: 'Frais de syndic par défaut' },
                                                { col: 'gestionnaire', desc: 'Nom du gestionnaire (facultatif)' },
                                                { col: 'telephone', desc: 'Téléphone du gestionnaire (facultatif)' },
                                            ].map(({ col, desc }) => (
                                                <View key={col} style={{ flexDirection: 'row', marginBottom: 3, alignItems: 'flex-start' }}>
                                                    <Text style={{ color: Colors.success, marginRight: 5, fontSize: 11 }}>•</Text>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={{ fontFamily: 'monospace', fontSize: 10, color: '#2e7d32', fontWeight: 'bold' }}>{col}</Text>
                                                        <Text style={{ fontSize: 10, color: '#666' }}>{desc}</Text>
                                                    </View>
                                                </View>
                                            ))}
                                        </View>
                                        <Button
                                            mode="outlined"
                                            icon="download"
                                            onPress={() => downloadTemplate('buildings')}
                                            style={[styles.bulkBtn, { borderColor: Colors.success, marginBottom: 6 }]}
                                            textColor={Colors.success}
                                            disabled={parseInt(newBuildingCount) > 0 && pendingBuildings.length >= parseInt(newBuildingCount)}
                                        >
                                            Télécharger le modèle Excel
                                        </Button>
                                        <Button
                                            mode="outlined"
                                            icon="file-excel"
                                            onPress={handlePickBulkFile}
                                            style={styles.bulkBtn}
                                            disabled={parseInt(newBuildingCount) > 0 && pendingBuildings.length >= parseInt(newBuildingCount)}
                                        >
                                            {i18n.t('residences.bulkImport')}
                                        </Button>
                                    </View>
                                </View>

                                <View style={styles.modalActions}>
                                    <Button mode="contained" onPress={handleFinish} style={styles.flexBtn}>
                                        {pendingBuildings.length > 0 ? i18n.t('common.finish') : i18n.t('common.finishLater')}
                                    </Button>
                                </View>
                            </View>
                        )}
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
                            icon="plus"
                            style={styles.fab}
                            onPress={() => {
                                setIsEditMode(false);
                                setEditingId(null);
                                resetForm();
                                setModalVisible(true);
                            }}
                            color="white"
                            label={i18n.t('residences.addSite')}
                        />
                    )
                }
            </SafeAreaView >
        </View >
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    headerPadding: { position: 'absolute', top: 0, left: 0, right: 0, height: 160, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 25, paddingTop: 10, paddingBottom: 25, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerTitle: { color: 'white', fontWeight: 'bold' },
    headerSub: { color: 'rgba(255,255,255,0.8)' },
    searchContainer: { padding: 20 },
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
    cardInfo: { padding: 16, flexDirection: 'row', alignItems: 'center' },
    resName: { fontWeight: 'bold', color: '#1A1A1A', fontSize: 18 },
    minimalStats: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    statText: { fontSize: 13, color: '#666' },
    dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#DDD', marginHorizontal: 8 },
    actionButtons: { flexDirection: 'row', marginLeft: 8 },
    cardActionsRow: {
        flexDirection: 'row',
        paddingVertical: 12,
        paddingHorizontal: 16,
        justifyContent: 'space-between',
        backgroundColor: '#FAFAFA',
    },
    cardActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    iconCircle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: 'rgba(57, 73, 171, 0.08)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardActionLabel: {
        fontSize: 12,
        fontWeight: 'bold',
        color: Colors.primary,
    },
    fab: { position: 'absolute', margin: 16, right: 0, bottom: 80, backgroundColor: Colors.primary, borderRadius: 24, elevation: 4 },
    modal: { backgroundColor: 'white', padding: 24, margin: 20, borderRadius: 28, maxWidth: 400, width: '100%', alignSelf: 'center' },
    modalTabs: { flexDirection: 'row', backgroundColor: '#F5F5F5', borderRadius: 12, padding: 4, marginBottom: 20 },
    modalTab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
    activeTab: { backgroundColor: 'white', elevation: 2 },
    tabText: { color: '#666', fontWeight: 'bold' },
    activeTabText: { color: Colors.primary },
    modalMainTitle: { fontWeight: 'bold', marginBottom: 20, color: '#1A1A1A' },
    input: { marginBottom: 12, backgroundColor: 'white' },
    modalBtn: { borderRadius: 12, paddingVertical: 6, marginTop: 10 },
    modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 20 },
    flexBtn: { flex: 1, borderRadius: 12 },

    // Streamlined Creation Styles
    streamlinedContainer: {
        marginTop: 5,
        backgroundColor: '#F9FAFB',
        borderRadius: 12,
        paddingHorizontal: 10,
        paddingBottom: 10,
    },
    streamlinedHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    quickAddContent: {
        marginTop: -5,
    },
    quickAddForm: {
        marginBottom: 10,
    },
    pendingList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginVertical: 10,
    },
    pendingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 12,
        paddingRight: 4,
        paddingVertical: 4,
        backgroundColor: 'white',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#EEE',
        marginRight: 8,
    },
    progressHeader: {
        marginBottom: 15,
    },
    progressBarBg: {
        height: 6,
        backgroundColor: '#E5E7EB',
        borderRadius: 3,
        overflow: 'hidden',
        marginBottom: 5,
    },
    progressBarFill: {
        height: '100%',
        backgroundColor: Colors.primary,
        borderRadius: 3,
    },
    progressText: {
        color: '#666',
        fontWeight: '600',
    },
    pendingListScroll: {
        marginTop: 10,
        flexDirection: 'row',
    },
    stepIndicatorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 25,
        paddingHorizontal: 10,
    },
    stepItem: {
        alignItems: 'center',
        flexDirection: 'row',
    },
    stepCircle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#F3F4F6',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 8,
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    activeStepCircle: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
    },
    stepNumber: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#9CA3AF',
    },
    activeStepNumber: {
        color: 'white',
    },
    stepLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: '#9CA3AF',
    },
    activeStepLabel: {
        color: Colors.primary,
    },
    stepLine: {
        flex: 1,
        height: 2,
        backgroundColor: '#E5E7EB',
        marginHorizontal: 15,
        maxWidth: 50,
    },
    activeStepLine: {
        backgroundColor: Colors.primary,
    },
    bulkBtn: {
        borderRadius: 10,
    },
    // Popover Styles
    popoverBox: {
        backgroundColor: 'white',
        borderRadius: 15,
        padding: 0,
        overflow: 'hidden',
        zIndex: 1000000,
        ...Platform.select({
            web: {
                boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                border: '1px solid #ddd'
            },
            default: {
                elevation: 10
            }
        })
    },
    popoverHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingVertical: 5,
        backgroundColor: '#f8f9fa'
    },
    popoverLink: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 12,
        borderRadius: 8
    },
    popoverLinkText: {
        fontSize: 14,
        color: Colors.textPrimary,
        fontWeight: '500'
    },
});
