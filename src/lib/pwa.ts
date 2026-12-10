import { registerSW } from 'virtual:pwa-register'

/**
 * Atualização automática do app instalado (TD-15).
 * Verifica nova versão ao abrir, ao voltar para o app (iPhone retoma em vez de recarregar)
 * e a cada hora; quando há versão nova, recarrega sozinho.
 */
export function setupAutoUpdate() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => { if (navigator.onLine) reg.update().catch(() => undefined) }
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
      setInterval(check, 60 * 60 * 1000)
    },
  })
}
