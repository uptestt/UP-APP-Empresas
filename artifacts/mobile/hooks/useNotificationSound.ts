import { useEffect, useRef, useCallback } from 'react';
import { Audio } from 'expo-av';

export function useNotificationSound() {
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    let sound: Audio.Sound;
    (async () => {
      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
        const { sound: s } = await Audio.Sound.createAsync(
          require('../assets/sounds/new-order.wav'),
          { shouldPlay: false }
        );
        sound = s;
        soundRef.current = sound;
      } catch (e) {
        // Silently ignore if audio fails (e.g. web preview)
      }
    })();
    return () => {
      sound?.unloadAsync().catch(() => {});
    };
  }, []);

  const play = useCallback(async () => {
    try {
      const s = soundRef.current;
      if (!s) return;
      await s.setPositionAsync(0);
      await s.playAsync();
    } catch (e) {
      // Ignore playback errors
    }
  }, []);

  return { play };
}
