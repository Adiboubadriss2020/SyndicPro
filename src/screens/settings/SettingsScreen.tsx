import React from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { List, Switch, Divider, Text, Button, TextInput, Surface, IconButton } from 'react-native-paper';
import { Colors } from '../../constants/Colors';
import { useLanguage } from '../../context/LanguageContext';
import i18n from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useResponsive } from '../../hooks/useResponsive';
import { CenteredNotification } from '../../components/CenteredNotification';
import { ScreenHeader } from '../../components/layout/ScreenHeader';
import { isSellerAdmin, formatQuotaLabel, isWhatsAppOn } from '../../utils/sellerAdmin';
import { UserAvatar } from '../../components/UserAvatar';

const LANG_CYCLE = ['fr', 'en', 'ma'] as const;
const LANG_LABELS: Record<string, string> = {
    fr: 'Français',
    en: 'English',
    ma: 'الدارجة',
};

export const SettingsScreen = ({ navigation }: any) => {
    const { language, changeLanguage } = useLanguage();
    const { user, logout } = useAuth();
    const { goal, updateGoal, allowPDFForLate, setAllowPDFForLate, setAppLanguage, userProfile, residences, buildings, apartments } = useData();
    const { isMobile } = useResponsive();
    const showWhatsApp = isWhatsAppOn(userProfile, user?.email);
    const showSellerAdmin = isSellerAdmin(user?.email);
    const planLine = userProfile
        ? `Résidences ${residences.length}/${formatQuotaLabel(userProfile.maxResidences)} · Immeubles ${buildings.length}/${formatQuotaLabel(userProfile.maxBuildings)} · Appart. ${apartments.length}/${formatQuotaLabel(userProfile.maxApartments)} · WhatsApp ${showWhatsApp ? "ON" : "OFF"}`
        : null;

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

    const cycleLanguage = async () => {
        const idx = LANG_CYCLE.indexOf(language as typeof LANG_CYCLE[number]);
        const next = LANG_CYCLE[(idx + 1) % LANG_CYCLE.length];
        await changeLanguage(next, user?.uid);
        await setAppLanguage(next);
        showNotification(
            `${LANG_LABELS[next] || next} : Langue par défaut enregistrée pour votre compte`,
            'success'
        );
    };

    const periodLabel = goal.period === 'monthly' ? i18n.t('financial.monthly') : i18n.t('financial.yearly');
    const typeLabel = goal.type === 'revenue' ? i18n.t('dashboard.goal.revenue') : i18n.t('dashboard.goal.profitNet');

    return (
        <View style={styles.container} key={language}>
            <ScreenHeader title={i18n.t('nav.settings')} />
            <View style={{ flex: 1 }}>
                <Surface style={[styles.profileCard, !isMobile && { alignSelf: 'center', width: '90%', maxWidth: 800 }]} elevation={2}>
                    <View style={styles.profileContent}>
                        <UserAvatar size={65} />
                        <View style={{ flex: 1, marginLeft: 15 }}>
                            <Text variant="titleLarge" style={{ fontWeight: 'bold' }}>
                                {userProfile?.displayName || user?.displayName || i18n.t('common.admin')}
                            </Text>
                            <Text variant="bodyMedium" style={{ color: Colors.textSecondary }}>
                                {user?.email || "admin@syndikna.ma"}
                            </Text>
                            {planLine ? (
                                <Text variant="bodySmall" style={{ color: Colors.primary, marginTop: 4, fontWeight: '600' }}>
                                    {planLine}
                                </Text>
                            ) : null}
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
                            right={() => <View style={styles.comingSoon}><Text style={styles.comingSoonText}>{i18n.t('common.comingSoon')}</Text></View>}
                        />
                        <List.Item
                            title={i18n.t('settings.language')}
                            description={LANG_LABELS[language] || language}
                            left={() => <List.Icon icon="translate" color={Colors.primary} />}
                            onPress={cycleLanguage}
                            right={() => <List.Icon icon="chevron-right" color={Colors.primary} />}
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

                    {showWhatsApp && (
                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>{i18n.t('settings.communications')}</List.Subheader>
                        <List.Item
                            title={i18n.t('settings.whatsappGateway')}
                            description={i18n.t('settings.whatsappGatewayDesc')}
                            left={props => <List.Icon {...props} icon="whatsapp" color="#25D366" />}
                            onPress={() => navigation.navigate('WhatsAppSettings')}
                            right={props => <List.Icon {...props} icon="chevron-right" />}
                        />
                    </List.Section>
                    )}
                    {showWhatsApp && <Divider />}

                    {showSellerAdmin && (
                    <>
                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>Seller</List.Subheader>
                        <List.Item
                            title="Comptes clients"
                            description="Créer / plafonds / mot de passe / WhatsApp"
                            left={props => <List.Icon {...props} icon="account-multiple-plus" color={Colors.primary} />}
                            onPress={() => navigation.navigate('SellerAdmin')}
                            right={props => <List.Icon {...props} icon="chevron-right" />}
                        />
                    </List.Section>
                    <Divider />
                    </>
                    )}

                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>{i18n.t('dataManagement.title')}</List.Subheader>
                        <List.Item
                            title={i18n.t('dataManagement.title')}
                            description={i18n.t('dataManagement.bulkExport')}
                            left={props => <List.Icon {...props} icon="database-settings" color={Colors.primary} />}
                            onPress={() => navigation.navigate('DataManagement')}
                            right={props => <List.Icon {...props} icon="chevron-right" />}
                        />
                        <List.Item
                            title="Documentation"
                            description="Guide complet d'utilisation de l'application"
                            left={props => <List.Icon {...props} icon="book-open-variant" color="#6C63FF" />}
                            onPress={() => navigation.navigate('Documentation')}
                            right={props => <List.Icon {...props} icon="chevron-right" />}
                        />
                    </List.Section>
                    <Divider />

                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>{i18n.t('settings.financialGoals')}</List.Subheader>
                        <List.Item
                            title={i18n.t('dashboard.goal.performance')}
                            description={`${periodLabel} - ${typeLabel}: ${goal.amount} MAD`}
                            left={() => <List.Icon icon="target" color={Colors.primary} />}
                            onPress={() => setIsEditingGoal(true)}
                            right={() => <List.Icon icon="pencil-outline" />}
                        />
                    </List.Section>
                    <Divider />

                    <List.Section style={styles.section}>
                        <List.Subheader style={styles.subheader}>{i18n.t('settings.other')}</List.Subheader>
                        <TouchableOpacity onPress={() => { }}>
                            <List.Item
                                title={i18n.t('settings.contactAdmin')}
                                description={i18n.t('settings.contactAdminDesc')}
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
            </View>

            {isEditingGoal && (
                <Surface style={styles.goalOverlay} elevation={5}>
                    <View style={styles.goalModal}>
                        <Text variant="titleLarge" style={styles.modalTitle}>{i18n.t('dashboard.goal.configureTitle')}</Text>

                        <TextInput
                            label={i18n.t('dashboard.goal.amountLabel')}
                            value={goalAmount}
                            onChangeText={setGoalAmount}
                            keyboardType="numeric"
                            mode="outlined"
                            style={styles.modalInput}
                        />

                        <View style={styles.chipContainer}>
                            <Text variant="labelLarge">{i18n.t('common.period')} :</Text>
                            <View style={styles.row}>
                                <Button
                                    mode={goal.period === 'monthly' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, period: 'monthly' })}
                                    style={styles.chip}
                                >{i18n.t('financial.monthly')}</Button>
                                <Button
                                    mode={goal.period === 'yearly' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, period: 'yearly' })}
                                    style={styles.chip}
                                >{i18n.t('financial.yearly')}</Button>
                            </View>
                        </View>

                        <View style={styles.chipContainer}>
                            <Text variant="labelLarge">{i18n.t('common.basedOn')} :</Text>
                            <View style={styles.row}>
                                <Button
                                    mode={goal.type === 'revenue' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, type: 'revenue' })}
                                    style={styles.chip}
                                >{i18n.t('dashboard.goal.revenue')}</Button>
                                <Button
                                    mode={goal.type === 'profit' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, type: 'profit' })}
                                    style={styles.chip}
                                >{i18n.t('dashboard.goal.profit')}</Button>
                            </View>
                        </View>

                        <View style={[styles.row, { justifyContent: 'flex-end', marginTop: 20 }]}>
                            <Button onPress={() => setIsEditingGoal(false)}>{i18n.t('common.cancel')}</Button>
                            <Button mode="contained" onPress={() => {
                                updateGoal({ ...goal, amount: parseInt(goalAmount) || 0 });
                                setIsEditingGoal(false);
                                showNotification(i18n.t('dashboard.goal.updated'));
                            }}>{i18n.t('common.save')}</Button>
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
    profileCard: {
        marginHorizontal: 20,
        marginTop: 12,
        marginBottom: 10,
        borderRadius: 20,
        backgroundColor: 'white',
        padding: 20,
    },
    profileContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    section: {
        backgroundColor: 'white',
        marginHorizontal: 20,
        marginTop: 15,
        borderRadius: 16,
        overflow: 'hidden',
    },
    subheader: {
        fontWeight: 'bold',
        color: Colors.primary,
    },
    comingSoon: {
        backgroundColor: Colors.primary + '15',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        alignSelf: 'center',
    },
    comingSoonText: {
        fontSize: 11,
        fontWeight: 'bold',
        color: Colors.primary,
    },
    logoutWrapper: {
        marginTop: 30,
        paddingHorizontal: 20,
    },
    webLogoutWrapper: {
        maxWidth: 400,
        alignSelf: 'center',
        width: '100%',
    },
    logoutBtn: {
        borderRadius: 12,
        paddingVertical: 4,
    },
    goalOverlay: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 100,
        padding: 20,
    },
    goalModal: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 25,
        width: '100%',
        maxWidth: 400,
    },
    modalTitle: {
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
    },
    modalInput: {
        marginBottom: 15,
        backgroundColor: 'white',
    },
    chipContainer: {
        marginBottom: 15,
    },
    row: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
        flexWrap: 'wrap',
    },
    chip: {
        borderRadius: 20,
    },
});
