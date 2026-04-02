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

const PRIMARY = '#E8581A';

export interface OrderToastHandle {
  show: (orderId: string, itemCount: number, firstItemName?: string) => void;
}

interface ToastData {
  orderId: string;
  itemCount: number;
  firstItemName?: string;
  key: number;
}

export const OrderToast = forwardRef<OrderToastHandle>((_, ref) => {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-140)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;
  const [toast, setToast] = useState<ToastData | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(translateY, { toValue: -140, duration: 320, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 320, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 0.94, duration: 320, useNativeDriver: true }),
    ]).start(() => setToast(null));
  };

  const show = (orderId: string, itemCount: number, firstItemName?: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    translateY.setValue(-140);
    opacity.setValue(0);
    scale.setValue(0.94);
    setToast({ orderId, itemCount, firstItemName, key: Date.now() });
  };

  useImperativeHandle(ref, () => ({ show }));

  useEffect(() => {
    if (!toast) return;
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 10,
        speed: 16,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        bounciness: 8,
        speed: 14,
      }),
    ]).start();
    timerRef.current = setTimeout(dismiss, 6000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [toast?.key]);

  if (!toast) return null;

  const orderCode = toast.orderId.slice(0, 8).toUpperCase();
  const detailLine = toast.firstItemName
    ? `${toast.firstItemName}${toast.itemCount > 1 ? ` +${toast.itemCount - 1} item${toast.itemCount - 1 !== 1 ? 's' : ''}` : ''}`
    : `${toast.itemCount} item${toast.itemCount !== 1 ? 's' : ''}`;

  return (
    <Animated.View
      style={[
        styles.container,
        { top: insets.top + 10, transform: [{ translateY }, { scale }], opacity },
      ]}
    >
      {/* Left accent bar */}
      <View style={styles.accentBar} />

      {/* Icon */}
      <View style={styles.iconWrap}>
        <MaterialIcons name="restaurant" size={20} color={PRIMARY} />
      </View>

      {/* Text */}
      <View style={styles.textWrap}>
        <View style={styles.topRow}>
          <Text style={styles.label}>Novo Pedido</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>#{orderCode}</Text>
          </View>
        </View>
        <Text style={styles.detail} numberOfLines={1}>{detailLine}</Text>
      </View>

      {/* Close */}
      <Pressable onPress={dismiss} style={styles.closeBtn} hitSlop={12}>
        <MaterialIcons name="close" size={15} color="#999" />
      </Pressable>
    </Animated.View>
  );
});

OrderToast.displayName = 'OrderToast';

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingRight: Spacing.md,
    paddingLeft: 0,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 14,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    overflow: 'hidden',
  },
  accentBar: {
    width: 4,
    alignSelf: 'stretch',
    backgroundColor: PRIMARY,
    borderTopLeftRadius: 18,
    borderBottomLeftRadius: 18,
    marginRight: 4,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: PRIMARY + '15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1, gap: 3 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    color: '#1A1A1A',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.1,
  },
  badge: {
    backgroundColor: PRIMARY + '18',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: PRIMARY + '30',
  },
  badgeText: {
    color: PRIMARY,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  detail: {
    color: '#666',
    fontSize: 12,
    fontWeight: '500',
  },
  closeBtn: {
    padding: 4,
  },
});
