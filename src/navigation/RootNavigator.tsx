import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';
import { StatusBar } from 'expo-status-bar';

import { useAuth } from '../context/AuthContext';
import { View, ActivityIndicator } from 'react-native';
import { Colors } from '../constants/Colors';

import { CompleteProfileScreen } from '../screens/auth/CompleteProfileScreen';

const Stack = createNativeStackNavigator();

export const navigationRef = createNavigationContainerRef<any>();

export const RootNavigator = () => {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F7F9FC' }}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    // Determine if profile is complete (for now, just check if displayName exists)
    const isProfileComplete = !!user?.displayName;

    return (
        <NavigationContainer ref={navigationRef}>
            <StatusBar style='auto' />
            <Stack.Navigator screenOptions={{ headerShown: false }}>
                {!user ? (
                    <Stack.Screen name="Auth" component={AuthNavigator} />
                ) : !isProfileComplete ? (
                    <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
                ) : (
                    <Stack.Screen name="Main" component={MainNavigator} />
                )}
            </Stack.Navigator>
        </NavigationContainer>
    );
};
