import React, { forwardRef, useImperativeHandle, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  Dimensions,
  Modal,
  Image,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { DrawerMenuHandle } from './drawerMenuRef';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.78, 300);

const C = {
  bg: '#FFFFFF',
  primary: '#E8581A',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  border: '#F0F0F0',
  surface: '#F8F8F8',
  active: '#FFF3EE',
};

interface NavItem {
  label: string;
  icon: string;
  route: string;
  tab: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Pedidos',    icon: 'receipt-long',    route: '/(tabs)/',         tab: 'index' },
  { label: 'Cardápio',   icon: 'restaurant-menu', route: '/(tabs)/products', tab: 'products' },
  { label: 'Stories',    icon: 'auto-stories',    route: '/(tabs)/stories',  tab: 'stories' },
  { label: 'Financeiro', icon: 'bar-chart',       route: '/(tabs)/reports',  tab: 'reports' },
  { label: 'Perfil',     icon: 'store',           route: '/(tabs)/profile',  tab: 'profile' },
];

const DrawerMenu = forwardRef<DrawerMenuHandle>((_, ref) => {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(DRAWER_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;
  const { profile, restaurant } = useAuth();
  const pathname = usePathname();

  const open = useCallback(() => {
    setVisible(true);
    Animated.parallel([
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 150 }),
      Animated.timing(overlayAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [slideAnim, overlayAnim]);

  const close = useCallback(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: DRAWER_WIDTH, duration: 220, useNativeDriver: true }),
      Animated.timing(overlayAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => setVisible(false));
  }, [slideAnim, overlayAnim]);

  useImperativeHandle(ref, () => ({ open, close }), [open, close]);

  const navigate = (item: NavItem) => {
    close();
    setTimeout(() => router.push(item.route as any), 80);
  };

  const isActive = (item: NavItem) => {
    if (item.tab === 'index') return pathname === '/' || pathname === '/(tabs)/';
    return pathname.includes(item.tab);
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={close}>
      {/* Overlay */}
      <Animated.View style={[styles.overlay, { opacity: overlayAnim }]}>
        <Pressable style={StyleSheet.absoluteFillObject} onPress={close} />
      </Animated.View>

      {/* Drawer panel — slides from the RIGHT */}
      <Animated.View
        style={[
          styles.drawer,
          { paddingTop: insets.top, transform: [{ translateX: slideAnim }] },
        ]}
      >
        {/* Header */}
        <View style={styles.drawerHeader}>
          <Pressable onPress={close} hitSlop={12} style={styles.closeBtn}>
            <MaterialIcons name="close" size={22} color={C.textSecondary} />
          </Pressable>

          {restaurant?.banner_url ? (
            <Image
              source={{ uri: restaurant.banner_url }}
              style={styles.restaurantLogo}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.restaurantLogoPlaceholder}>
              <MaterialIcons name="store" size={32} color={C.primary} />
            </View>
          )}
          <View style={styles.restaurantInfo}>
            <Text style={styles.restaurantName} numberOfLines={2}>
              {restaurant?.name || 'Meu Restaurante'}
            </Text>
            {profile?.email ? (
              <Text style={styles.restaurantEmail} numberOfLines={1}>
                {profile.email}
              </Text>
            ) : null}
            <View style={[
              styles.statusPill,
              { backgroundColor: restaurant?.is_open ? '#DCFCE7' : '#FEE2E2' }
            ]}>
              <View style={[
                styles.statusDot,
                { backgroundColor: restaurant?.is_open ? '#22C55E' : '#EF4444' }
              ]} />
              <Text style={[
                styles.statusText,
                { color: restaurant?.is_open ? '#166534' : '#991B1B' }
              ]}>
                {restaurant?.is_open ? 'Aberto' : 'Fechado'}
              </Text>
            </View>
          </View>
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Nav items */}
        <View style={styles.navList}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(item);
            return (
              <Pressable
                key={item.tab}
                onPress={() => navigate(item)}
                style={[styles.navItem, active && styles.navItemActive]}
              >
                <View style={[styles.navIconWrap, active && styles.navIconWrapActive]}>
                  <MaterialIcons
                    name={item.icon as any}
                    size={22}
                    color={active ? C.primary : C.textSecondary}
                  />
                </View>
                <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                  {item.label}
                </Text>
                {active && <View style={styles.activeDot} />}
              </Pressable>
            );
          })}
        </View>

        {/* Footer */}
        <View style={[styles.drawerFooter, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.divider} />
          <Text style={styles.footerBrand}>UP Empresas</Text>
          <Text style={styles.footerVersion}>v1.2.0</Text>
        </View>
      </Animated.View>
    </Modal>
  );
});

DrawerMenu.displayName = 'DrawerMenu';
export default DrawerMenu;

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  drawer: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: C.bg,
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 16,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 12,
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: C.surface,
  },
  restaurantLogo: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#F5F5F5',
  },
  restaurantLogoPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#FFF3EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restaurantInfo: { flex: 1 },
  restaurantName: {
    fontSize: 16,
    fontWeight: '700',
    color: C.text,
    lineHeight: 22,
  },
  restaurantEmail: {
    fontSize: 11,
    color: C.textMuted,
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '600' },
  divider: { height: 1, backgroundColor: C.border, marginHorizontal: 0 },
  navList: { flex: 1, paddingTop: 8, paddingHorizontal: 12 },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: 12,
    marginBottom: 2,
  },
  navItemActive: { backgroundColor: C.active },
  navIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
  },
  navIconWrapActive: { backgroundColor: C.primary + '18' },
  navLabel: { flex: 1, fontSize: 15, color: C.textSecondary, fontWeight: '500' },
  navLabelActive: { color: C.primary, fontWeight: '700' },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.primary,
  },
  drawerFooter: {
    paddingHorizontal: 20,
  },
  footerBrand: {
    fontSize: 13,
    color: C.primary,
    fontWeight: '700',
    marginTop: 12,
  },
  footerVersion: { fontSize: 11, color: C.textMuted, marginTop: 2 },
});
