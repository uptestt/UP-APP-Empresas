import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchOrders, updateOrderStatus, updateOrderExtras, sortOrders, Order, Driver } from '../services/ordersService';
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
    if (!restaurantId) return;
    setLoading(true);
    const { data } = await fetchOrders(restaurantId);
    setOrders(sortOrders(data || []));
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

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
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newOrder = payload.new as Order;
            setOrders((prev) => [newOrder, ...prev]);
            newOrderCallbackRef.current?.(newOrder);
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
    const { error } = await updateOrderStatus(orderId, status);
    if (error) return;
    if (extra) {
      updateOrderExtras(orderId, extra).catch(() => {});
    }
    setOrders((prev) => {
      const next = (status === 'cancelled' || status === 'delivered')
        ? prev.filter((o) => o.id !== orderId)
        : prev.map((o) =>
            o.id === orderId ? { ...o, status: status as Order['status'], ...extra } : o
          );
      return sortOrders(next);
    });
  }, []);

  const setNewOrderCallback = useCallback((cb: (order: Order) => void) => {
    newOrderCallbackRef.current = cb;
  }, []);

  return { orders, loading, refresh, changeStatus, setNewOrderCallback };
}
