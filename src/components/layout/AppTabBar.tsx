import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import i18n from '../../i18n';

import { useLanguage } from '../../context/LanguageContext';

const HIDDEN_TABS = new Set(['Settings']);

/** i18n-js missing-key detection */
function t(key: string, fallback: string): string {
  const value = i18n.t(key);
  if (
    value == null ||
    value === key ||
    (typeof value === 'string' && (value.includes('missing') || value.includes('translation')))
  ) {
    return fallback;
  }
  return String(value);
}

/**
 * Custom bottom tab bar: equal-width slots, icon + label centered.
 */
export function AppTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 10 : 8);
  const visibleRoutes = state.routes.filter((route) => !HIDDEN_TABS.has(route.name));

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      {visibleRoutes.map((route) => {
        const { options } = descriptors[route.key];
        const routeIndex = state.routes.findIndex((r) => r.key === route.key);
        const focused = state.index === routeIndex;

        const color = focused
          ? (options.tabBarActiveTintColor as string) || 'white'
          : (options.tabBarInactiveTintColor as string) || 'rgba(255,255,255,0.7)';

        const shortLabel = shortTabLabel(route.name);

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const icon =
          options.tabBarIcon?.({ focused, color, size: 22 }) ??
          <MaterialCommunityIcons name="circle" size={22} color={color} />;

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={shortLabel}
            onPress={onPress}
            style={styles.item}
            activeOpacity={0.75}
          >
            <View style={styles.itemInner}>
              <View style={styles.iconWrap}>{icon}</View>
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {shortLabel}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function shortTabLabel(routeName: string): string {
  switch (routeName) {
    case 'Dashboard':
      return t('nav.homeShort', 'Accueil');
    case 'Properties':
      return t('nav.propertiesShort', 'Biens');
    case 'Financial':
      return t('nav.financial', 'Finances');
    case 'Expenses':
      return t('nav.incidents', 'Dépenses');
    case 'PaymentManagement':
      return t('nav.paymentsShort', 'Paiements');
    case 'Profile':
      return t('settings.profile', 'Profil');
    default:
      return routeName;
  }
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    backgroundColor: Colors.primary,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 8,
    paddingHorizontal: 2,
    minHeight: 62,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 12,
    borderTopWidth: 0,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
  },
  itemInner: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 2,
    gap: 3,
  },
  iconWrap: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
    width: '100%',
  },
});
