import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchOrders, fetchSingleOrder, updateOrderStatus, updateOrderExtras, sortOrders, Order, Driver } from '../services/ordersService';
import { supabase } from '../services/supabase';

async function fetchDriver(driverId: string): Promise<Driver | undefined> {
  const { data } = await supabase.from('users').select('id, name, email, phone').eq('id', driverId).single();
  return data ?? undefined;
}

export function useOrders(restaurantId?: string) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const newOrderCallbackRef = useRef<((order: Order) => void) | null>(null);

  const refresh = useCallback(async () => {
    if (!restaurantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await fetchOrders(restaurantId);
      setOrders(sortOrders(data || []));
    } catch (e) {
      console.error('[useOrders] refresh failed:', e);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!restaurantId) return;

    const interval = setInterval(() => {
      fetchOrders(restaurantId)
        .then(({ data }) => {
          setOrders(sortOrders(data || []));
        })
        .catch((e) => {
          console.error('[useOrders] polling failed:', e);
        });
    }, 10000);

    return () => clearInterval(interval);
  }, [restaurantId]);

  useEffect(() => {
    if (!restaurantId) return;

    const channel = supabase
      .channel(`orders:${restaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const raw = payload.new as Order;
            const fullOrder = await fetchSingleOrder(raw.id);
            const orderToAdd = fullOrder ?? raw;
            setOrders((prev) => sortOrders([orderToAdd, ...prev.filter((o) => o.id !== orderToAdd.id)]));
            newOrderCallbackRef.current?.(orderToAdd);
          } else if (payload.eventType === 'UPDATE') {
            const updatedOrder = payload.new as Order;
            if (updatedOrder.status === 'delivered' || updatedOrder.status === 'cancelled') {
              setOrders((prev) => prev.filter((o) => o.id !== updatedOrder.id));
            } else if (updatedOrder.driver_id) {
              fetchDriver(updatedOrder.driver_id).then((driver) => {
                setOrders((prev) =>
                  sortOrders(prev.map((o) => {
                    if (o.id !== updatedOrder.id) return o;
                    const merged = { ...o, ...updatedOrder, driver: driver ?? o.driver };
                    if (!updatedOrder.accepted_at && o.accepted_at) merged.accepted_at = o.accepted_at;
                    if (!updatedOrder.estimated_minutes && o.estimated_minutes) merged.estimated_minutes = o.estimated_minutes;
                    return merged;
                  }))
                );
              });
            } else {
              setOrders((prev) =>
                prev.map((o) => {
                  if (o.id !== updatedOrder.id) return o;
                  const merged = { ...o, ...updatedOrder };
                  if (!updatedOrder.accepted_at && o.accepted_at) merged.accepted_at = o.accepted_at;
                  if (!updatedOrder.estimated_minutes && o.estimated_minutes) merged.estimated_minutes = o.estimated_minutes;
                  return merged;
                })
              );
            }
          } else if (payload.eventType === 'DELETE') {
            setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId]);

  const changeStatus = useCallback(async (orderId: string, status: string, extra?: { accepted_at?: string; estimated_minutes?: number }) => {
    setOrders((prev) => {
      const next = (status === 'cancelled' || status === 'delivered')
        ? prev.filter((o) => o.id !== orderId)
        : prev.map((o) =>
            o.id === orderId ? { ...o, status: status as Order['status'], ...extra } : o
          );
      return sortOrders(next);
    });

    const { error } = await updateOrderStatus(orderId, status);
    if (error) {
      console.error('[changeStatus] updateOrderStatus failed:', JSON.stringify(error));
    }
    if (extra) {
      updateOrderExtras(orderId, extra).catch((e) => {
        console.error('[changeStatus] updateOrderExtras failed:', e);
      });
    }
  }, []);

  const setNewOrderCallback = useCallback((cb: (order: Order) => void) => {
    newOrderCallbackRef.current = cb;
  }, []);

  return { orders, loading, refresh, changeStatus, setNewOrderCallback };
}
