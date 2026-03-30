import { Platform } from 'react-native';

function playBeep() {
  if (Platform.OS !== 'web') return;
  try {
    const AudioCtx =
      (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const play = (freq: number, start: number, duration: number, gain: number) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gainNode.gain.setValueAtTime(0, ctx.currentTime + start);
      gainNode.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };

    play(880, 0,    0.15, 0.4);
    play(1100, 0.18, 0.15, 0.4);
    play(1320, 0.36, 0.25, 0.5);
  } catch {
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'web') return false;
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export function showNewOrderNotification(orderId: string, total: number) {
  playBeep();

  if (Platform.OS !== 'web') return;
  if (!('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const notification = new Notification('Novo Pedido!', {
    body: `Pedido #${orderId.slice(0, 8).toUpperCase()} — R$ ${Number(total).toFixed(2)}`,
    icon: '/assets/images/icon.png',
    badge: '/assets/images/icon.png',
    tag: `order-${orderId}`,
    requireInteraction: true,
  });

  notification.onclick = () => {
    window.focus();
    notification.close();
  };

  setTimeout(() => notification.close(), 10000);
}
