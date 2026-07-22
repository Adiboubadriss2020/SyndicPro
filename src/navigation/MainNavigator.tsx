import React, { useState, useCallback } from "react";
import { View, StyleSheet } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { DashboardScreen } from "../screens/dashboard/DashboardScreen";
import { FinancialScreen } from "../screens/financial/FinancialScreen";
import { ResidenceListScreen } from "../screens/residences/ResidenceListScreen";
import { ResidenceDetailScreen } from "../screens/residences/ResidenceDetailScreen";
import { BuildingsListScreen } from "../screens/buildings/BuildingsListScreen";
import { IncidentsListScreen } from "../screens/incidents/IncidentsListScreen";
import { SettingsScreen } from "../screens/settings/SettingsScreen";
import { ProfileScreen } from "../screens/settings/ProfileScreen";
import { DataManagementScreen } from "../screens/settings/DataManagementScreen";
import { ExcelGuideScreen } from "../screens/settings/ExcelGuideScreen";
import { WhatsAppSettingsScreen } from "../screens/settings/WhatsAppSettingsScreen";
import { WhatsAppSendTest } from "../screens/settings/WhatsAppSendTest";
import { NotificationHistoryScreen } from "../screens/dashboard/NotificationHistoryScreen";
import { Colors } from "../constants/Colors";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import i18n from "../i18n";
import { ChatBot } from "../components/ChatBot";

import { ApartmentListScreen } from "../screens/apartments/ApartmentListScreen";
import { ApartmentDetailScreen } from "../screens/apartments/ApartmentDetailScreen";
import { BuildingDetailScreen } from "../screens/buildings/BuildingDetailScreen";

import { ServiceManagementScreen } from "../screens/services/ServiceManagementScreen";
import { BuildingPaymentScreen } from "../screens/payments/BuildingPaymentScreen";

import { useResponsive } from "../hooks/useResponsive";
import { Sidebar } from "../components/layout/Sidebar";
import { navigationRef } from "./RootNavigator";
import { CommonActions } from "@react-navigation/native";
import { useData } from "../context/DataContext";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const DashboardNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DashboardMain" component={DashboardScreen} />
      <Stack.Screen name="NotificationHistory" component={NotificationHistoryScreen} />
    </Stack.Navigator>
  );
};

const PropertiesNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ResidenceList" component={ResidenceListScreen} />
      <Stack.Screen name="ResidenceDetail" component={ResidenceDetailScreen} />
      <Stack.Screen name="Buildings" component={BuildingsListScreen} />
      <Stack.Screen name="BuildingDetail" component={BuildingDetailScreen} />
      <Stack.Screen
        name="BuildingPaymentScreen"
        component={BuildingPaymentScreen}
      />
      <Stack.Screen name="Apartments" component={ApartmentListScreen} />
      <Stack.Screen name="ApartmentDetail" component={ApartmentDetailScreen} />
      <Stack.Screen name="Services" component={ServiceManagementScreen} />
    </Stack.Navigator>
  );
};

const SettingsNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainSettings" component={SettingsScreen} />
      <Stack.Screen name="DataManagement" component={DataManagementScreen} />
      <Stack.Screen name="ExcelGuide" component={ExcelGuideScreen} />
      <Stack.Screen name="WhatsAppSettings" component={WhatsAppSettingsScreen} />
      <Stack.Screen name="WhatsAppSendTest" component={WhatsAppSendTest} />
    </Stack.Navigator>
  );
};

export const MainNavigator = () => {
  const { isMobile } = useResponsive();
  const { language } = useData(); // Consume language to force re-render
  const [activeTab, setActiveTab] = useState("Dashboard");

  const handleStateChange = useCallback((e: any) => {
    const state = e.data.state;
    if (state) {
      // Helper function to find the leaf route name
      const getLeafRouteName = (navState: any): string => {
        const route = navState.routes[navState.index];
        if (route.state) {
          return getLeafRouteName(route.state);
        }
        return route.name;
      };

      const leafName = getLeafRouteName(state);
      console.log(`Active leaf route: ${leafName}`);
      setActiveTab(leafName);
    }
  }, []);

  return (
    <View style={styles.desktopContainer}>
      {!isMobile && (
        <Sidebar
          activeRoute={activeTab}
          onNavigate={(route, params) => {
            console.log(`Sidebar dispatching navigation to: ${route}`, params);
            navigationRef.dispatch(
              CommonActions.navigate({
                name: route,
                params: params,
              })
            );
          }}
        />
      )}
      <View style={{ flex: 1 }}>
        <Tab.Navigator
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: "white",
            tabBarInactiveTintColor: "rgba(255,255,255,0.7)",
            tabBarStyle: isMobile ? {
              borderTopLeftRadius: 25,
              borderTopRightRadius: 25,
              height: 70,
              paddingBottom: 15,
              position: "absolute",
              backgroundColor: Colors.primary,
              borderTopWidth: 0,
              elevation: 10,
              shadowColor: Colors.primary,
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.3,
              shadowRadius: 10,
            } : { display: 'none' },
          }}
          screenListeners={{
            state: handleStateChange
          }}
        >
          <Tab.Screen
            name="Dashboard"
            component={DashboardNavigator}
            options={{
              tabBarLabel: i18n.t("nav.dashboard"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="view-dashboard" color={color} size={size} />
              ),
            }}
          />
          <Tab.Screen
            name="Properties"
            component={PropertiesNavigator}
            options={{
              tabBarLabel: i18n.t("nav.properties"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="office-building" color={color} size={size} />
              ),
            }}
          />
          <Tab.Screen
            name="Financial"
            component={FinancialScreen}
            options={{
              tabBarLabel: i18n.t("nav.financial"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="finance" color={color} size={size} />
              ),
            }}
          />
          <Tab.Screen
            name="Expenses"
            component={IncidentsListScreen}
            options={{
              tabBarLabel: i18n.t("nav.incidents"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="receipt" color={color} size={size} />
              ),
            }}
          />
          <Tab.Screen
            name="PaymentManagement"
            component={PropertiesNavigator}
            listeners={({ route }) => ({
              tabPress: (e) => {
                e.preventDefault();
                navigationRef.dispatch(
                  CommonActions.navigate({
                    name: 'Properties',
                    params: { screen: 'BuildingPaymentScreen' }
                  })
                );
              },
            })}
            options={({ route }) => {
              const routeName = getFocusedRouteNameFromRoute(route);
              const isPaymentScreen = routeName === 'BuildingPaymentScreen' || activeTab === 'BuildingPaymentScreen';

              return {
                tabBarLabel: i18n.t("financial.payments"),
                tabBarIcon: ({ color, size, focused }) => (
                  <MaterialCommunityIcons
                    name="cash-multiple"
                    color={isPaymentScreen ? "white" : color}
                    size={size}
                  />
                ),
                tabBarActiveTintColor: isPaymentScreen ? "white" : undefined,
              };
            }}
          />
          <Tab.Screen
            name="Profile"
            component={ProfileScreen}
            options={{
              tabBarLabel: i18n.t("settings.profile"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="account-circle" color={color} size={size} />
              ),
            }}
          />
          <Tab.Screen
            name="Settings"
            component={SettingsNavigator}
            options={{
              tabBarButton: () => null, // hidden from tab bar
              tabBarLabel: i18n.t("nav.settings") || "Paramètres",
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="cog" color={color} size={size} />
              ),
            }}
          />
        </Tab.Navigator>

        {/* ChatBot Overlay */}
        {/* <ChatBot /> */}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  desktopContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
  },
  sidebarContainer: {
    width: 250,
    backgroundColor: Colors.primary,
    zIndex: 10,
  },
  contentContainer: {
    flex: 1,
    position: 'relative',
  }
});
