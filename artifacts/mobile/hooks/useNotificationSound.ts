import { useCallback } from 'react';
import { useAudioPlayer } from 'expo-audio';

const notificationSource = require('../assets/sounds/new-order.wav');

export function useNotificationSound() {
  const player = useAudioPlayer(notificationSource);

  const play = useCallback(async () => {
    try {
      player.seekTo(0);
      player.play();
    } catch (e) {
      // Ignore playback errors (e.g. web preview without audio support)
    }
  }, [player]);

  return { play };
}
