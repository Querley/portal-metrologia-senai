export async function inicializarNotificacoesMobile(): Promise<string | null> {
  if (typeof window === 'undefined' || !('Notification' in window)) return null;
  try {
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  } catch {
    // Ignora bloqueios de permissão automática em navegadores
  }
  return null;
}

export async function dispararNotificacaoLocal(titulo: string, corpo: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  try {
    if (Notification.permission === 'granted') {
      new Notification(titulo, { body: corpo });
    }
  } catch {
    // Fallback silencioso
  }
}
