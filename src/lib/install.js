import { computed, ref, shallowRef } from 'vue';

const ua = navigator.userAgent;

/** iPhone/iPad (iPadOS представляется как Mac с тачскрином). */
export const isIos = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const standaloneQuery = window.matchMedia('(display-mode: standalone)');

/** Приложение уже запущено как установленное (с домашнего экрана). */
export const isStandalone = ref(standaloneQuery.matches || navigator.standalone === true);
standaloneQuery.addEventListener('change', (e) => {
  isStandalone.value = e.matches;
});

// Chrome/Edge/Samsung Internet: событие приходит, когда приложение можно установить.
// Модуль импортируется в main.js до монтирования, чтобы не пропустить его.
const deferredPrompt = shallowRef(null);
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt.value = e;
});
window.addEventListener('appinstalled', () => {
  deferredPrompt.value = null;
});

/** Показывать ли кнопку установки. В Safari на iOS нет API — там показываем инструкцию. */
export const canInstall = computed(() => !isStandalone.value && (!!deferredPrompt.value || isIos));

/** Открыть системный диалог установки. Возвращает false, если нужен ручной путь (iOS). */
export async function promptInstall() {
  const e = deferredPrompt.value;
  if (!e) return false;
  e.prompt();
  await e.userChoice;
  deferredPrompt.value = null;
  return true;
}
