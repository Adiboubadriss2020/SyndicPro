import React, { useState, useMemo } from 'react';
import { View, FlatList, StyleSheet, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Text, Card, FAB, Chip, Portal, Modal, TextInput, Button, IconButton, Surface, Dialog, Avatar, Divider } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ExportService } from '../../services/ExportService';
import i18n from '../../i18n';
import { EXPENSE_CATALOG, CatalogItem } from '../../data/ExpenseCatalog';
import { DeleteConfirmationDialog } from '../../components/DeleteConfirmationDialog';
import { CenteredNotification } from '../../components/CenteredNotification';
import { useAuth } from '../../context/AuthContext';
import { useGuide } from '../../context/GuideContext';
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';

export const IncidentsListScreen = ({ route, navigation }: any) => {
    const { charges, addCharge, deleteCharge, updateCharge, residences, buildings } = useData();
    const { user, logout } = useAuth();
    const [showAdminBox, setShowAdminBox] = useState(false);
    const { showGuide } = useGuide();

    // State for scoping
    const [activeResId, setActiveResId] = useState<string | null>(route?.params?.residenceId || null);
    const [activeBldId, setActiveBldId] = useState<string | null>(route?.params?.buildingId || null);
    const [isScoped, setIsScoped] = useState(!!(route?.params?.residenceId || route?.params?.buildingId));

    const [listSearch, setListSearch] = useState(route?.params?.searchText || '');
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });
    const [isModalVisible, setModalVisible] = useState(false);
    const [isSelectorVisible, setSelectorVisible] = useState(false);

    const { isMobile, getColumns } = useResponsive();
    const numColumns = getColumns(1, 1, 2, 2);

    // Delete confirmation state
    const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
    const [chargeToDelete, setChargeToDelete] = useState<string | null>(null);

    React.useEffect(() => {
        if (route?.params?.searchText) {
            setListSearch(route.params.searchText);
        }
        if (route?.params?.resetFilter) {
            setActiveResId(null);
            setActiveBldId(null);
            setIsScoped(false);
            setListSearch('');
            // Clear the param after resetting to avoid repeated resets
            navigation.setParams({ resetFilter: undefined });
        }
    }, [route?.params?.searchText, route?.params?.resetFilter]);

    // Form state for Expenses (Modal)
    const [name, setName] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('Personnel');
    const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
    const [formResId, setFormResId] = useState<string | null>(null);
    const [formBldId, setFormBldId] = useState<string | null>(null);
    const [editingCharge, setEditingCharge] = useState<any>(null);

    // Catalog search state
    const [catalogSearch, setCatalogSearch] = useState('');
    const [isCatalogVisible, setCatalogVisible] = useState(false);

    // Dropdown visibility for Expense Modal
    const [isResDropdownVisible, setIsResDropdownVisible] = useState(false);
    const [isBldDropdownVisible, setIsBldDropdownVisible] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);

    const groupedCatalog = useMemo(() => {
        const groups: { [key: string]: CatalogItem[] } = {};
        const filtered = EXPENSE_CATALOG.filter(item =>
            item.label.toLowerCase().includes(catalogSearch.toLowerCase()) ||
            item.category.toLowerCase().includes(catalogSearch.toLowerCase())
        );
        filtered.forEach(item => {
            if (!groups[item.category]) groups[item.category] = [];
            groups[item.category].push(item);
        });
        return groups;
    }, [catalogSearch]);

    const getPropertyPath = (targetId: string) => {
        const building = buildings.find(b => b.id === targetId);
        if (building) {
            const res = residences.find(r => r.id === building.residenceId);
            return `${res?.name || ''} > ${building.name}`;
        }
        const res = residences.find(r => r.id === targetId);
        return res?.name || i18n.t('common.allSites');
    };

    // Filter logic
    const displayedExpenses = useMemo(() => {
        let list = charges;

        if (isScoped) {
            if (activeBldId) {
                list = list.filter(c => c.targetId === activeBldId);
            } else if (activeResId) {
                const resBuildings = buildings.filter(b => b.residenceId === activeResId).map(b => b.id);
                list = list.filter(c => c.targetId === activeResId || resBuildings.includes(c.targetId));
            }
        }

        if (listSearch) {
            list = list.filter(c =>
                c.name.toLowerCase().includes(listSearch.toLowerCase()) ||
                c.category.toLowerCase().includes(listSearch.toLowerCase())
            );
        }

        return [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [charges, isScoped, activeResId, activeBldId, buildings, listSearch]);

    const targetProperty = useMemo(() => {
        if (activeBldId) return buildings.find(b => b.id === activeBldId);
        if (activeResId) return residences.find(r => r.id === activeResId);
        return null;
    }, [activeBldId, activeResId, buildings, residences]);

    const handleAdd = async () => {
        if (!name.trim()) {
            setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('financial.expenseNameLabel') }), type: 'error' });
            return;
        }
        const amountInt = parseInt(amount);
        if (isNaN(amountInt) || amountInt <= 0) {
            setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('apartments.amountLabel') }), type: 'error' });
            return;
        }
        if (!category) {
            setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('financial.categoryLabel') }), type: 'error' });
            return;
        }
        if (!expenseDate) {
            setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('common.date') }), type: 'error' });
            return;
        }
        const targetId = formBldId || formResId;
        if (!targetId) {
            setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('common.allSites') }), type: 'error' });
            return;
        }

        try {
            if (editingCharge) {
                await updateCharge({
                    ...editingCharge,
                    name: name,
                    amount: amountInt,
                    category: category,
                    date: expenseDate,
                    targetId: targetId,
                    targetType: formBldId ? 'building' : 'residence'
                });
                showNotification(i18n.t('financial.expenseRecordedSuccessfully'));
            } else {
                await addCharge({
                    id: `c-${Date.now()}`,
                    name: name,
                    amount: amountInt,
                    category: category,
                    date: expenseDate,
                    targetId: targetId,
                    targetType: formBldId ? 'building' : 'residence'
                });
                showNotification(i18n.t('financial.expenseRecordedSuccessfully'));
            }
            closeModal();
        } catch (error: any) {
            console.error("Error saving expense:", error);
            setNotification({ visible: true, message: `Erreur: ${error.message}`, type: 'error' });
        }
    };

    const openModal = (charge?: any) => {
        if (charge) {
            setEditingCharge(charge);
            setName(charge.name);
            setAmount(charge.amount.toString());
            setCategory(charge.category);
            setExpenseDate(charge.date || new Date().toISOString().split('T')[0]);
            const bld = buildings.find(b => b.id === charge.targetId);
            if (bld) {
                setFormResId(bld.residenceId);
                setFormBldId(bld.id);
            } else {
                setFormResId(charge.targetId);
                setFormBldId(null);
            }
        } else {
            setEditingCharge(null);
            setName('');
            setAmount('');
            setCategory('Maintenance');
            setExpenseDate(new Date().toISOString().split('T')[0]);
            setFormResId(activeResId || null);
            setFormBldId(activeBldId || null);
        }
        setModalVisible(true);
    };

    const closeModal = () => {
        setModalVisible(false);
        setEditingCharge(null);
        setCatalogSearch('');
        setCatalogVisible(false);
        setExpenseDate(new Date().toISOString().split('T')[0]);
    };

    const handleSelectCatalogItem = (item: CatalogItem) => {
        setName(item.label);
        setCategory(item.category);
        setCatalogVisible(false);
        setCatalogSearch('');
    };

    const confirmDelete = (id: string) => {
        setChargeToDelete(id);
        setDeleteDialogVisible(true);
    };

    const handleDelete = () => {
        if (chargeToDelete) {
            deleteCharge(chargeToDelete);
            showNotification(i18n.t('incidents.deletedSuccessfully'));
            setDeleteDialogVisible(false);
            setChargeToDelete(null);
        }
    };

    const handleDownload = async (format: 'PDF' | 'CSV') => {
        const columns = ['name', 'amount', 'date', 'category'];
        const title = isScoped && targetProperty ? `${targetProperty.name} - ${i18n.t('financial.expenses')}` : i18n.t('financial.expenses');
        if (format === 'PDF') {
            await ExportService.exportToPDF(title, displayedExpenses, columns);
        } else {
            await ExportService.exportToCSV('expenses_report', displayedExpenses, columns);
        }
    };

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const renderItem = ({ item }: any) => (
        <Card style={[styles.card, numColumns > 1 && { flex: 1 / numColumns }]} mode="outlined">
            <Card.Content>
                <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                        <Text variant="titleMedium" style={{ fontWeight: 'bold' }}>{item.name}</Text>
                        <Text style={{ color: Colors.primary, fontSize: 11, fontWeight: '600' }}>{getPropertyPath(item.targetId)}</Text>
                        <Text style={{ color: Colors.textSecondary, fontSize: 12 }}>{item.category} • {item.date}</Text>
                    </View>
                    <Text variant="titleMedium" style={{ fontWeight: 'bold', color: Colors.error }}>-{item.amount} MAD</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 }}>
                    <IconButton
                        icon="pencil-outline"
                        size={20}
                        iconColor={Colors.primary}
                        onPress={(e) => {
                            e?.stopPropagation?.();
                            openModal(item);
                        }}
                    />
                    <IconButton
                        icon="delete-outline"
                        size={20}
                        iconColor={Colors.error}
                        onPress={(e) => {
                            e?.stopPropagation?.();
                            confirmDelete(item.id);
                        }}
                    />
                </View>
            </Card.Content>
        </Card>
    );
    return (
        <View style={styles.container}>
            <LinearGradient
                colors={[Colors.primary, Colors.primary + "dd", Colors.primary + "99"]}
                style={styles.headerBG}
                locations={[0, 0.6, 1]}
            />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 15 }}>
                        <MaterialCommunityIcons name="arrow-left" size={24} color="white" />
                    </TouchableOpacity>
                    <Text variant="headlineMedium" style={{ fontWeight: 'bold', color: 'white', flex: 1 }} numberOfLines={1}>
                        {isScoped && targetProperty ? targetProperty.name : i18n.t('financial.expenses')}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <IconButton
                            icon="help-circle-outline"
                            iconColor="white"
                            onPress={showGuide}
                        />

                        {!isMobile && (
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
                        )}

                        <IconButton icon="filter-variant" iconColor="white" onPress={() => setSelectorVisible(true)} />
                        <IconButton icon="file-pdf-box" iconColor="white" onPress={() => handleDownload('PDF')} />
                        <IconButton icon="file-excel" iconColor="white" onPress={() => handleDownload('CSV')} />
                    </View>
                </View>

                <View style={{ marginBottom: 10, paddingHorizontal: 25, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Chip
                        selected={isScoped}
                        onPress={() => (activeResId || activeBldId) ? setIsScoped(!isScoped) : setSelectorVisible(true)}
                        style={{ backgroundColor: isScoped ? 'white' : 'rgba(255,255,255,0.2)' }}
                        textStyle={{ color: isScoped ? Colors.primary : 'white' }}
                        icon={isScoped ? (activeBldId ? "office-building" : "home-city") : "earth"}
                    >
                        {isScoped && targetProperty ? targetProperty.name : i18n.t('common.allSites')}
                    </Chip>
                    <TextInput
                        placeholder={i18n.t('common.search')}
                        value={listSearch}
                        onChangeText={setListSearch}
                        mode="outlined"
                        dense
                        style={{ flex: 1, height: 40, backgroundColor: 'white' }}
                        outlineStyle={{ borderRadius: 12 }}
                        left={<TextInput.Icon icon="magnify" />}
                    />
                </View>

                <FlatList
                    key={`expenses-list-${numColumns}`}
                    data={displayedExpenses}
                    renderItem={renderItem}
                    numColumns={numColumns}
                    keyExtractor={item => item.id}
                    contentContainerStyle={{ padding: 15, paddingBottom: 100 }}
                    columnWrapperStyle={numColumns > 1 ? { gap: 15 } : null}
                    showsVerticalScrollIndicator={false}
                />

                <Portal>
                    {/* Select Site Modal */}
                    <Modal visible={isSelectorVisible} onDismiss={() => setSelectorVisible(false)} contentContainerStyle={styles.modal}>
                        <Text variant="headlineSmall" style={styles.modalTitle}>{i18n.t('common.selectSite')}</Text>
                        <ScrollView style={{ maxHeight: 400 }}>
                            <TouchableOpacity
                                style={styles.selectorItem}
                                onPress={() => {
                                    setIsScoped(false);
                                    setActiveResId(null);
                                    setActiveBldId(null);
                                    setSelectorVisible(false);
                                }}
                            >
                                <MaterialCommunityIcons name="earth" size={24} color={Colors.primary} />
                                <Text style={styles.selectorText}>{i18n.t('common.allSites')}</Text>
                            </TouchableOpacity>

                            {residences.map(res => (
                                <View key={res.id}>
                                    <TouchableOpacity
                                        style={styles.selectorItem}
                                        onPress={() => {
                                            setActiveResId(res.id);
                                            setActiveBldId(null);
                                            setIsScoped(true);
                                            setSelectorVisible(false);
                                        }}
                                    >
                                        <MaterialCommunityIcons name="home-city" size={24} color={Colors.primary} />
                                        <Text style={[styles.selectorText, { fontWeight: 'bold' }]}>{res.name}</Text>
                                    </TouchableOpacity>

                                    {buildings.filter(b => b.residenceId === res.id).map(bld => (
                                        <TouchableOpacity
                                            key={bld.id}
                                            style={[styles.selectorItem, { marginLeft: 25 }]}
                                            onPress={() => {
                                                setActiveBldId(bld.id);
                                                setActiveResId(res.id);
                                                setIsScoped(true);
                                                setSelectorVisible(false);
                                            }}
                                        >
                                            <MaterialCommunityIcons name="office-building" size={20} color={Colors.primary + '80'} />
                                            <Text style={styles.selectorText}>{bld.name}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            ))}
                        </ScrollView>
                        <Button onPress={() => setSelectorVisible(false)} style={{ marginTop: 15 }}>{i18n.t('common.close')}</Button>
                    </Modal>

                    {/* Add/Edit Expense Modal */}
                    <Modal visible={isModalVisible} onDismiss={closeModal} contentContainerStyle={styles.modal}>
                        <Text variant="headlineSmall" style={styles.modalTitle}>
                            {editingCharge ? i18n.t('common.edit') : i18n.t('financial.addExpense')}
                        </Text>

                        <View style={{ zIndex: 10, position: 'relative' }}>
                            <TextInput
                                label={i18n.t('financial.expenseNameLabel')}
                                value={name}
                                onChangeText={(txt) => {
                                    setName(txt);
                                    setCatalogSearch(txt);
                                    setCatalogVisible(true);
                                }}
                                onFocus={() => setCatalogVisible(true)}
                                style={styles.input}
                                mode="outlined"
                                right={
                                    <TextInput.Icon
                                        icon={isCatalogVisible ? "chevron-up" : "chevron-down"}
                                        onPress={() => setCatalogVisible(!isCatalogVisible)}
                                    />
                                }
                            />

                            {isCatalogVisible && (
                                <Surface style={styles.smoothDropdown} elevation={4}>
                                    <ScrollView nestedScrollEnabled style={{ maxHeight: 250 }}>
                                        {Object.keys(groupedCatalog).map(cat => (
                                            <View key={cat}>
                                                <View style={styles.dropdownHeader}>
                                                    <Text style={styles.dropdownHeaderText}>{cat}</Text>
                                                </View>
                                                {groupedCatalog[cat].map(item => (
                                                    <TouchableOpacity
                                                        key={item.id}
                                                        style={styles.dropdownItem}
                                                        onPress={() => handleSelectCatalogItem(item)}
                                                    >
                                                        <Text variant="bodyMedium">{item.label}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        ))}
                                    </ScrollView>
                                </Surface>
                            )}
                        </View>

                        <TextInput label={i18n.t('apartments.amountLabel')} value={amount} onChangeText={setAmount} style={styles.input} mode="outlined" keyboardType="numeric" />
                        <TextInput label={i18n.t('financial.categoryLabel')} value={category} editable={false} style={styles.input} mode="outlined" />

                        <TouchableOpacity onPress={() => setShowDatePicker(true)}>
                            <TextInput
                                label={i18n.t('common.date')}
                                value={expenseDate}
                                style={styles.input}
                                mode="outlined"
                                editable={false}
                                right={<TextInput.Icon icon="calendar" />}
                                pointerEvents="none"
                            />
                        </TouchableOpacity>

                        <View style={{ marginBottom: 15 }}>
                            <Text variant="labelLarge" style={{ marginBottom: 8, color: Colors.textSecondary }}>{i18n.t('buildings.residenceLabel')}</Text>
                            <TouchableOpacity style={styles.dropdownSelector} onPress={() => setIsResDropdownVisible(true)}>
                                <Text style={styles.dropdownSelectorText}>
                                    {formResId ? residences.find(r => r.id === formResId)?.name : 'Sélectionner une résidence'}
                                </Text>
                                <MaterialCommunityIcons name="chevron-down" size={20} color={Colors.primary} />
                            </TouchableOpacity>
                        </View>

                        {formResId && (
                            <View style={{ marginBottom: 15 }}>
                                <Text variant="labelLarge" style={{ marginBottom: 8, color: Colors.textSecondary }}>{i18n.t('nav.buildings')}</Text>
                                <TouchableOpacity style={styles.dropdownSelector} onPress={() => setIsBldDropdownVisible(true)}>
                                    <Text style={styles.dropdownSelectorText}>
                                        {formBldId ? buildings.find(b => b.id === formBldId)?.name : i18n.t('common.allSites')}
                                    </Text>
                                    <MaterialCommunityIcons name="chevron-down" size={20} color={Colors.primary} />
                                </TouchableOpacity>
                            </View>
                        )}

                        <View style={styles.modalActions}>
                            <Button mode="contained" onPress={handleAdd} style={[styles.modalBtn, { flex: 1, marginTop: 0 }]}>
                                {editingCharge ? i18n.t('common.save') : i18n.t('financial.recordExpense')}
                            </Button>
                            <Button onPress={closeModal} style={[styles.cancelBtn, { flex: 1 }]}>{i18n.t('common.cancel')}</Button>
                        </View>
                    </Modal>

                    <DeleteConfirmationDialog
                        visible={deleteDialogVisible}
                        onDismiss={() => setDeleteDialogVisible(false)}
                        onConfirm={handleDelete}
                        title={i18n.t('incidents.deleteTitle')}
                        message={i18n.t('incidents.deleteConfirm')}
                    />

                    {/* Residence/Building Pickers (Modals) */}
                    <Modal visible={isResDropdownVisible} onDismiss={() => setIsResDropdownVisible(false)} contentContainerStyle={styles.pickerModal}>
                        <Text style={styles.pickerTitle}>Sélectionner une résidence</Text>
                        <ScrollView style={{ maxHeight: 300 }}>
                            {residences.map((res) => (
                                <TouchableOpacity key={res.id} style={[styles.pickerItem, formResId === res.id && styles.activePickerItem]} onPress={() => { setFormResId(res.id); setFormBldId(null); setIsResDropdownVisible(false); }}>
                                    <Text style={[styles.pickerText, formResId === res.id && styles.activePickerText]}>{res.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </Modal>

                    <Modal visible={isBldDropdownVisible} onDismiss={() => setIsBldDropdownVisible(false)} contentContainerStyle={styles.pickerModal}>
                        <Text style={styles.pickerTitle}>Sélectionner un immeuble</Text>
                        <ScrollView style={{ maxHeight: 300 }}>
                            <TouchableOpacity style={[styles.pickerItem, formBldId === null && styles.activePickerItem]} onPress={() => { setFormBldId(null); setIsBldDropdownVisible(false); }}>
                                <Text style={[styles.pickerText, formBldId === null && styles.activePickerText]}>{i18n.t('common.allSites')}</Text>
                            </TouchableOpacity>
                            {buildings.filter(b => b.residenceId === formResId).map((bld) => (
                                <TouchableOpacity key={bld.id} style={[styles.pickerItem, formBldId === bld.id && styles.activePickerItem]} onPress={() => { setFormBldId(bld.id); setIsBldDropdownVisible(false); }}>
                                    <Text style={[styles.pickerText, formBldId === bld.id && styles.activePickerText]}>{bld.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </Modal>

                    {/* Simple Date Selector Modal */}
                    <Modal visible={showDatePicker} onDismiss={() => setShowDatePicker(false)} contentContainerStyle={styles.pickerModal}>
                        <Text style={styles.pickerTitle}>{i18n.t('common.date')}</Text>
                        <View style={{ padding: 20 }}>
                            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
                                {/* Day */}
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12, color: Colors.textSecondary, marginBottom: 5 }}>Jour</Text>
                                    <View style={{ height: 150, backgroundColor: '#F5F5F5', borderRadius: 8 }}>
                                        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                                            {Array.from({ length: 31 }, (_, i) => i + 1).map(d => {
                                                const currentDay = parseInt(expenseDate.split('-')[2]);
                                                return (
                                                    <TouchableOpacity
                                                        key={d}
                                                        onPress={() => {
                                                            const parts = expenseDate.split('-');
                                                            setExpenseDate(`${parts[0]}-${parts[1]}-${d.toString().padStart(2, '0')}`);
                                                        }}
                                                        style={{ padding: 10, alignItems: 'center', backgroundColor: currentDay === d ? Colors.primary + '20' : 'transparent' }}
                                                    >
                                                        <Text style={{ color: currentDay === d ? Colors.primary : '#333', fontWeight: currentDay === d ? 'bold' : 'normal' }}>{d}</Text>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </ScrollView>
                                    </View>
                                </View>

                                {/* Month */}
                                <View style={{ flex: 1.5 }}>
                                    <Text style={{ fontSize: 12, color: Colors.textSecondary, marginBottom: 5 }}>Mois</Text>
                                    <View style={{ height: 150, backgroundColor: '#F5F5F5', borderRadius: 8 }}>
                                        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                                            {["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"].map((m, i) => {
                                                const currentMonth = parseInt(expenseDate.split('-')[1]) - 1;
                                                return (
                                                    <TouchableOpacity
                                                        key={i}
                                                        onPress={() => {
                                                            const parts = expenseDate.split('-');
                                                            setExpenseDate(`${parts[0]}-${(i + 1).toString().padStart(2, '0')}-${parts[2]}`);
                                                        }}
                                                        style={{ padding: 10, alignItems: 'center', backgroundColor: currentMonth === i ? Colors.primary + '20' : 'transparent' }}
                                                    >
                                                        <Text style={{ color: currentMonth === i ? Colors.primary : '#333', fontWeight: currentMonth === i ? 'bold' : 'normal' }}>{m}</Text>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </ScrollView>
                                    </View>
                                </View>

                                {/* Year */}
                                <View style={{ flex: 1.2 }}>
                                    <Text style={{ fontSize: 12, color: Colors.textSecondary, marginBottom: 5 }}>Année</Text>
                                    <View style={{ height: 150, backgroundColor: '#F5F5F5', borderRadius: 8 }}>
                                        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                                            {[2024, 2025, 2026, 2027].map(y => {
                                                const currentYear = parseInt(expenseDate.split('-')[0]);
                                                return (
                                                    <TouchableOpacity
                                                        key={y}
                                                        onPress={() => {
                                                            const parts = expenseDate.split('-');
                                                            setExpenseDate(`${y}-${parts[1]}-${parts[2]}`);
                                                        }}
                                                        style={{ padding: 10, alignItems: 'center', backgroundColor: currentYear === y ? Colors.primary + '20' : 'transparent' }}
                                                    >
                                                        <Text style={{ color: currentYear === y ? Colors.primary : '#333', fontWeight: currentYear === y ? 'bold' : 'normal' }}>{y}</Text>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </ScrollView>
                                    </View>
                                </View>
                            </View>

                            <Button mode="contained" onPress={() => setShowDatePicker(false)}>Confirmer</Button>
                        </View>
                    </Modal>
                </Portal>

                <FAB icon="plus" style={styles.fab} onPress={() => openModal()} label={i18n.t('financial.addExpense')} color="white" />
                <Portal>
                    <CenteredNotification
                        visible={notification.visible}
                        onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
                        message={notification.message}
                        type={notification.type}
                    />
                </Portal>
            </SafeAreaView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    headerBG: { position: 'absolute', top: 0, left: 0, right: 0, height: 160, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 25, paddingTop: 10, paddingBottom: 15, flexDirection: 'row', alignItems: 'center' },
    card: { marginBottom: 12, backgroundColor: 'white', borderRadius: 16, elevation: 2 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    fab: { position: 'absolute', margin: 16, right: 0, bottom: 80, backgroundColor: Colors.primary, borderRadius: 28 },
    modal: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 20, maxWidth: 400, width: '100%', alignSelf: 'center' },
    modalTitle: { marginBottom: 20, fontWeight: 'bold', color: Colors.primary },
    input: { marginBottom: 15 },
    modalBtn: { marginTop: 10, borderRadius: 10, paddingVertical: 5 },
    selectorItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
    selectorText: { marginLeft: 15, fontSize: 16, color: Colors.textPrimary },
    smoothDropdown: {
        position: 'absolute',
        top: 55,
        left: 0,
        right: 0,
        backgroundColor: 'white',
        borderRadius: 12,
        maxHeight: 250,
        zIndex: 9999,
        borderWidth: 1,
        borderColor: '#E0E0E0',
        elevation: 10,
        overflow: 'hidden'
    },
    dropdownHeader: { backgroundColor: '#F0F2F5', padding: 8, borderBottomWidth: 1, borderBottomColor: '#EEE' },
    dropdownHeaderText: { fontSize: 10, color: Colors.primary, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 },
    dropdownItem: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
    dropdownSelector: {
        backgroundColor: 'white',
        borderWidth: 1,
        borderColor: '#E0E0E0',
        borderRadius: 8,
        paddingHorizontal: 15,
        paddingVertical: 12,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10
    },
    dropdownSelectorText: { fontSize: 15, color: '#333' },
    pickerModal: { backgroundColor: 'white', padding: 0, margin: 40, borderRadius: 16, maxHeight: 400, maxWidth: 400, width: '100%', alignSelf: 'center' },
    pickerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', padding: 20, borderBottomWidth: 1, borderBottomColor: '#EEE' },
    pickerItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
    activePickerItem: { backgroundColor: '#E3F2FD' },
    pickerText: { fontSize: 16, color: '#333', textAlign: 'center' },
    activePickerText: { color: Colors.primary, fontWeight: '600' },
    modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 20 },
    cancelBtn: { borderRadius: 12, paddingVertical: 6 },
    flexBtn: { flex: 1, borderRadius: 12 },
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
