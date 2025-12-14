import { ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { ThemeProvider as ThemeContextProvider, useTheme } from '../utils/ThemeContext';
import 'react-native-url-polyfill/auto';
import { decode, encode } from 'base-64';
import Toast from 'react-native-toast-message';
import { View } from 'react-native'; // ✅ Needed to wrap components

if (!global.btoa) global.btoa = encode;
if (!global.atob) global.atob = decode;

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  if (!loaded) return null;

  return (
    <ThemeContextProvider>
      <ThemeConsumer />
    </ThemeContextProvider>
  );
}

function ThemeConsumer() {
  const { theme } = useTheme();

  return (
    <NavigationThemeProvider value={theme}>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(account)" />
          <Stack.Screen name="pond" />
          <Stack.Screen name="+not-found" />
        </Stack>
        <StatusBar style="auto" />
        <Toast />
      </View>
    </NavigationThemeProvider>
  );
}
