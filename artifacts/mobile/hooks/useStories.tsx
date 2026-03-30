import { useState, useEffect, useCallback } from 'react';
import {
  fetchStories,
  createStory,
  deleteStory,
  Story,
} from '../services/storiesService';

export function useStories(restaurantId?: string) {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!restaurantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await fetchStories(restaurantId);
      setStories(data || []);
    } catch (e) {
      console.error('[useStories] refresh failed:', e);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addStory = useCallback(
    async (story: Omit<Story, 'id' | 'created_at'>) => {
      const { data, error } = await createStory(story);
      if (error) return { error };
      if (data) setStories((prev) => [data, ...prev]);
      return { error: null };
    },
    []
  );

  const removeStory = useCallback(async (id: string) => {
    const { error } = await deleteStory(id);
    if (!error) setStories((prev) => prev.filter((s) => s.id !== id));
    return { error };
  }, []);

  return { stories, loading, refresh, addStory, removeStory };
}
