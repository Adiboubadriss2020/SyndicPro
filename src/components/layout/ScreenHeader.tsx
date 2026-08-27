import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle, StyleProp, TextStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useResponsive } from '../../hooks/useResponsive';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  /** Force centered title (default: left-aligned for long titles) */
  centerTitle?: boolean;
  left?: React.ReactNode;
  right?: React.ReactNode;
  /** Extra content below the title row (filters, search, metrics) */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
  compact?: boolean;
};

/**
 * App-wide header. Clean row: back | title | actions.
 * On desktop, right side grows so search fields have room.
 */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  centerTitle = false,
  left,
  right,
  children,
  style,
  titleStyle,
  subtitleStyle,
  compact = false,
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const { isMobile } = useResponsive();
  const showBack = !!onBack;

  const leftContent =
    left != null ? (
      left
    ) : showBack ? (
      <TouchableOpacity
        onPress={onBack}
        style={styles.backBtn}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <MaterialCommunityIcons name="arrow-left" size={22} color="white" />
      </TouchableOpacity>
    ) : isMobile ? (
      <View style={styles.sidePlaceholder} />
    ) : null;

  return (
    <LinearGradient
      colors={Colors.gradients.primary as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.gradient,
        !isMobile && styles.gradientDesktop,
        {
          paddingTop: Math.max(insets.top, 8) + (compact ? 4 : 8),
          paddingBottom: children ? 12 : compact ? 12 : 16,
        },
        style,
      ]}
    >
      <View style={[styles.row, compact && styles.rowCompact]}>
        <View style={[styles.side, styles.sideLeft, !isMobile && styles.sideLeftDesktop]}>
          {leftContent}
        </View>

        <View
          style={[
            styles.titleBlock,
            !isMobile && styles.titleBlockDesktop,
            centerTitle && styles.titleCentered,
          ]}
        >
          <Text
            style={[
              styles.title,
              isMobile ? styles.titleMobile : styles.titleDesktop,
              centerTitle && styles.titleCenterText,
              titleStyle,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {!!subtitle && (
            <Text
              style={[
                styles.subtitle,
                isMobile ? styles.subtitleMobile : styles.subtitleDesktop,
                centerTitle && styles.titleCenterText,
                subtitleStyle,
              ]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          )}
        </View>

        <View
          style={[
            styles.side,
            styles.sideRight,
            isMobile ? styles.sideRightMobile : styles.sideRightDesktop,
          ]}
        >
          {right != null ? right : isMobile ? <View style={styles.sidePlaceholder} /> : null}
        </View>
      </View>

      {children ? (
        <View style={[styles.children, isMobile && styles.childrenMobile]}>
          {children}
        </View>
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    width: '100%',
    paddingHorizontal: 14,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    zIndex: 10,
    overflow: 'visible',
  },
  gradientDesktop: {
    paddingHorizontal: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 12,
    overflow: 'visible',
  },
  rowCompact: {
    minHeight: 40,
  },
  side: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideLeft: {
    justifyContent: 'flex-start',
    minWidth: 40,
    flexShrink: 0,
  },
  sideLeftDesktop: {
    minWidth: 0,
  },
  sideRight: {
    justifyContent: 'flex-end',
    overflow: 'visible',
  },
  sideRightMobile: {
    minWidth: 44,
    flexShrink: 0,
  },
  /** Let PC actions + search consume remaining width */
  sideRightDesktop: {
    flex: 1,
    minWidth: 280,
    maxWidth: '100%',
  },
  sidePlaceholder: {
    width: 40,
    height: 40,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  /** On PC title stays compact so search has space, but wide enough for greeting + name */
  titleBlockDesktop: {
    flexGrow: 0,
    flexShrink: 0,
    maxWidth: 360,
    minWidth: 160,
  },
  titleCentered: {
    alignItems: 'center',
  },
  title: {
    color: 'white',
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  titleMobile: {
    fontSize: 17,
    lineHeight: 21,
  },
  titleDesktop: {
    fontSize: 19,
    lineHeight: 23,
  },
  titleCenterText: {
    textAlign: 'center',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.85)',
    marginTop: 1,
    fontWeight: '500',
  },
  subtitleMobile: {
    fontSize: 11,
    lineHeight: 14,
  },
  subtitleDesktop: {
    fontSize: 12,
    lineHeight: 15,
  },
  children: {
    marginTop: 10,
    overflow: 'visible',
  },
  childrenMobile: {
    alignItems: 'center',
  },
});
