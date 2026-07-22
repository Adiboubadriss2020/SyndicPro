import React from 'react';
import { View, StyleSheet, ScrollView, Platform, TouchableOpacity } from 'react-native';
import { List, Switch, Divider, Text, Avatar, Button, TextInput, Surface, IconButton, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useLanguage } from '../../context/LanguageContext';
import i18n from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { LinearGradient } from 'expo-linear-gradient';
import { useResponsive } from '../../hooks/useResponsive';
import { CenteredNotification } from '../../components/CenteredNotification';

export const SettingsScreen = ({ navigation }: any) => {
    const { language, changeLanguage } = useLanguage();
    const { user, logout } = useAuth();
    const { goal, updateGoal, allowPDFForLate, setAllowPDFForLate } = useData();
    const { isMobile } = useResponsive();

    const [goalAmount, setGoalAmount] = React.useState(goal.amount.toString());
    const [isEditingGoal, setIsEditingGoal] = React.useState(false);
    const [notification, setNotification] = React.useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const getLanguageLabel = () => {
        return language === 'fr' ? 'Français' : 'English';
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={Colors.gradients.primary as [string, string, ...string[]]}
                style={styles.headerBG}
            />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={styles.header}>
                    <Text variant="headlineMedium" style={{ fontWeight: 'bold', color: 'white' }}>{i18n.t('nav.settings')}</Text>
                </View>

                {/* Profile Header Card */}
                <Surface style={[styles.profileCard, !isMobile && { alignSelf: 'center', width: '90%', maxWidth: 800 }]} elevation={2}>
                    <View style={styles.profileContent}>
                        <Avatar.Icon size={65} icon="account" />
                        <View style={{ flex: 1, marginLeft: 15 }}>
                            <Text variant="titleLarge" style={{ fontWeight: 'bold' }}>
                                {user?.displayName || "Admin User"}
                            </Text>
                            <Text variant="bodyMedium" style={{ color: Colors.textSecondary }}>
                                {user?.email || "admin@syndicpro.ma"}
                            </Text>
                        </View>
                        <IconButton
                            icon="pencil-outline"
                            mode="contained-tonal"
                            onPress={() => navigation.navigate('Profile')}
                        />
                    </View>
                </Surface>

                <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>{i18n.t('settings.appPreferences')}</List.Subheader>
                        <List.Item
                            title={i18n.t('settings.darkMode')}
                            left={() => <List.Icon icon="theme-light-dark" color={Colors.textSecondary} />}
                            right={() => <View style={styles.comingSoon}><Text style={styles.comingSoonText}>Bientôt</Text></View>}
                        />
                        <List.Item
                            title={i18n.t('settings.language')}
                            description={getLanguageLabel()}
                            left={() => <List.Icon icon="translate" color={Colors.textSecondary} />}
                            right={() => <View style={styles.comingSoon}><Text style={styles.comingSoonText}>Bientôt</Text></View>}
                        />
                        <List.Item
                            title={i18n.t('settings.allowPDFForLate')}
                            left={() => <List.Icon icon="file-pdf-box" color={Colors.primary} />}
                            right={() => (
                                <Switch
                                    value={allowPDFForLate}
                                    onValueChange={setAllowPDFForLate}
                                    color={Colors.primary}
                                />
                            )}
                        />
                    </List.Section>
                    <Divider />

                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>Communications</List.Subheader>
                        <List.Item
                            title="WhatsApp Gateway"
                            description="Connectez votre compte pour les envois auto"
                            left={props => <List.Icon {...props} icon="whatsapp" color="#25D366" />}
                            onPress={() => navigation.navigate('WhatsAppSettings')}
                            right={props => <List.Icon {...props} icon="chevron-right" />}
                        />
                    </List.Section>
                    <Divider />

                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>{i18n.t('dataManagement.title')}</List.Subheader>
                        <List.Item
                            title={i18n.t('dataManagement.title')}
                            description={i18n.t('dataManagement.bulkExport')}
                            left={props => <List.Icon {...props} icon="database-settings" color={Colors.primary} />}
                            onPress={() => navigation.navigate('DataManagement')}
                            right={props => <List.Icon {...props} icon="chevron-right" />}
                        />
                    </List.Section>
                    <Divider />

                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>Objectifs Financiers</List.Subheader>
                        <List.Item
                            title="Objectif de Performance"
                            description={`${goal.period === 'monthly' ? 'Mensuel' : 'Annuel'} - ${goal.type === 'revenue' ? 'Recettes' : 'Bénéfice Net'}: ${goal.amount} MAD`}
                            left={() => <List.Icon icon="target" color={Colors.primary} />}
                            onPress={() => setIsEditingGoal(true)}
                            right={() => <List.Icon icon="pencil-outline" />}
                        />
                    </List.Section>
                    <Divider />

                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>Autres</List.Subheader>
                        <TouchableOpacity onPress={() => { }}>
                            <List.Item
                                title="Contacter l'administrateur"
                                description="Appelez notre support technique"
                                left={() => <List.Icon icon="whatsapp" color="#25D366" />}
                                right={() => <Text style={{ color: Colors.primary, fontWeight: 'bold', alignSelf: 'center' }}>0642210368</Text>}
                            />
                        </TouchableOpacity>
                    </List.Section>

                    <View style={[styles.logoutWrapper, !isMobile && styles.webLogoutWrapper]}>
                        <Button
                            mode="contained"
                            buttonColor={Colors.error}
                            onPress={() => {
                                logout();
                                navigation.replace('Auth');
                            }}
                            style={styles.logoutBtn}
                            icon="logout"
                        >
                            {i18n.t('settings.logOut')}
                        </Button>
                        <Text style={{ textAlign: 'center', marginTop: 20, color: '#aaa' }}>{i18n.t('settings.version')} 1.2.0</Text>
                    </View>
                </ScrollView>
            </SafeAreaView>

            {isEditingGoal && (
                <Surface style={styles.goalOverlay} elevation={5}>
                    <View style={styles.goalModal}>
                        <Text variant="titleLarge" style={styles.modalTitle}>Paramétrer l'objectif</Text>

                        <TextInput
                            label="Montant de l'objectif (MAD)"
                            value={goalAmount}
                            onChangeText={setGoalAmount}
                            keyboardType="numeric"
                            mode="outlined"
                            style={styles.modalInput}
                        />

                        <View style={styles.chipContainer}>
                            <Text variant="labelLarge">Période :</Text>
                            <View style={styles.row}>
                                <Button
                                    mode={goal.period === 'monthly' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, period: 'monthly' })}
                                    style={styles.chip}
                                >Mensuel</Button>
                                <Button
                                    mode={goal.period === 'yearly' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, period: 'yearly' })}
                                    style={styles.chip}
                                >Annuel</Button>
                            </View>
                        </View>

                        <View style={styles.chipContainer}>
                            <Text variant="labelLarge">Basé sur :</Text>
                            <View style={styles.row}>
                                <Button
                                    mode={goal.type === 'revenue' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, type: 'revenue' })}
                                    style={styles.chip}
                                >Recettes</Button>
                                <Button
                                    mode={goal.type === 'profit' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, type: 'profit' })}
                                    style={styles.chip}
                                >Bénéfice</Button>
                            </View>
                        </View>

                        <View style={[styles.row, { justifyContent: 'flex-end', marginTop: 20 }]}>
                            <Button onPress={() => setIsEditingGoal(false)}>Annuler</Button>
                            <Button mode="contained" onPress={() => {
                                updateGoal({ ...goal, amount: parseInt(goalAmount) || 0 });
                                setIsEditingGoal(false);
                                showNotification("Objectif mis à jour avec succès !");
                            }}>Enregistrer</Button>
                        </View>
                    </View>
                </Surface>
            )}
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
    headerBG: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 180,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30
    },
    header: { paddingHorizontal: 25, paddingTop: 20, paddingBottom: 15 },
    profileCard: {
        marginHorizontal: 20,
        borderRadius: 20,
        padding: 15,
        backgroundColor: 'white',
        marginTop: 10,
        marginBottom: 10,
    },
    profileContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    section: {
        paddingHorizontal: 10,
    },
    subheader: {
        fontWeight: 'bold',
        color: Colors.primary,
        fontSize: 14,
        marginTop: 10,
    },
    comingSoon: {
        backgroundColor: '#eee',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        alignSelf: 'center',
    },
    comingSoonText: {
        fontSize: 11,
        color: '#888',
        fontWeight: '600',
    },
    goalOverlay: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
    },
    goalModal: {
        backgroundColor: 'white',
        width: '90%',
        maxWidth: 400,
        padding: 25,
        borderRadius: 20,
    },
    modalTitle: {
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
    },
    modalInput: {
        marginBottom: 20,
    },
    chipContainer: {
        marginBottom: 15,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
    },
    chip: {
        marginRight: 10,
    },
    logoutWrapper: {
        padding: 20,
    },
    webLogoutWrapper: {
        alignItems: 'center',
    },
    logoutBtn: {
        width: '100%',
        maxWidth: 300,
    }
});
