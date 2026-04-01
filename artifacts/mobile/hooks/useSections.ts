import { useState, useEffect, useCallback } from 'react';
import {
  fetchSections,
  createSection,
  updateSection,
  deleteSection,
  MenuSection,
} from '../services/sectionsService';

export function useSections(restaurantId?: string) {
  const [sections, setSections] = useState<MenuSection[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);
    const { data } = await fetchSections(restaurantId);
    setSections(data || []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { load(); }, [load]);

  const addSection = useCallback(async (
    name: string,
    emoji: string,
    description?: string,
  ) => {
    if (!restaurantId) return { error: new Error('No restaurant') };
    const nextOrder = sections.length > 0
      ? Math.max(...sections.map(s => s.sort_order)) + 1
      : 0;
    const result = await createSection({
      restaurant_id: restaurantId,
      name,
      emoji,
      description,
      sort_order: nextOrder,
      active: true,
    });
    if (!result.error) await load();
    return result;
  }, [restaurantId, sections, load]);

  const editSection = useCallback(async (id: string, updates: Partial<MenuSection>) => {
    const result = await updateSection(id, updates);
    if (!result.error) await load();
    return result;
  }, [load]);

  const removeSection = useCallback(async (id: string) => {
    const result = await deleteSection(id);
    if (!result.error) await load();
    return result;
  }, [load]);

  const moveUp = useCallback(async (id: string) => {
    const idx = sections.findIndex(s => s.id === id);
    if (idx <= 0) return;
    const current = sections[idx];
    const prev = sections[idx - 1];
    await Promise.all([
      updateSection(current.id, { sort_order: prev.sort_order }),
      updateSection(prev.id, { sort_order: current.sort_order }),
    ]);
    await load();
  }, [sections, load]);

  const moveDown = useCallback(async (id: string) => {
    const idx = sections.findIndex(s => s.id === id);
    if (idx < 0 || idx >= sections.length - 1) return;
    const current = sections[idx];
    const next = sections[idx + 1];
    await Promise.all([
      updateSection(current.id, { sort_order: next.sort_order }),
      updateSection(next.id, { sort_order: current.sort_order }),
    ]);
    await load();
  }, [sections, load]);

  return { sections, loading, refresh: load, addSection, editSection, removeSection, moveUp, moveDown };
}
