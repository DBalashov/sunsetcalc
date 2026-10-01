import { ref } from 'vue';

export const MOBILE_QUERY = '(max-width: 768px)';

const mql = window.matchMedia(MOBILE_QUERY);

/** true на узких экранах (телефоны, узкие окна). Общий реактивный флаг. */
export const isMobile = ref(mql.matches);
mql.addEventListener('change', (e) => {
  isMobile.value = e.matches;
});
