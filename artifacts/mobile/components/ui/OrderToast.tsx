import React, { useEffect, useRef, useImperativeHandle, forwardRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Radius, FontSize, FontWeight, Spacing } from '../../constants/theme';

export interface OrderToastHandle {
  show: (orderId: string, total: number) => void;
}

interface ToastData {
  orderId: string;
  total: number;
  key: number;
}

export const OrderToast = forwardRef<OrderToastHandle>((_, ref) => {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const [toast, setToast] = useState<ToastData | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(translateY, { toValue: -120, duration: 280, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(() => setToast(null));
  };

  const show = (orderId: string, total: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    translateY.setValue(-120);
    opacity.setValue(0);
    setToast({ orderId, total, key: Date.now() });
  };

  useImperativeHandle(ref, () => ({ show }));

  useEffect(() => {
    if (!toast) return;
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 8,
        speed: 14,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
    timerRef.current = setTimeout(dismiss, 5000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [toast?.key]);

  if (!toast) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        { top: insets.top + 12, transform: [{ translateY }], opacity },
      ]}
    >
      <View style={styles.iconWrap}>
        <MaterialIcons name="shopping-bag" size={22} color="#FFFFFF" />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.label}>Novo Pedido</Text>
        <Text style={styles.orderId}>
          #{toast.orderId.slice(0, 8).toUpperCase()}
          {'  ·  '}
          R$ {Number(toast.total).toFixed(2)}
        </Text>
      </View>
      <Pressable onPress={dismiss} style={styles.closeBtn} hitSlop={10}>
        <MaterialIcons name="close" size={16} color="rgba(255,255,255,0.7)" />
      </Pressable>
    </Animated.View>
  );
});

OrderToast.displayName = 'OrderToast';

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A8A2E',
    borderRadius: Radius.xl,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 12,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1 },
  label: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.2,
  },
  orderId: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
});
