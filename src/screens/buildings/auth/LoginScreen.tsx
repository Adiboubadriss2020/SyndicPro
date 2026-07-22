import React, { useState } from 'react';
import { View, StyleSheet, Alert, TouchableOpacity, KeyboardAvoidingView, Platform, Dimensions } from 'react-native';
import { Button, Text, TextInput, Checkbox, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Theme } from '../../../constants/Theme';
import { Colors } from '../../../constants/Colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export const LoginScreen = ({ navigation }: any) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);

    const handleLogin = () => {
        // Mock login logic
        if (email && password) {
            navigation.replace('Main');
        } else {
            Alert.alert('Error', 'Please enter email and password (admin@syndicpro.ma / password123)');
        }
    };

    const fillMock = () => {
        setEmail('admin@syndicpro.ma');
        setPassword('password123');
    }

    return (
        <View style={styles.container}>
            {/* Background Gradient */}
            <LinearGradient
                colors={['#1A237E', '#0D47A1', '#42A5F5']}
                style={StyleSheet.absoluteFillObject}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            />

            <SafeAreaView style={styles.safeArea}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.keyboardView}
                >
                    <View style={styles.logoSection}>
                        <View style={styles.iconCircle}>
                            <MaterialCommunityIcons name="office-building-cog" size={50} color={Colors.primary} />
                        </View>
                        <Text variant="displayMedium" style={styles.title}>SyndicPro</Text>
                        <Text variant="bodyLarge" style={styles.subtitle}>Professional Management Suite</Text>
                    </View>

                    <Surface style={styles.card} elevation={4}>
                        <Text variant="headlineSmall" style={styles.cardTitle}>Welcome Back</Text>
                        <Text variant="bodyMedium" style={styles.cardSubtitle}>Sign in to your admin dashboard</Text>

                        <TextInput
                            label="Email Address"
                            mode="outlined"
                            value={email}
                            onChangeText={setEmail}
                            style={styles.input}
                            autoCapitalize="none"
                            keyboardType="email-address"
                            left={<TextInput.Icon icon="email-outline" color={Colors.textSecondary} />}
                            theme={{ roundness: 12 }}
                        />

                        <TextInput
                            label="Password"
                            mode="outlined"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry={!showPassword}
                            right={<TextInput.Icon icon={showPassword ? "eye-off" : "eye"} onPress={() => setShowPassword(!showPassword)} />}
                            style={styles.input}
                            theme={{ roundness: 12 }}
                            left={<TextInput.Icon icon="lock-outline" color={Colors.textSecondary} />}
                        />

                        <View style={styles.row}>
                            <View style={styles.checkboxContainer}>
                                <Checkbox.Android status={rememberMe ? 'checked' : 'unchecked'} onPress={() => setRememberMe(!rememberMe)} color={Colors.primary} />
                                <Text onPress={() => setRememberMe(!rememberMe)} style={{ fontSize: 13, color: Colors.textSecondary }}>Remember me</Text>
                            </View>
                            <TouchableOpacity onPress={() => Alert.alert('Forgot Password', 'Reset link sent.')}>
                                <Text style={{ color: Colors.primary, fontWeight: '600', fontSize: 13 }}>Forgot Password?</Text>
                            </TouchableOpacity>
                        </View>

                        <Button
                            mode="contained"
                            onPress={handleLogin}
                            style={styles.button}
                            contentStyle={{ height: 55 }}
                            labelStyle={{ fontSize: 16, fontWeight: 'bold' }}
                        >
                            Login
                        </Button>

                        <TouchableOpacity onPress={fillMock} style={{ marginTop: 20, alignItems: 'center' }}>
                            <Text style={{ color: Colors.textSecondary, fontSize: 12 }}>Demo: Fill Mock Credentials</Text>
                        </TouchableOpacity>
                    </Surface>
                </KeyboardAvoidingView>
            </SafeAreaView>

            <View style={styles.footer}>
                <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>Version 1.0.0 • SyndicPro Inc.</Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1, justifyContent: 'center' },
    keyboardView: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
    logoSection: { alignItems: 'center', marginBottom: 30 },
    iconCircle: {
        width: 90,
        height: 90,
        borderRadius: 45,
        backgroundColor: 'white',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
    },
    title: { color: 'white', fontWeight: 'bold', fontFamily: Platform.OS === 'ios' ? 'Gill Sans' : 'serif' },
    subtitle: { color: 'rgba(255,255,255,0.9)', marginTop: 5 },
    card: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 25,
        width: '100%',
        // Modern shadow
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 5,
    },
    cardTitle: { fontWeight: 'bold', color: Colors.textPrimary, textAlign: 'center' },
    cardSubtitle: { color: Colors.textSecondary, textAlign: 'center', marginBottom: 25, marginTop: 5 },
    input: { marginBottom: 15, backgroundColor: '#F5F7FA' },
    button: { marginTop: 15, borderRadius: 12, backgroundColor: Colors.primary },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    checkboxContainer: { flexDirection: 'row', alignItems: 'center' },
    footer: { position: 'absolute', bottom: 20, left: 0, right: 0, alignItems: 'center' }
});
