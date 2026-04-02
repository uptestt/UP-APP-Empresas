import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Modal,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { fetchAllOrders, ReportOrder } from '../../services/reportsService';
import { supabase } from '../../services/supabase';
import { Spacing, FontSize, FontWeight, Radius, Shadow } from '../../constants/theme';

const C = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  border: '#E8E8E8',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  primary: '#E8581A',
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',
};

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  pending:    { label: 'Pendente',   color: '#92400E', bg: '#FEF3C7' },
  preparing:  { label: 'Preparando', color: '#6D28D9', bg: '#EDE9FE' },
  ready:      { label: 'Pronto',     color: '#166534', bg: '#DCFCE7' },
  delivering: { label: 'Em Entrega', color: '#C2410C', bg: '#FFF7ED' },
  delivered:  { label: 'Entregue',   color: '#166534', bg: '#DCFCE7' },
  cancelled:  { label: 'Cancelado',  color: '#991B1B', bg: '#FEE2E2' },
};

const REVENUE_STATUSES = ['preparing', 'ready', 'delivering', 'delivered'];

type Period = 'today' | 'week' | 'month' | 'all';
const PERIOD_TABS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Hoje' },
  { key: 'week',  label: 'Semana' },
  { key: 'month', label: 'Mês' },
  { key: 'all',   label: 'Tudo' },
];

function isInPeriod(dateStr: string | undefined, period: Period): boolean {
  if (!dateStr) return period === 'all';
  const date = new Date(dateStr);
  const now = new Date();
  if (period === 'all') return true;
  if (period === 'today') {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    );
  }
  if (period === 'week') {
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    weekAgo.setHours(0, 0, 0, 0);
    return date >= weekAgo;
  }
  if (period === 'month') {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    );
  }
  return true;
}

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

export default function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const { restaurant } = useAuth();

  const [orders, setOrders] = useState<ReportOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<ReportOrder | null>(null);
  const [period, setPeriod] = useState<Period>('all');
  const [commissionPct, setCommissionPct] = useState(20);

  const restaurantId = restaurant?.id;

  const load = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);
    const [ordersRes, settingsRes] = await Promise.all([
      fetchAllOrders(restaurantId),
      supabase.from('platform_settings').select('commission_percentage').limit(1),
    ]);
    setOrders(ordersRes.data || []);
    const pct = Number((settingsRes.data?.[0] as any)?.commission_percentage ?? 20);
    setCommissionPct(pct);
    setLoading(false);
  }, [restaurantId]);

  // Recarrega toda vez que o usuário entra na aba
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Realtime: atualiza a lista quando qualquer pedido muda no banco
  useEffect(() => {
    if (!restaurantId) return;

    const channel = supabase
      .channel(`reports-orders:${restaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setOrders((prev) => [payload.new as ReportOrder, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setOrders((prev) =>
              prev.map((o) => (o.id === payload.new.id ? { ...o, ...payload.new } : o))
            );
          } else if (payload.eventType === 'DELETE') {
            setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [restaurantId]);

  const periodOrders = orders.filter((o) => isInPeriod(o.created_at, period));
  const confirmedOrders = periodOrders.filter((o) => REVENUE_STATUSES.includes(o.status));
  const cancelledOrders = periodOrders.filter((o) => o.status === 'cancelled');

  // Pendentes = todos os pendentes do banco, independente do período (precisam de ação)
  const allPendingOrders = orders.filter((o) => o.status === 'pending');

  const grossRevenue = confirmedOrders.reduce((sum, o) => sum + Number(o.total), 0);
  const totalFees = confirmedOrders.reduce((sum, o) => sum + Number(o.delivery_fee || 0), 0);
  const foodTotal = grossRevenue - totalFees;
  const commission = foodTotal * (commissionPct / 100);
  const netRevenue = foodTotal - commission;
  const avgTicket = confirmedOrders.length > 0 ? netRevenue / confirmedOrders.length : 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Orange hero header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Financeiro</Text>
          <Pressable onPress={load} style={styles.refreshBtn} hitSlop={8}>
            <MaterialIcons name="refresh" size={20} color="rgba(255,255,255,0.9)" />
          </Pressable>
        </View>

        {/* Net revenue inside orange block */}
        <View style={styles.netCard}>
          <View style={styles.netCardLeft}>
            <MaterialIcons name="account-balance-wallet" size={18} color="rgba(255,255,255,0.8)" />
            <Text style={styles.netLabel}>Valor Líquido</Text>
          </View>
          <Text style={styles.netValue}>R$ {netRevenue.toFixed(2)}</Text>
          <Text style={styles.netSub}>{confirmedOrders.length} pedido{confirmedOrders.length !== 1 ? 's' : ''} confirmado{confirmedOrders.length !== 1 ? 's' : ''}</Text>
        </View>

        {/* Period tabs inside orange block */}
        <View style={styles.periodRow}>
          {PERIOD_TABS.map((tab) => (
            <Pressable
              key={tab.key}
              style={[styles.periodTab, period === tab.key && styles.periodTabActive]}
              onPress={() => setPeriod(tab.key)}
            >
              <Text style={[styles.periodTabText, period === tab.key && styles.periodTabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Mini stats */}
      <View style={styles.miniStatsRow}>
        <View style={styles.miniStat}>
          <MaterialIcons name="pending-actions" size={18} color={C.warning} />
          <Text style={[styles.miniStatVal, allPendingOrders.length > 0 && { color: C.warning }]}>
            {allPendingOrders.length}
          </Text>
          <Text style={styles.miniStatLabel}>Pendentes</Text>
        </View>
        <View style={styles.miniStatDivider} />
        <View style={styles.miniStat}>
          <MaterialIcons name="cancel" size={18} color={C.error} />
          <Text style={styles.miniStatVal}>{cancelledOrders.length}</Text>
          <Text style={styles.miniStatLabel}>Cancelados</Text>
        </View>
        <View style={styles.miniStatDivider} />
        <View style={styles.miniStat}>
          <MaterialIcons name="receipt" size={18} color={C.primary} />
          <Text style={styles.miniStatVal}>{periodOrders.length}</Text>
          <Text style={styles.miniStatLabel}>Total Ordens</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Histórico</Text>

      {loading ? (
        <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} size="large" />
      ) : (
        <FlatList
          data={periodOrders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onRefresh={load}
          refreshing={loading}
          renderItem={({ item }) => {
            const st = STATUS_LABEL[item.status] || { label: item.status, color: C.textMuted, bg: C.surface };
            const isRevenue = REVENUE_STATUSES.includes(item.status);
            return (
              <Pressable style={styles.orderRow} onPress={() => setSelectedOrder(item)}>
                <View style={styles.orderRowLeft}>
                  <Text style={styles.orderRowId}>#{item.id.slice(0, 8).toUpperCase()}</Text>
                  <Text style={styles.orderRowDate}>{formatDate(item.created_at)}</Text>
                </View>
                <View style={styles.orderRowMid}>
                  <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: st.color }]}>{st.label}</Text>
                  </View>
                  <Text style={styles.orderRowItems}>
                    {item.order_items?.length || 0} {item.order_items?.length === 1 ? 'item' : 'itens'}
                  </Text>
                </View>
                <View style={styles.orderRowRight}>
                  <Text style={[styles.orderRowTotal, !isRevenue && styles.orderRowTotalMuted]}>
                    R$ {Number(item.total).toFixed(2)}
                  </Text>
                  <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialIcons name="bar-chart" size={56} color={C.textMuted} />
              <Text style={styles.emptyTitle}>Nenhum pedido neste período</Text>
              <Text style={styles.emptyText}>Tente selecionar um período diferente</Text>
            </View>
          }
        />
      )}

      {/* Receipt Modal */}
      <Modal visible={!!selectedOrder} animationType="slide" presentationStyle="pageSheet">
        {selectedOrder && (
          <View style={styles.receiptModal}>
            <View style={styles.receiptHeader}>
              <Text style={styles.receiptHeaderTitle}>Recibo do Pedido</Text>
              <Pressable onPress={() => setSelectedOrder(null)} hitSlop={8}>
                <MaterialIcons name="close" size={24} color={C.text} />
              </Pressable>
            </View>

            <ScrollView style={styles.receiptBody} showsVerticalScrollIndicator={false}>
              <View style={styles.receiptPaper}>

                {/* Cabeçalho restaurante */}
                <View style={styles.receiptTopHeader}>
                  <View style={styles.receiptBrand}>
                    <MaterialIcons name="storefront" size={28} color={C.primary} />
                  </View>
                  <Text style={styles.receiptRestaurantName}>{restaurant?.name || 'Restaurante'}</Text>
                  <View style={[styles.statusPill, { backgroundColor: STATUS_LABEL[selectedOrder.status]?.bg || C.surface }]}>
                    <Text style={[styles.statusPillText, { color: STATUS_LABEL[selectedOrder.status]?.color || C.textMuted }]}>
                      {STATUS_LABEL[selectedOrder.status]?.label || selectedOrder.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.receiptDivider} />

                {/* Info do pedido */}
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptMeta}>Pedido</Text>
                  <Text style={styles.receiptMetaVal}>#{selectedOrder.id.slice(0, 8).toUpperCase()}</Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptMeta}>Data</Text>
                  <Text style={styles.receiptMetaVal}>{formatDate(selectedOrder.created_at)}</Text>
                </View>
                {selectedOrder.payment_method ? (
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptMeta}>Pagamento</Text>
                    <Text style={styles.receiptMetaVal}>
                      {selectedOrder.payment_method === 'cash' ? 'Dinheiro' :
                       selectedOrder.payment_method === 'pix' ? 'PIX' :
                       selectedOrder.payment_method === 'card' ? 'Cartão' :
                       selectedOrder.payment_method}
                    </Text>
                  </View>
                ) : null}

                {/* Endereço de entrega */}
                {selectedOrder.delivery_address ? (
                  <>
                    <View style={styles.receiptDivider} />
                    <View style={styles.receiptAddressSection}>
                      <View style={styles.receiptAddressHeader}>
                        <MaterialIcons name="location-on" size={16} color={C.primary} />
                        <Text style={styles.receiptAddressTitle}>Endereço de Entrega</Text>
                      </View>
                      <Text style={styles.receiptAddressText}>{selectedOrder.delivery_address}</Text>
                    </View>
                  </>
                ) : null}

                <View style={styles.receiptDivider} />

                {/* Itens */}
                <Text style={styles.receiptItemsTitle}>ITENS DO PEDIDO</Text>
                <View style={{ height: 8 }} />

                {selectedOrder.order_items && selectedOrder.order_items.length > 0 ? (
                  selectedOrder.order_items.map((item) => (
                    <View key={item.id}>
                      <View style={styles.receiptItemRow}>
                        <View style={styles.receiptItemQtyBubble}>
                          <Text style={styles.receiptItemQtyText}>{item.quantity}</Text>
                        </View>
                        <Text style={styles.receiptItemName}>{item.products?.name || 'Produto'}</Text>
                        <Text style={styles.receiptItemPrice}>
                          R$ {(Number(item.price) * item.quantity).toFixed(2)}
                        </Text>
                      </View>
                      {item.order_item_extras && item.order_item_extras.length > 0 && (
                        <View style={styles.receiptExtrasWrap}>
                          {item.order_item_extras.map((extra, i) => (
                            <View key={i} style={styles.receiptExtraRow}>
                              <Text style={styles.receiptExtraBullet}>+</Text>
                              <Text style={styles.receiptExtraName}>{extra.name}</Text>
                              <Text style={styles.receiptExtraPrice}>R$ {Number(extra.price).toFixed(2)}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  ))
                ) : (
                  <Text style={styles.receiptNoItems}>Sem itens registrados</Text>
                )}

                <View style={styles.receiptDivider} />

                {/* Totais */}
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptTotalLabel}>Subtotal</Text>
                  <Text style={styles.receiptTotalVal}>
                    R$ {(Number(selectedOrder.total) - Number(selectedOrder.delivery_fee || 0)).toFixed(2)}
                  </Text>
                </View>
                {Number(selectedOrder.delivery_fee) > 0 && (
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptTotalLabel}>Taxa de entrega</Text>
                    <Text style={styles.receiptTotalVal}>
                      R$ {Number(selectedOrder.delivery_fee).toFixed(2)}
                    </Text>
                  </View>
                )}
                <View style={styles.receiptGrandTotalRow}>
                  <Text style={styles.receiptGrandLabel}>TOTAL</Text>
                  <Text style={styles.receiptGrandVal}>R$ {Number(selectedOrder.total).toFixed(2)}</Text>
                </View>

                {/* Rodapé agradecimento */}
                <View style={styles.receiptThankYouBox}>
                  <MaterialIcons name="favorite" size={18} color={C.primary} />
                  <Text style={styles.receiptThankYou}>Obrigado pela preferência!</Text>
                  <Text style={styles.receiptThankYouSub}>
                    Ficamos felizes em atender você. Até o próximo pedido!
                  </Text>
                </View>

              </View>
            </ScrollView>

            {Platform.OS === 'web' && (
              <Pressable onPress={() => window.print()} style={styles.printBtn}>
                <MaterialIcons name="print" size={20} color="#FFFFFF" />
                <Text style={styles.printBtnText}>Imprimir Recibo</Text>
              </Pressable>
            )}
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    backgroundColor: C.primary,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: 10,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  refreshBtn: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  netCard: {
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    gap: 2,
    alignItems: 'center',
  },
  netCardLeft: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  netLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  netValue: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1,
  },
  netSub: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: FontSize.xs,
    fontWeight: '500',
  },
  periodRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingBottom: 4,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: Radius.full,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  periodTabActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  periodTabText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  periodTabTextActive: { color: C.primary, fontWeight: '700' },
  miniStatsRow: {
    flexDirection: 'row',
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    backgroundColor: C.surface,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: C.border,
  },
  miniStat: { flex: 1, alignItems: 'center', gap: 4 },
  miniStatDivider: { width: 1, backgroundColor: C.border },
  miniStatVal: { color: C.text, fontSize: FontSize.lg, fontWeight: '800', letterSpacing: -0.3 },
  miniStatLabel: { color: C.textMuted, fontSize: 10, fontWeight: '600', letterSpacing: 0.3 },
  sectionTitle: {
    color: C.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  list: { paddingHorizontal: Spacing.md, paddingBottom: 40 },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.bg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: C.border,
    ...Shadow.sm,
  },
  orderRowLeft: { flex: 1 },
  orderRowId: { color: C.text, fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  orderRowDate: { color: C.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  orderRowMid: { flex: 1.2, alignItems: 'center', gap: 4 },
  statusBadge: {
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'center',
  },
  statusBadgeText: { fontSize: 10, fontWeight: FontWeight.semibold },
  orderRowItems: { color: C.textMuted, fontSize: FontSize.xs },
  orderRowRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  orderRowTotal: { color: C.primary, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  orderRowTotalMuted: { color: C.textMuted },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { color: C.textSecondary, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, marginTop: Spacing.md },
  emptyText: { color: C.textMuted, fontSize: FontSize.sm, marginTop: 4 },
  receiptModal: { flex: 1, backgroundColor: C.bg },
  receiptHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  receiptHeaderTitle: { color: C.text, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  receiptBody: { flex: 1, padding: Spacing.lg },
  receiptPaper: {
    backgroundColor: '#FAFAFA',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: Spacing.lg,
    ...Shadow.sm,
  },
  receiptTopHeader: { alignItems: 'center', gap: 8, paddingBottom: 4 },
  receiptBrand: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: C.primary + '18',
    alignItems: 'center', justifyContent: 'center',
  },
  statusPill: {
    borderRadius: Radius.full,
    paddingHorizontal: 12, paddingVertical: 4,
  },
  statusPillText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  receiptRestaurantName: {
    color: C.text, fontSize: FontSize.xl, fontWeight: FontWeight.bold,
    textAlign: 'center',
  },
  receiptDivider: {
    borderBottomWidth: 1, borderBottomColor: C.border, borderStyle: 'dashed',
    marginVertical: Spacing.md,
  },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  receiptMeta: { color: C.textMuted, fontSize: FontSize.sm },
  receiptMetaVal: { color: C.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  receiptAddressSection: {
    backgroundColor: C.primary + '0D',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  receiptAddressHeader: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  receiptAddressTitle: { color: C.primary, fontSize: FontSize.xs, fontWeight: FontWeight.bold, textTransform: 'uppercase', letterSpacing: 0.5 },
  receiptAddressText: { color: C.text, fontSize: FontSize.sm, lineHeight: 20 },
  receiptItemsTitle: {
    color: C.textSecondary, fontSize: FontSize.xs, fontWeight: FontWeight.bold,
    textAlign: 'center', letterSpacing: 1,
  },
  receiptItemRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  receiptItemQtyBubble: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: 'center', justifyContent: 'center',
    marginRight: 10,
  },
  receiptItemQtyText: { color: '#FFFFFF', fontSize: 11, fontWeight: FontWeight.bold },
  receiptItemName: { flex: 1, color: C.text, fontSize: FontSize.sm },
  receiptItemPrice: { color: C.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  receiptNoItems: { color: C.textMuted, fontSize: FontSize.sm, textAlign: 'center' },
  receiptExtrasWrap: { paddingLeft: 34, paddingBottom: 4 },
  receiptExtraRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  receiptExtraBullet: { color: C.primary, fontSize: 10, fontWeight: '700' as const, width: 10 },
  receiptExtraName: { flex: 1, color: C.textSecondary, fontSize: 10 },
  receiptExtraPrice: { color: C.textMuted, fontSize: 10 },
  receiptTotalLabel: { color: C.textSecondary, fontSize: FontSize.sm },
  receiptTotalVal: { color: C.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  receiptGrandTotalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: C.surface, borderRadius: Radius.md,
    padding: Spacing.sm, marginTop: 4,
  },
  receiptGrandLabel: { color: C.text, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  receiptGrandVal: { color: C.primary, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  receiptThankYouBox: {
    alignItems: 'center', gap: 6,
    backgroundColor: C.primary + '0D',
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  receiptThankYou: { color: C.primary, fontSize: FontSize.md, fontWeight: FontWeight.bold, textAlign: 'center' },
  receiptThankYouSub: { color: C.textSecondary, fontSize: FontSize.xs, textAlign: 'center', lineHeight: 18 },
  printBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.primary, margin: Spacing.lg,
    borderRadius: Radius.lg, paddingVertical: 14,
    ...Shadow.md,
  },
  printBtnText: { color: '#FFFFFF', fontSize: FontSize.md, fontWeight: FontWeight.bold },
});
