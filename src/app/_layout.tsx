import { Inter_400Regular, Inter_700Bold, useFonts as useInterFonts } from '@expo-google-fonts/inter';
import {
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts as usePoppinsFonts,
} from '@expo-google-fonts/poppins';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NetworkBanner } from '@/components/network';
import { ErrorNoticeProvider } from '@/context/ErrorNoticeContext';
import { NetworkProvider } from '@/context/NetworkContext';
import { LanguageProvider } from '@/i18n/LanguageContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [interLoaded] = useInterFonts({ Inter_400Regular, Inter_700Bold });
  const [poppinsLoaded] = usePoppinsFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  const ready = interLoaded && poppinsLoaded;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <LanguageProvider>
      <NetworkProvider>
        <ErrorNoticeProvider>
          <SafeAreaProvider>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <StatusBar hidden />
              <Stack screenOptions={{ headerShown: false }} />
              <NetworkBanner />
            </GestureHandlerRootView>
          </SafeAreaProvider>
        </ErrorNoticeProvider>
      </NetworkProvider>
    </LanguageProvider>
  );
}
