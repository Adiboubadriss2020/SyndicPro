import React from 'react';
import { Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Provider as PaperProvider } from 'react-native-paper';
import { RootNavigator } from './src/navigation/RootNavigator';
import { Theme } from './src/constants/Theme';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DataProvider } from './src/context/DataContext';
import { LanguageProvider } from './src/context/LanguageContext';

import { AuthProvider } from './src/context/AuthContext';
import { GuideProvider } from './src/context/GuideContext';
import { AppGuide } from './src/components/AppGuide';

// Silence AbortError from browser extensions (frame_ant) / HMR - not app bugs
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const r: any = event.reason;
    if (
      r?.name === 'AbortError' ||
      r?.code === 20 ||
      /aborted a request|The user aborted/i.test(String(r?.message || r || ''))
    ) {
      event.preventDefault();
    }
  });
}

export default function App() {
  const [fontsLoaded] = useFonts({
    ...MaterialCommunityIcons.font,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AuthProvider>
          <GuideProvider>
            <DataProvider>
              <PaperProvider theme={Theme}>
                <RootNavigator />
                <AppGuide />
              </PaperProvider>
            </DataProvider>
          </GuideProvider>
        </AuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
