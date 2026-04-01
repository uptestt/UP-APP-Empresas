import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { supabase } from './supabase';

export async function registerPushToken(userId: string) {
  try {
    if (Platform.OS === 'web') return;
    if (!Device.isDevice) {
      console.log('[Push] Simulador detectado — notificações push não disponíveis');
      return;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowCriticalAlerts: true,
        },
      });
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('[Push] Permissão negada — notificações desativadas');
      return;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Novos Pedidos',
        description: 'Alertas de novos pedidos recebidos',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 200, 300],
        lightColor: '#E8581A',
        sound: 'new-order.wav',
        enableVibrate: true,
        showBadge: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
      });
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Geral',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: 'default',
      });
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenOptions = projectId ? { projectId } : undefined;
    const tokenData = await Notifications.getExpoPushTokenAsync(tokenOptions);
    const token = tokenData?.data;
    if (!token) {
      console.warn('[Push] Token vazio — notificações podem não funcionar');
      return;
    }

    const { error } = await supabase
      .from('push_tokens')
      .upsert(
        {
          user_id: userId,
          token,
          platform: Platform.OS,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (error) {
      console.warn('[Push] Erro ao salvar token:', error.message);
    } else {
      console.log('[Push] Token registrado com sucesso');
    }
  } catch (err) {
    console.warn('[Push] Erro ao registrar token:', err);
  }
}

export async function unregisterPushToken(userId: string) {
  try {
    if (Platform.OS === 'web') return;
    await supabase.from('push_tokens').delete().eq('user_id', userId);
  } catch {
    // silently ignore
  }
}
