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

const LOGO_SIZE = 130;
const RING_BASE = LOGO_SIZE + 20;

function AppSplash({ visible }: { visible: boolean }) {
  const fadeAnim      = useRef(new Animated.Value(1)).current;
  const logoScale     = useRef(new Animated.Value(0.5)).current;
  const logoOpacity   = useRef(new Animated.Value(0)).current;
  const pulseAnim     = useRef(new Animated.Value(1)).current;

  const ring1Opacity  = useRef(new Animated.Value(0)).current;
  const ring1Scale    = useRef(new Animated.Value(0.4)).current;
  const ring2Opacity  = useRef(new Animated.Value(0)).current;
  const ring2Scale    = useRef(new Animated.Value(0.4)).current;
  const ring3Opacity  = useRef(new Animated.Value(0)).current;
  const ring3Scale    = useRef(new Animated.Value(0.4)).current;

  const shineRotate   = useRef(new Animated.Value(0)).current;
  const shine2Rotate  = useRef(new Animated.Value(0.33)).current;

  const textOpacity   = useRef(new Animated.Value(0)).current;
  const dotsAnim      = useRef(new Animated.Value(0)).current;

  const SPLASH_MIN_MS = 25_000;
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
        Animated.spring(logoScale, { toValue: 1, useNativeDriver: true, tension: 55, friction: 7 }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
      Animated.delay(150),
      Animated.parallel([
        Animated.timing(ring1Opacity, { toValue: 0.5, duration: 350, useNativeDriver: true }),
        Animated.spring(ring1Scale, { toValue: 1.3, useNativeDriver: true, tension: 28, friction: 10 }),
      ]),
      Animated.parallel([
        Animated.timing(ring2Opacity, { toValue: 0.3, duration: 350, useNativeDriver: true }),
        Animated.spring(ring2Scale, { toValue: 2.0, useNativeDriver: true, tension: 18, friction: 10 }),
        Animated.timing(ring3Opacity, { toValue: 0.15, duration: 500, useNativeDriver: true }),
        Animated.spring(ring3Scale, { toValue: 3.0, useNativeDriver: true, tension: 12, friction: 10 }),
        Animated.timing(textOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    ]).start(() => {
      // Gentle logo pulse
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.07, duration: 1100, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1.00, duration: 1100, useNativeDriver: true }),
        ])
      ).start();

      // Rotating shimmer beams
      Animated.loop(
        Animated.timing(shineRotate, { toValue: 1, duration: 9000, useNativeDriver: true })
      ).start();
      Animated.loop(
        Animated.timing(shine2Rotate, { toValue: 1.33, duration: 9000, useNativeDriver: true })
      ).start();

      // Loading dots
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

  const rotateDeg = shineRotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const rotate2Deg = shine2Rotate.interpolate({ inputRange: [0, 1.33], outputRange: ['120deg', '480deg'] });

  return (
    <Animated.View style={[styles.splashContainer, { opacity: fadeAnim }]}>
      {/* Orange full background */}
      <View style={styles.splashBg} />

      {/* Subtle vignette bottom */}
      <View style={styles.vignette} />

      {/* Expanding rings */}
      <Animated.View style={[styles.ring3, { opacity: ring3Opacity, transform: [{ scale: ring3Scale }] }]} />
      <Animated.View style={[styles.ring2, { opacity: ring2Opacity, transform: [{ scale: ring2Scale }] }]} />
      <Animated.View style={[styles.ring1, { opacity: ring1Opacity, transform: [{ scale: ring1Scale }] }]} />

      {/* Rotating shimmer beams */}
      <Animated.View style={[styles.shineBeam, { transform: [{ rotate: rotateDeg }] }]} />
      <Animated.View style={[styles.shineBeam2, { transform: [{ rotate: rotate2Deg }] }]} />

      {/* Logo — directly on orange, no white box */}
      <Animated.View style={[
        styles.logoWrap,
        { opacity: logoOpacity, transform: [{ scale: Animated.multiply(logoScale, pulseAnim) }] }
      ]}>
        {/* Soft glow halo */}
        <View style={styles.logoHalo} />
        <Image
          source={require('../assets/images/icon.png')}
          style={styles.logoImg}
          resizeMode="contain"
        />
      </Animated.View>

      {/* Text + dots */}
      <Animated.View style={[styles.textBlock, { opacity: textOpacity }]}>
        <Text style={styles.splashTitle}>UP Empresas</Text>
        <Text style={styles.splashSubtitle}>Painel do Restaurante</Text>
        <DotsLoader dotsAnim={dotsAnim} />
      </Animated.View>
    </Animated.View>
  );
}

function DotsLoader({ dotsAnim }: { dotsAnim: Animated.Value }) {
  const dot1 = dotsAnim.interpolate({ inputRange: [0, 0.2, 0.4, 1],      outputRange: [0.3, 1, 0.3, 0.3] });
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

    notificationListener.current = Notifications.addNotificationReceivedListener(() => {});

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

    const inTabs    = segments[0] === '(tabs)';
    const inAuth    = segments[0] === 'login' || segments[0] === 'register';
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
  vignette: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: height * 0.35,
    backgroundColor: 'rgba(150,35,0,0.25)',
  },

  // Rings
  ring1: {
    position: 'absolute',
    width: RING_BASE,
    height: RING_BASE,
    borderRadius: RING_BASE / 2,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  ring2: {
    position: 'absolute',
    width: RING_BASE,
    height: RING_BASE,
    borderRadius: RING_BASE / 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  ring3: {
    position: 'absolute',
    width: RING_BASE,
    height: RING_BASE,
    borderRadius: RING_BASE / 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },

  // Shimmer beams — thin rotating bars crossing through center
  shineBeam: {
    position: 'absolute',
    width: 1.5,
    height: height * 0.85,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 2,
  },
  shineBeam2: {
    position: 'absolute',
    width: 1.5,
    height: height * 0.85,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 2,
  },

  // Logo
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 48,
    width: LOGO_SIZE,
    height: LOGO_SIZE,
  },
  logoHalo: {
    position: 'absolute',
    width: LOGO_SIZE + 48,
    height: LOGO_SIZE + 48,
    borderRadius: (LOGO_SIZE + 48) / 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  logoImg: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 4,
  },

  // Text
  textBlock: {
    position: 'absolute',
    bottom: height * 0.18,
    alignItems: 'center',
  },
  splashTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    textShadowColor: 'rgba(0,0,0,0.2)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  splashSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    fontWeight: '500',
    marginTop: 4,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 28,
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
});
