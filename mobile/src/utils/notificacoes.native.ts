import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

let handlerConfigurado = false;

function garantirHandler(): void {
  if (handlerConfigurado) return;
  handlerConfigurado = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

export async function inicializarNotificacoesMobile(): Promise<string | null> {
  garantirHandler();

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('metrologia-senai', {
      name: 'Portal de Metrologia SENAI',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0072b2',
    });
  }

  const { status: statusAtual } = await Notifications.getPermissionsAsync();
  let statusFinal = statusAtual;
  if (statusAtual !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    statusFinal = status;
  }
  if (statusFinal !== 'granted') return null;

  try {
    const token = await Notifications.getExpoPushTokenAsync();
    return token.data ?? null;
  } catch {
    // Em builds sem google-services.json/EAS projectId, notificações locais continuam funcionando normalmente
    return null;
  }
}

export async function dispararNotificacaoLocal(titulo: string, corpo: string): Promise<void> {
  garantirHandler();
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: titulo,
        body: corpo,
        sound: true,
      },
      trigger: null,
    });
  } catch {
    // Ignora caso permissão tenha sido negada pelo usuário
  }
}
