import { useState, useEffect, useCallback } from 'react';
import {
  fetchProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  Product,
} from '../services/productsService';

export function useProducts(restaurantId?: string) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!restaurantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await fetchProducts(restaurantId);
      setProducts(data || []);
    } catch (e) {
      console.error('[useProducts] refresh failed:', e);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addProduct = useCallback(
    async (product: Omit<Product, 'id' | 'created_at'>) => {
      const { data, error } = await createProduct(product);
      if (error) return { error };
      if (data) setProducts((prev) => [...prev, data]);
      return { error: null };
    },
    []
  );

  const editProduct = useCallback(async (id: string, updates: Partial<Product>) => {
    const { data, error } = await updateProduct(id, updates);
    if (error) return { error };
    if (data) setProducts((prev) => prev.map((p) => (p.id === id ? data : p)));
    return { error: null };
  }, []);

  const removeProduct = useCallback(async (id: string) => {
    const { error } = await deleteProduct(id);
    if (!error) setProducts((prev) => prev.filter((p) => p.id !== id));
    return { error };
  }, []);

  return { products, loading, refresh, addProduct, editProduct, removeProduct };
}
