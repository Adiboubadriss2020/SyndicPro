import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, Text as RNText } from 'react-native';
import { Menu, Badge, Divider } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { useLanguage } from '../../context/LanguageContext';
import i18n from '../../i18n';

import { useAuth } from '../../context/AuthContext';

export type HeaderMenuItem = {
  id: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  onPress: () => void;
  badge?: number;
  danger?: boolean;
  hidden?: boolean;
};

type HeaderActionsMenuProps = {
  items?: HeaderMenuItem[];
  includeLanguage?: boolean;
  badgeCount?: number;
};

const LANGUAGES = [
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'ma', label: 'الدارجة', flag: '🇲🇦' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
] as const;

/** i18n-js returns a long "[missing ...]" string - treat as failure. */
function t(key: string, fallback: string): string {
  const value = i18n.t(key);
  if (
    value == null ||
    value === key ||
    (typeof value === 'string' && value.includes('missing')) ||
    (typeof value === 'string' && value.includes('translation'))
  ) {
    return fallback;
  }
  return String(value);
}

/**
 * Single hamburger control for mobile headers.
 */
export function HeaderActionsMenu({
  items = [],
  includeLanguage = true,
  badgeCount = 0,
}: HeaderActionsMenuProps) {
  const [visible, setVisible] = useState(false);
  const { user } = useAuth();
  const { setAppLanguage } = useData();
  const { language, changeLanguage } = useLanguage();

  const switchLanguage = async (code: string) => {
    await changeLanguage(code, user?.uid);
    await setAppLanguage(code);
    setVisible(false);
  };

  const visibleItems = items.filter((i) => !i.hidden);

  return (
    <Menu
      visible={visible}
      onDismiss={() => setVisible(false)}
      anchor={
        <TouchableOpacity
          style={styles.anchor}
          onPress={() => setVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={t('common.menu', 'Menu')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MaterialCommunityIcons name="menu" size={22} color="white" />
          {badgeCount > 0 ? (
            <Badge size={16} style={styles.badge}>
              {badgeCount > 9 ? '9+' : badgeCount}
            </Badge>
          ) : null}
        </TouchableOpacity>
      }
      contentStyle={styles.menuContent}
      anchorPosition="bottom"
    >
      {includeLanguage && (
        <>
          <RNText style={styles.sectionLabel}>{t('settings.language', 'Langue')}</RNText>
          {LANGUAGES.map((lang) => (
            <Menu.Item
              key={lang.code}
              onPress={() => switchLanguage(lang.code)}
              title={`${lang.flag}  ${lang.label}`}
              trailingIcon={language === lang.code ? 'check' : undefined}
              titleStyle={language === lang.code ? styles.activeLang : undefined}
            />
          ))}
          {visibleItems.length > 0 ? <Divider style={styles.divider} /> : null}
        </>
      )}
      {visibleItems.map((item) => {
        // Sanitize label if a caller passed a raw missing-key string
        const label =
          typeof item.label === 'string' &&
          (item.label.includes('missing') || item.label.includes('translation'))
            ? item.id
            : item.label;

        return (
          <Menu.Item
            key={item.id}
            leadingIcon={item.icon}
            onPress={() => {
              setVisible(false);
              setTimeout(() => item.onPress(), 50);
            }}
            title={
              item.badge && item.badge > 0
                ? `${label} (${item.badge})`
                : label
            }
            titleStyle={item.danger ? styles.danger : undefined}
          />
        );
      })}
    </Menu>
  );
}

const styles = StyleSheet.create({
  anchor: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: Colors.error,
  },
  menuContent: {
    borderRadius: 14,
    backgroundColor: 'white',
    minWidth: 220,
    marginTop: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  divider: {
    marginVertical: 4,
  },
  activeLang: {
    color: Colors.primary,
    fontWeight: '700',
  },
  danger: {
    color: Colors.error,
  },
});
