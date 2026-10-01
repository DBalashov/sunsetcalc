import { createApp } from 'vue';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import Aura from '@primeuix/themes/aura';

import 'leaflet/dist/leaflet.css';
import 'primeicons/primeicons.css';
import './style.css';

import App from './App.vue';
import { locale, primeLocales } from './lib/i18n';

createApp(App)
  .use(PrimeVue, {
    theme: {
      preset: Aura,
      options: { darkModeSelector: 'system' },
    },
    locale: primeLocales[locale.value],
  })
  .use(ToastService)
  .mount('#app');
