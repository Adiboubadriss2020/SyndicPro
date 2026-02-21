import { MD3LightTheme, configureFonts } from 'react-native-paper';
import { Colors } from './Colors';

export const Theme = {
    ...MD3LightTheme,
    colors: {
        ...MD3LightTheme.colors,
        primary: Colors.primary,
        onPrimary: '#FFFFFF',
        primaryContainer: Colors.primaryLight,
        onPrimaryContainer: '#FFFFFF',

        secondary: Colors.secondary,
        onSecondary: '#FFFFFF',
        secondaryContainer: Colors.secondaryLight,

        error: Colors.error,

        background: Colors.background,
        surface: Colors.surface,
        onSurface: Colors.textPrimary,
        onSurfaceVariant: Colors.textSecondary,

        outline: Colors.border,
        elevation: {
            level0: 'transparent',
            level1: '#FFFFFF',
            level2: '#F5F5F5',
            level3: '#EEEEEE',
            level4: '#E0E0E0',
            level5: '#BDBDBD',
        }
    },
    roundness: 12, // More rounded corners for modern feel
};
