import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Theme } from '../../../constants/Theme';

export const SplashScreen = ({ navigation }: any) => {
    useEffect(() => {
        const timer = setTimeout(() => {
            navigation.replace('Login');
        }, 2000);
        return () => clearTimeout(timer);
    }, []);

    return (
        <View style={styles.container}>
            <Text style={styles.text}>SyndicPro</Text>
            <Text style={styles.subText}>Manage Your Portfolio with Confidence</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Theme.colors.primary, justifyContent: 'center', alignItems: 'center' },
    text: { color: 'white', fontSize: 40, fontWeight: 'bold' },
    subText: { color: 'white', fontSize: 16, marginTop: 10, opacity: 0.8 },
});
