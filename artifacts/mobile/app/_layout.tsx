import React, { useEffect, useRef, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth, isRestaurantApproved } from '../contexts/AuthContext';
import { StatusBar } from 'expo-status-bar';
import { registerPushToken } from '../services/pushTokenService';
import * as Notifications from 'expo-notifications';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  Platform,
  Animated,
  View,
  Text,
  StyleSheet,
  Dimensions,
  Image,
} from 'react-native';

SplashScreen.preventAutoHideAsync();

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

const { width, height } = Dimensions.get('window');
const PRIMARY = '#E8581A';
const PRIMARY_DARK = '#BF3E0A';

function AppSplash({ visible }: { visible: boolean }) {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.7)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const ring1Opacity = useRef(new Animated.Value(0)).current;
  const ring1Scale = useRef(new Animated.Value(0.5)).current;
  const ring2Opacity = useRef(new Animated.Value(0)).current;
  const ring2Scale = useRef(new Animated.Value(0.5)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const dotsAnim = useRef(new Animated.Value(0)).current;

  const SPLASH_MIN_MS = 25_000; // 25 segundos mínimos de exibição
  const [show, setShow] = useState(true);
  const [minTimeReady, setMinTimeReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinTimeReady(true), SPLASH_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    Animated.sequence([
      Animated.delay(200),
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, useNativeDriver: true, tension: 60, friction: 8 }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
      Animated.delay(200),
      Animated.parallel([
        Animated.timing(ring1Opacity, { toValue: 0.3, duration: 400, useNativeDriver: true }),
        Animated.spring(ring1Scale, { toValue: 1.6, useNativeDriver: true, tension: 30, friction: 10 }),
      ]),
      Animated.parallel([
        Animated.timing(ring2Opacity, { toValue: 0.15, duration: 400, useNativeDriver: true }),
        Animated.spring(ring2Scale, { toValue: 2.4, useNativeDriver: true, tension: 20, friction: 10 }),
        Animated.timing(textOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    ]).start(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.06, duration: 900, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      ).start();
      Animated.loop(
        Animated.timing(dotsAnim, { toValue: 1, duration: 1200, useNativeDriver: false })
      ).start();
    });
  }, []);

  useEffect(() => {
    if (!visible && minTimeReady) {
      Animated.timing(fadeAnim, { toValue: 0, duration: 700, useNativeDriver: true }).start(() => {
        setShow(false);
      });
    }
  }, [visible, minTimeReady]);

  if (!show) return null;

  return (
    <Animated.View style={[styles.splashContainer, { opacity: fadeAnim }]}>
      <View style={styles.splashBg} />

      <Animated.View style={[styles.ring2, { opacity: ring2Opacity, transform: [{ scale: ring2Scale }] }]} />
      <Animated.View style={[styles.ring1, { opacity: ring1Opacity, transform: [{ scale: ring1Scale }] }]} />

      <Animated.View style={[styles.logoWrap, { opacity: logoOpacity, transform: [{ scale: Animated.multiply(logoScale, pulseAnim) }] }]}>
        <View style={styles.logoShadow}>
          <Image
            source={require('../assets/images/icon.png')}
            style={styles.logoImg}
            resizeMode="contain"
          />
        </View>
      </Animated.View>

      <Animated.View style={[styles.textBlock, { opacity: textOpacity }]}>
        <Text style={styles.splashTitle}>UP Empresas</Text>
        <Text style={styles.splashSubtitle}>Painel do Restaurante</Text>
        <DotsLoader dotsAnim={dotsAnim} />
      </Animated.View>
    </Animated.View>
  );
}

function DotsLoader({ dotsAnim }: { dotsAnim: Animated.Value }) {
  const dot1 = dotsAnim.interpolate({ inputRange: [0, 0.2, 0.4, 1], outputRange: [0.3, 1, 0.3, 0.3] });
  const dot2 = dotsAnim.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 1], outputRange: [0.3, 0.3, 1, 0.3, 0.3] });
  const dot3 = dotsAnim.interpolate({ inputRange: [0, 0.4, 0.6, 0.8, 1], outputRange: [0.3, 0.3, 0.3, 1, 0.3] });
  return (
    <View style={styles.dotsRow}>
      {[dot1, dot2, dot3].map((opacity, i) => (
        <Animated.View key={i} style={[styles.dot, { opacity }]} />
      ))}
    </View>
  );
}

function RootNavigator() {
  const { session, profile, restaurant, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    if (session?.user?.id) {
      registerPushToken(session.user.id);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    notificationListener.current = Notifications.addNotificationReceivedListener(() => {
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { type?: string };
      if (data?.type === 'new_order') {
        router.push('/(tabs)');
      }
    });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

  useEffect(() => {
    if (loading) return;

    const inTabs = segments[0] === '(tabs)';
    const inAuth = segments[0] === 'login' || segments[0] === 'register';
    const inPending = segments[0] === 'pending';

    if (!session) {
      if (!inAuth) router.replace('/login');
    } else if (isRestaurantApproved(restaurant)) {
      if (!inTabs) router.replace('/(tabs)');
    } else {
      if (!inPending) router.replace('/pending');
    }
  }, [loading, session, profile, restaurant]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="pending" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      <AppSplash visible={loading} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const LOGO_SIZE = 120;
const RING_SIZE = LOGO_SIZE + 40;

const styles = StyleSheet.create({
  splashContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  splashBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: PRIMARY,
  },
  ring1: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: 'transparent',
  },
  ring2: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: 'transparent',
  },
  logoWrap: {
    marginBottom: 40,
  },
  logoShadow: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 20,
  },
  logoImg: {
    width: LOGO_SIZE - 16,
    height: LOGO_SIZE - 16,
    borderRadius: 24,
  },
  textBlock: {
    position: 'absolute',
    bottom: height * 0.2,
    alignItems: 'center',
  },
  splashTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  splashSubtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 14,
    fontWeight: '500',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 24,
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
});
