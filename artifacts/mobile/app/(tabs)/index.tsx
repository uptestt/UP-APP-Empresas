import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
  Platform,
  Vibration,
  Animated,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  TouchableWithoutFeedback,
  Linking,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useOrders } from '../../hooks/useOrders';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Order } from '../../services/ordersService';
import { fetchTodayEarnings, DailyEarnings } from '../../services/reportsService';
import { requestNotificationPermission, showNewOrderNotification } from '../../services/notificationService';
import { orderToastRef } from '../../components/ui/orderToastRef';
import { useNotificationSound } from '../../hooks/useNotificationSound';
import { Spacing, FontSize, FontWeight, Radius, Shadow } from '../../constants/theme';

const C = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  surfaceElevated: '#EFEFEF',
  border: '#E8E8E8',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  primary: '#E8581A',
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',
  delivering: '#C2410C',
};

function useElapsedTimer(since?: string) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!since) return;
    const tick = () => {
      setElapsed(Math.floor((Date.now() - new Date(since).getTime()) / 1000));
    };
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [since]);
  return elapsed;
}

function formatElapsed(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}min`;
}

function formatETA(acceptedAt: string, estimatedMinutes: number) {
  const eta = new Date(new Date(acceptedAt).getTime() + estimatedMinutes * 60000);
  return eta.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function OrderCard({ order, onAction }: { order: Order; onAction: (id: string, status: string, extra?: { accepted_at?: string; estimated_minutes?: number }) => void }) {
  const pulse = useRef(new Animated.Value(1)).current;
  const elapsed = useElapsedTimer(order.accepted_at || order.created_at);
  const [expanded, setExpanded] = useState(
    ['pending', 'preparing', 'ready'].includes(order.status)
  );

  // Auto-expand whenever the order advances to an actionable status
  useEffect(() => {
    if (['pending', 'preparing', 'ready'].includes(order.status)) {
      setExpanded(true);
    }
  }, [order.status]);

  useEffect(() => {
    if (order.status === 'pending') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 0.92, duration: 700, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulse.setValue(1);
      pulse.stopAnimation();
    }
    return () => pulse.stopAnimation();
  }, [order.status]);

  const badgeVariant = (order.status as any) || 'pending';

  const hasETA = order.accepted_at && order.estimated_minutes;
  const etaTime = hasETA ? formatETA(order.accepted_at!, order.estimated_minutes!) : null;
  const etaExpired = hasETA
    ? Date.now() > new Date(order.accepted_at!).getTime() + order.estimated_minutes! * 60000
    : false;

  return (
    <View
      style={[
        styles.orderCard,
        order.status === 'pending' && styles.pendingCard,
        order.status === 'ready' && styles.readyCard,
      ]}
    >
      {/* Animated overlay for pending pulse — pointer-events none so buttons work */}
      {order.status === 'pending' && (
        <Animated.View
          style={[StyleSheet.absoluteFillObject, { borderRadius: Radius.lg, opacity: pulse, pointerEvents: 'none' }]}
        />
      )}
      <Pressable style={styles.orderHeader} onPress={() => setExpanded(e => !e)}>
        <View style={{ flex: 1 }}>
          <Text style={styles.orderId}>#{order.id.slice(0, 8).toUpperCase()}</Text>
          <View style={styles.orderMeta}>
            <Text style={styles.orderTime}>
              {new Date(order.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </Text>
            {order.driver && (
              <View style={styles.driverChip}>
                <MaterialIcons name="delivery-dining" size={11} color={C.success} />
                <Text style={styles.driverChipText} numberOfLines={1}>
                  {(order.driver.name || order.driver.email).split(' ')[0]}
                </Text>
              </View>
            )}
          </View>
        </View>

        {order.status === 'preparing' && (
          <View style={styles.timerBadge}>
            <MaterialIcons name="timer" size={12} color={C.textMuted} />
            <Text style={styles.timerText}>{formatElapsed(elapsed)}</Text>
          </View>
        )}

        <Badge variant={badgeVariant} />
        <MaterialIcons
          name={expanded ? 'expand-less' : 'expand-more'}
          size={20}
          color={C.textMuted}
          style={{ marginLeft: 4 }}
        />
      </Pressable>

      {expanded && hasETA && order.status === 'preparing' && (
        <View style={[styles.etaBanner, etaExpired && styles.etaBannerLate]}>
          <MaterialIcons name="schedule" size={14} color={etaExpired ? C.error : C.warning} />
          <Text style={[styles.etaText, etaExpired && { color: C.error }]}>
            {etaExpired ? 'Atrasado · ' : 'Entrega estimada · '}
            {etaTime}
          </Text>
        </View>
      )}

      {expanded && (
        order.order_items && order.order_items.length > 0 ? (
          <View style={styles.itemsSection}>
            {order.order_items.map((item) => (
              <View key={item.id}>
                <View style={styles.itemRow}>
                  <View style={styles.itemQty}>
                    <Text style={styles.itemQtyText}>{item.quantity}x</Text>
                  </View>
                  <Text style={styles.itemName}>{item.products?.name || 'Produto'}</Text>
                  <Text style={styles.itemPrice}>R$ {(item.price * item.quantity).toFixed(2)}</Text>
                </View>
                {item.order_item_extras && item.order_item_extras.length > 0 && (
                  <View style={styles.extrasWrap}>
                    {item.order_item_extras.map((extra, i) => (
                      <View key={i} style={styles.extraRow}>
                        <Text style={styles.extraBullet}>+</Text>
                        <Text style={styles.extraName}>{extra.name}</Text>
                        <Text style={styles.extraPrice}>R$ {Number(extra.price).toFixed(2)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.noItemsHint}>
            <MaterialIcons name="info-outline" size={13} color={C.textMuted} />
            <Text style={styles.noItemsHintText}>Itens enviados pelo app do cliente</Text>
          </View>
        )
      )}

      {/* Entregador confirmado */}
      {expanded && order.driver && (
        <View style={styles.driverBanner}>
          {/* Avatar com inicial */}
          <View style={styles.driverAvatar}>
            <Text style={styles.driverAvatarText}>
              {(order.driver.name || order.driver.email).charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.driverLabel}>Entregador a caminho</Text>
            <Text style={styles.driverName} numberOfLines={1}>
              {order.driver.name || order.driver.email}
            </Text>
            {order.driver.phone ? (
              <Text style={styles.driverPhone}>{order.driver.phone}</Text>
            ) : null}
          </View>
          {order.driver.phone ? (
            <Pressable
              style={styles.driverCallBtn}
              onPress={() => {
                const phone = order.driver!.phone!.replace(/\D/g, '');
                Linking.openURL(`tel:${phone}`);
              }}
              hitSlop={8}
            >
              <MaterialIcons name="phone" size={16} color="#FFFFFF" />
            </Pressable>
          ) : (
            <MaterialIcons name="check-circle" size={18} color={C.success} />
          )}
        </View>
      )}

      {/* Contact client button — only for active orders with phone */}
      {expanded && order.client_phone && ['preparing', 'ready', 'delivering'].includes(order.status) && (
        <Pressable
          style={styles.callClientBtn}
          onPress={() => {
            const phone = order.client_phone!.replace(/\D/g, '');
            Linking.openURL(`tel:${phone}`).catch(() =>
              Alert.alert('Não foi possível abrir o discador', 'Verifique o telefone: ' + order.client_phone)
            );
          }}
        >
          <MaterialIcons name="phone" size={16} color="#FFFFFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.callClientLabel}>Ligar para o cliente</Text>
            {order.client_name ? (
              <Text style={styles.callClientPhone}>{order.client_name} · {order.client_phone}</Text>
            ) : (
              <Text style={styles.callClientPhone}>{order.client_phone}</Text>
            )}
          </View>
          <MaterialIcons name="chevron-right" size={18} color="rgba(255,255,255,0.8)" />
        </Pressable>
      )}

      <View style={styles.orderFooter}>
        <View style={styles.addressRow}>
          <MaterialIcons name="local-shipping" size={14} color={C.textMuted} />
          <Text style={styles.addressText}>
            {order.delivery_fee ? `Taxa: R$ ${Number(order.delivery_fee).toFixed(2)}` : 'Entrega inclusa'}
          </Text>
        </View>
        <Text style={styles.totalText}>R$ {Number(order.total).toFixed(2)}</Text>
      </View>

      {order.status === 'pending' && (
        <View style={styles.actionsRow}>
          <Button
            label="Recusar"
            onPress={() => onAction(order.id, 'cancelled')}
            variant="danger"
            size="sm"
            style={styles.actionBtn}
          />
          <Button
            label="Aceitar Pedido"
            onPress={() => onAction(order.id, 'accept_prompt')}
            size="sm"
            style={[styles.actionBtn, styles.flex1]}
          />
        </View>
      )}

      {order.status === 'preparing' && (
        <Button
          label="Pronto para Entrega"
          onPress={() => onAction(order.id, 'ready')}
          size="sm"
          style={{ backgroundColor: C.success }}
        />
      )}

      {order.status === 'ready' && (
        <View style={styles.deliverBanner}>
          <MaterialIcons name="delivery-dining" size={18} color={C.delivering} />
          <Text style={styles.deliverBannerText}>Aguardando entregador</Text>
          <Button
            label="Liberar"
            onPress={() => onAction(order.id, 'delivering')}
            size="sm"
            style={{ backgroundColor: C.delivering, minWidth: 80 }}
          />
        </View>
      )}

      {order.status === 'delivering' && (
        <View style={styles.deliveringBadge}>
          <MaterialIcons name="delivery-dining" size={16} color={C.delivering} />
          <Text style={styles.deliveringText}>Entregue ao entregador — aguardando finalização</Text>
        </View>
      )}

      {order.status === 'cancelled' && (
        <View style={styles.readyBadge}>
          <MaterialIcons name="cancel" size={16} color={C.error} />
          <Text style={[styles.readyText, { color: C.error }]}>Pedido recusado</Text>
        </View>
      )}
    </View>
  );
}

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { restaurant } = useAuth();
  const { orders, loading, refresh, changeStatus, setNewOrderCallback } = useOrders(restaurant?.id);
  const { play: playNotificationSound } = useNotificationSound();

  const [acceptModal, setAcceptModal] = useState<{ orderId: string } | null>(null);
  const [estMinutes, setEstMinutes] = useState('30');
  const submittingRef = useRef(false);
  const [earnings, setEarnings] = useState<DailyEarnings>({ gross: 0, foodTotal: 0, commission: 0, net: 0, fees: 0, commissionPct: 20, count: 0 });

  const loadEarnings = useCallback(async () => {
    if (!restaurant?.id) return;
    const { data } = await fetchTodayEarnings(restaurant.id);
    setEarnings(data);
  }, [restaurant?.id]);

  useEffect(() => { loadEarnings(); }, [loadEarnings]);

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    setNewOrderCallback((newOrder) => {
      playNotificationSound();
      if (Platform.OS !== 'web') Vibration.vibrate([0, 300, 100, 300]);
      const items = newOrder.order_items ?? [];
      const itemCount = items.reduce((acc, it) => acc + (it.quantity ?? 1), 0);
      const firstItemName = items[0]?.products?.name;
      showNewOrderNotification(newOrder.id, itemCount, firstItemName);
      orderToastRef.current?.show(newOrder.id, itemCount, firstItemName);
    });
  }, [playNotificationSound]);

  const handleRefresh = useCallback(async () => {
    await Promise.all([refresh(), loadEarnings()]);
  }, [refresh, loadEarnings]);

  const handleAction = async (orderId: string, status: string) => {
    if (status === 'accept_prompt') {
      setEstMinutes('30');
      setAcceptModal({ orderId });
      return;
    }
    await changeStatus(orderId, status);
  };

  const confirmAccept = async () => {
    if (!acceptModal || submittingRef.current) return;
    submittingRef.current = true;
    const orderId = acceptModal.orderId;
    const mins = parseInt(estMinutes) || 30;
    setAcceptModal(null); // close modal immediately
    await changeStatus(orderId, 'preparing', {
      accepted_at: new Date().toISOString(),
      estimated_minutes: mins,
    });
    submittingRef.current = false;
  };

  const TABS = [
    { key: 'all',        label: 'Todos',  icon: 'receipt-long',    color: C.primary,    statuses: ['pending','preparing','ready','delivering'] },
    { key: 'pending',    label: 'Novos',  icon: 'notifications',   color: C.warning,    statuses: ['pending'] },
    { key: 'preparing',  label: 'Preparo',icon: 'restaurant',      color: '#7C3AED',    statuses: ['preparing'] },
    { key: 'ready',      label: 'Prontos',icon: 'check-circle',    color: C.success,    statuses: ['ready'] },
    { key: 'delivering', label: 'Entrega',icon: 'delivery-dining', color: C.delivering, statuses: ['delivering'] },
  ] as const;

  const [activeTab, setActiveTab] = useState<string>('all');

  const activeTabDef = TABS.find(t => t.key === activeTab) ?? TABS[0];
  const filteredOrders = activeTab === 'all'
    ? orders.filter(o => ['pending','preparing','ready','delivering'].includes(o.status))
    : orders.filter(o => (activeTabDef.statuses as readonly string[]).includes(o.status));

  const countFor = (statuses: readonly string[]) => orders.filter(o => statuses.includes(o.status)).length;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ── Orange header ── */}
      <View style={styles.topBar}>
        {/* Row 1: title + status */}
        <View style={styles.topRow}>
          <Text style={styles.headerTitle}>Pedidos</Text>
          <View style={[styles.statusPill, { backgroundColor: restaurant?.is_open ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)' }]}>
            <View style={[styles.statusDot, { backgroundColor: restaurant?.is_open ? '#22C55E' : '#EF4444' }]} />
            <Text style={[styles.statusText, { color: restaurant?.is_open ? '#22C55E' : '#EF4444' }]}>
              {restaurant?.is_open ? 'Aberto' : 'Fechado'}
            </Text>
          </View>
        </View>

        {/* Row 2: earnings highlight */}
        <View style={styles.earningsCard}>
          <View style={styles.earningsCardLeft}>
            <MaterialIcons name="trending-up" size={20} color="rgba(255,255,255,0.9)" />
            <View>
              <Text style={styles.earningsCardLabel}>Ganhos hoje</Text>
              <Text style={styles.earningsCardValue}>R$ {earnings.net.toFixed(2)}</Text>
            </View>
          </View>
          <View style={styles.earningsCardRight}>
            <Text style={styles.earningsCardMeta}>{earnings.count} pedido{earnings.count !== 1 ? 's' : ''}</Text>
          </View>
        </View>
      </View>

      {/* ── Filter tabs ── */}
      <View style={styles.tabsWrapper}>
        {TABS.map((tab) => {
          const count = tab.key === 'all' ? countFor(['pending','preparing','ready','delivering']) : countFor(tab.statuses);
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.tab, active && { borderBottomColor: tab.color, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab(tab.key)}
            >
              <MaterialIcons name={tab.icon as any} size={16} color={active ? tab.color : C.textMuted} />
              {count > 0 && (
                <View style={[styles.tabBadge, { backgroundColor: tab.color }]}>
                  <Text style={styles.tabBadgeText}>{count}</Text>
                </View>
              )}
              <Text style={[styles.tabLabel, { color: active ? tab.color : C.textMuted }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <OrderCard order={item} onAction={handleAction} />}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={C.primary} />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <MaterialIcons name="receipt-long" size={56} color={C.textMuted} />
              <Text style={styles.emptyTitle}>Nenhum pedido ativo</Text>
              <Text style={styles.emptyText}>Os pedidos aparecerão aqui em tempo real</Text>
            </View>
          ) : null
        }
      />

      <Modal visible={!!acceptModal} transparent animationType="fade" onRequestClose={() => setAcceptModal(null)}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalBox}>
                <Text style={styles.modalTitle}>Aceitar Pedido</Text>
                <Text style={styles.modalSub}>Tempo estimado de entrega (minutos)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={estMinutes}
                  onChangeText={(v) => setEstMinutes(v.replace(/[^0-9]/g, ''))}
                  keyboardType="numeric"
                  returnKeyType="done"
                  maxLength={3}
                  autoFocus
                  onSubmitEditing={confirmAccept}
                />
                <View style={styles.modalActions}>
                  <Button label="Cancelar" onPress={() => setAcceptModal(null)} variant="outline" size="sm" style={styles.flex1} />
                  <Button label="Aceitar" onPress={() => { Keyboard.dismiss(); confirmAccept(); }} size="sm" style={styles.flex1} />
                </View>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  topBar: {
    backgroundColor: C.primary,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: 12,
    ...Shadow.sm,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  topRowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  earningsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  earningsCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  earningsCardLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  earningsCardValue: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 2, letterSpacing: -0.5 },
  earningsCardRight: { alignItems: 'flex-end', gap: 4 },
  earningsCardMeta: { color: 'rgba(255,255,255,0.95)', fontSize: FontSize.sm, fontWeight: '700' },
  earningsCardComm: { color: 'rgba(255,255,255,0.6)', fontSize: FontSize.xs },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: FontWeight.semibold },
  tabsWrapper: {
    flexDirection: 'row',
    backgroundColor: C.bg,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 2,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
    position: 'relative',
  },
  tabLabel: { fontSize: 9, fontWeight: FontWeight.semibold, letterSpacing: 0.2 },
  tabBadge: {
    position: 'absolute',
    top: 4,
    right: '12%',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: FontWeight.bold },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  orderCard: {
    backgroundColor: C.bg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: C.border,
    ...Shadow.sm,
  },
  pendingCard: { borderColor: C.primary, borderWidth: 2 },
  readyCard: { borderColor: C.success, borderWidth: 2 },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
    gap: 8,
  },
  orderId: { color: C.text, fontSize: FontSize.md, fontWeight: '700', letterSpacing: -0.2 },
  orderMeta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 },
  orderTime: { color: C.textMuted, fontSize: FontSize.xs, fontWeight: '500' },
  driverChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#F0FDF4', borderRadius: 10,
    paddingHorizontal: 6, paddingVertical: 2,
    borderWidth: 1, borderColor: '#86EFAC',
  },
  driverChipText: { fontSize: 10, color: '#15803D', fontWeight: '700', maxWidth: 80 },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.surface,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  timerText: { color: C.textMuted, fontSize: 11 },
  etaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFBEB',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  etaBannerLate: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  etaText: { color: C.warning, fontSize: FontSize.xs, fontWeight: FontWeight.medium },
  itemsSection: {
    backgroundColor: C.surface,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
    gap: 6,
  },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  extrasWrap: { paddingLeft: 36, paddingBottom: 4 },
  extraRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  extraBullet: { color: C.primary, fontSize: FontSize.xs, fontWeight: FontWeight.bold, width: 10 },
  extraName: { flex: 1, color: C.textSecondary, fontSize: FontSize.xs },
  extraPrice: { color: C.textMuted, fontSize: FontSize.xs },
  itemQty: {
    backgroundColor: C.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 28,
    alignItems: 'center',
  },
  itemQtyText: { color: C.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  itemName: { flex: 1, color: C.text, fontSize: FontSize.sm },
  itemPrice: { color: C.textSecondary, fontSize: FontSize.xs },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  addressRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addressText: { color: C.textMuted, fontSize: FontSize.xs, flex: 1 },
  totalText: { color: C.primary, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  actionsRow: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 0.45 },
  flex1: { flex: 1 },
  deliverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#FDBA74',
  },
  deliverBannerText: { flex: 1, color: C.delivering, fontSize: FontSize.sm, fontWeight: FontWeight.medium },
  deliveringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deliveringBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF7ED',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  deliveringText: {
    color: C.delivering,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  confirmBtn: {
    backgroundColor: C.success,
    minWidth: 120,
  },
  driverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF4',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#86EFAC',
    marginBottom: Spacing.xs,
  },
  driverIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#15803D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverAvatarText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  driverLabel: {
    color: '#166534',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  driverName: {
    color: '#15803D',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    marginTop: 1,
  },
  driverPhone: {
    color: '#4ADE80',
    fontSize: 11,
    marginTop: 1,
  },
  driverCallBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    borderRadius: Radius.md,
    paddingVertical: 8,
  },
  readyText: { color: C.success, fontSize: FontSize.sm, fontWeight: FontWeight.medium },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { color: C.textSecondary, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, marginTop: Spacing.md },
  emptyText: { color: C.textMuted, fontSize: FontSize.sm, marginTop: Spacing.xs },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalBox: {
    backgroundColor: C.bg,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 360,
    gap: Spacing.md,
  },
  modalTitle: { color: C.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  modalSub: { color: C.textSecondary, fontSize: FontSize.sm },
  modalInput: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: C.text,
    textAlign: 'center',
    backgroundColor: C.surface,
  },
  modalActions: { flexDirection: 'row', gap: Spacing.sm },
  noItemsHint: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  noItemsHintText: { color: C.textMuted, fontSize: FontSize.xs },
  callClientBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#16A34A',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  callClientLabel: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  callClientPhone: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: FontSize.xs,
    marginTop: 1,
  },
});
