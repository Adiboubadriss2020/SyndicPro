import React from 'react';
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

export default function App() {
  const [fontsLoaded] = useFonts({
    ...MaterialCommunityIcons.font,
  });

  if (!fontsLoaded) {
    return null; // Or a loading spinner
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
