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
import { MaterialIcons } from '@expo/vector-icons';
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
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

const { width, height } = Dimensions.get('window');
const PRIMARY = '#E8581A';
const LOGO_SIZE = 130;

// ── Steam wisp component ──
function SteamWisp({ delay, offsetX, duration, height: h = 60 }: {
  delay: number;
  offsetX: number;
  duration: number;
  height?: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = () => {
      anim.setValue(0);
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, { toValue: 1, duration, useNativeDriver: true }),
      ]).start(loop);
    };
    loop();
    return () => anim.stopAnimation();
  }, []);

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -h] });
  const translateX = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, offsetX * 0.6, offsetX] });
  const opacity    = anim.interpolate({ inputRange: [0, 0.15, 0.6, 1], outputRange: [0, 0.7, 0.55, 0] });
  const scaleX     = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.3, 0.8] });

  return (
    <Animated.View style={[styles.wisp, { transform: [{ translateY }, { translateX }, { scaleX }], opacity }]} />
  );
}

function AppSplash({ visible }: { visible: boolean }) {
  const fadeAnim     = useRef(new Animated.Value(1)).current;
  const logoScale    = useRef(new Animated.Value(0.5)).current;
  const logoOpacity  = useRef(new Animated.Value(0)).current;
  const pulseAnim    = useRef(new Animated.Value(1)).current;

  // Fork slides in from left
  const forkX        = useRef(new Animated.Value(-width * 0.55)).current;
  const forkOpacity  = useRef(new Animated.Value(0)).current;
  const forkRotate   = useRef(new Animated.Value(-15)).current;

  // Spoon slides in from right
  const spoonX       = useRef(new Animated.Value(width * 0.55)).current;
  const spoonOpacity = useRef(new Animated.Value(0)).current;
  const spoonRotate  = useRef(new Animated.Value(15)).current;

  const textOpacity  = useRef(new Animated.Value(0)).current;
  const dotsAnim     = useRef(new Animated.Value(0)).current;

  // Plate icon scale
  const plateScale   = useRef(new Animated.Value(0)).current;
  const plateOpacity = useRef(new Animated.Value(0)).current;

  const SPLASH_MIN_MS = 25_000;
  const [show, setShow] = useState(true);
  const [minTimeReady, setMinTimeReady] = useState(false);
  const [animReady, setAnimReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinTimeReady(true), SPLASH_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    // Sequence: logo pops in → utensils slide in → plate appears → text
    Animated.sequence([
      Animated.delay(180),
      // Logo pops in
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, useNativeDriver: true, tension: 65, friction: 7 }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]),
      Animated.delay(120),
      // Fork + spoon slide in simultaneously
      Animated.parallel([
        Animated.spring(forkX, { toValue: -90, useNativeDriver: true, tension: 50, friction: 9 }),
        Animated.timing(forkOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.spring(forkRotate, { toValue: -25, useNativeDriver: true, tension: 45, friction: 9 }),

        Animated.spring(spoonX, { toValue: 90, useNativeDriver: true, tension: 50, friction: 9 }),
        Animated.timing(spoonOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.spring(spoonRotate, { toValue: 25, useNativeDriver: true, tension: 45, friction: 9 }),
      ]),
      Animated.delay(80),
      // Plate + text come in
      Animated.parallel([
        Animated.spring(plateScale, { toValue: 1, useNativeDriver: true, tension: 60, friction: 8 }),
        Animated.timing(plateOpacity, { toValue: 0.18, duration: 350, useNativeDriver: true }),
        Animated.timing(textOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
    ]).start(() => {
      setAnimReady(true);
      // Gentle logo pulse
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.06, duration: 1100, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1.00, duration: 1100, useNativeDriver: true }),
        ])
      ).start();
      // Dots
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

  const forkDeg  = forkRotate.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] });
  const spoonDeg = spoonRotate.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] });

  return (
    <Animated.View style={[styles.splashContainer, { opacity: fadeAnim }]}>
      <View style={styles.splashBg} />

      {/* Subtle darker vignette at bottom */}
      <View style={styles.vignette} />

      {/* Large background plate icon — very subtle */}
      <Animated.View style={[styles.plateBg, { opacity: plateOpacity, transform: [{ scale: plateScale }] }]}>
        <MaterialIcons name="dinner-dining" size={width * 0.85} color="rgba(255,255,255,1)" />
      </Animated.View>

      {/* Steam wisps rising from just below/behind the logo */}
      {animReady && (
        <View style={styles.steamContainer}>
          <SteamWisp delay={0}    offsetX={-8}  duration={2400} height={70} />
          <SteamWisp delay={500}  offsetX={6}   duration={2800} height={80} />
          <SteamWisp delay={900}  offsetX={-5}  duration={2200} height={60} />
          <SteamWisp delay={1400} offsetX={10}  duration={2600} height={75} />
          <SteamWisp delay={200}  offsetX={-12} duration={3000} height={65} />
        </View>
      )}

      {/* Fork — left */}
      <Animated.View style={[styles.utensil, styles.utensilLeft, {
        opacity: forkOpacity,
        transform: [{ translateX: forkX }, { rotate: forkDeg }],
      }]}>
        <MaterialIcons name="restaurant" size={56} color="rgba(255,255,255,0.75)" />
      </Animated.View>

      {/* Spoon/knife — right */}
      <Animated.View style={[styles.utensil, styles.utensilRight, {
        opacity: spoonOpacity,
        transform: [{ translateX: spoonX }, { rotate: spoonDeg }],
      }]}>
        <MaterialIcons name="local-dining" size={56} color="rgba(255,255,255,0.75)" />
      </Animated.View>

      {/* Logo — center */}
      <Animated.View style={[styles.logoWrap, {
        opacity: logoOpacity,
        transform: [{ scale: Animated.multiply(logoScale, pulseAnim) }],
      }]}>
        <View style={styles.logoHalo} />
        <Image
          source={require('../assets/images/icon.png')}
          style={styles.logoImg}
          resizeMode="contain"
        />
      </Animated.View>

      {/* Brand text + dots */}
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
    if (session?.user?.id) registerPushToken(session.user.id);
  }, [session?.user?.id]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    notificationListener.current = Notifications.addNotificationReceivedListener(() => {
      Notifications.setBadgeCountAsync(0);
    });
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      Notifications.setBadgeCountAsync(0);
      const data = response.notification.request.content.data as { type?: string };
      if (data?.type === 'new_order') router.replace('/(tabs)');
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
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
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
    height: height * 0.3,
    backgroundColor: 'rgba(140,30,0,0.22)',
  },

  // Background plate icon (very subtle watermark)
  plateBg: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Steam wisps container — centered just below logo
  steamContainer: {
    position: 'absolute',
    top: height / 2 - LOGO_SIZE / 2 - 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
  },

  // Wisp: thin white vertical strip
  wisp: {
    width: 3,
    height: 55,
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: 4,
  },

  // Utensils
  utensil: {
    position: 'absolute',
  },
  utensilLeft: {
    top: height / 2 - 28,
  },
  utensilRight: {
    top: height / 2 - 28,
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
    width: LOGO_SIZE + 50,
    height: LOGO_SIZE + 50,
    borderRadius: (LOGO_SIZE + 50) / 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  logoImg: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 4,
  },

  // Text block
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
    fontSize: 13,
    fontWeight: '500',
    marginTop: 4,
    letterSpacing: 2,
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
