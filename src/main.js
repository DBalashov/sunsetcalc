import { createApp } from 'vue';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import Tooltip from 'primevue/tooltip';
import Aura from '@primeuix/themes/aura';

import 'leaflet/dist/leaflet.css';
import 'primeicons/primeicons.css';
import './style.css';

import App from './App.vue';
import { locale, primeLocales } from './lib/i18n';
import './lib/install'; // ловит beforeinstallprompt до монтирования

createApp(App)
  .use(PrimeVue, {
    theme: {
      preset: Aura,
      options: { darkModeSelector: 'system' },
    },
    locale: primeLocales[locale.value],
  })
  .use(ToastService)
  .directive('tooltip', Tooltip)
  .mount('#app');
