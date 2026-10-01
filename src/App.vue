<script setup>
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { usePrimeVue } from 'primevue/config';
import Toast from 'primevue/toast';
import { useToast } from 'primevue/usetoast';
import SunMap from './components/SunMap.vue';
import SidePanel from './components/SidePanel.vue';
import CompassControl from './components/CompassControl.vue';
import { heading } from './lib/compass';
import { locale, primeLocales, t } from './lib/i18n';
import { isMobile } from './lib/media';
import { computeDay, minutesOfDay, sunPosition, timeZoneAt, todayIn, zonedToDate } from './lib/sun';

const FALLBACK = { lat: 55.7558, lng: 37.6173 }; // Москва — если геолокация недоступна

const toast = useToast();
const primevue = usePrimeVue();
watch(locale, (l) => {
  primevue.config.locale = primeLocales[l];
});
const mapRef = ref(null);

const point = shallowRef({ ...FALLBACK });
const userLocation = shallowRef(null);
const locating = ref(false);

const tz = computed(() => timeZoneAt(point.value.lat, point.value.lng));

// Дата в DatePicker хранится как локальная полночь браузера; используются только её Y/M/D
const date = ref(new Date());
const day = computed(() => ({ y: date.value.getFullYear(), m: date.value.getMonth(), d: date.value.getDate() }));

const minutes = ref(minutesOfDay(new Date(), tz.value));

const result = computed(() => computeDay(point.value.lat, point.value.lng, day.value, tz.value));

const moment = computed(() => zonedToDate(day.value.y, day.value.m, day.value.d, Math.floor(minutes.value / 60), minutes.value % 60, tz.value));
const sun = computed(() => ({ time: moment.value, ...sunPosition(moment.value, point.value.lat, point.value.lng) }));

function isToday() {
  const t = todayIn(tz.value);
  return t.y === day.value.y && t.m === day.value.m && t.d === day.value.d;
}

function setPoint(latlng) {
  const wasToday = isToday();
  point.value = { lat: latlng.lat, lng: latlng.lng };
  if (wasToday) goNow();
}

function goNow() {
  const today = todayIn(tz.value);
  date.value = new Date(today.y, today.m, today.d);
  minutes.value = minutesOfDay(new Date(), tz.value);
}

function locate() {
  if (!('geolocation' in navigator)) {
    toast.add({ severity: 'warn', summary: t('geo.unsupported'), detail: t('geo.unsupportedDetail'), life: 5000 });
    return;
  }
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locating.value = false;
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      userLocation.value = { lat, lng, accuracy };
      setPoint({ lat, lng });
      mapRef.value?.flyTo(lat, lng, 14);
    },
    (err) => {
      locating.value = false;
      toast.add({
        severity: 'warn',
        summary: t('geo.failed'),
        detail: err.code === err.PERMISSION_DENIED ? t('geo.denied') : err.message,
        life: 6000,
      });
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
  );
}

onMounted(locate);
</script>

<template>
  <Toast :position="isMobile ? 'top-center' : 'top-right'" />
  <SunMap ref="mapRef" :point="point" :day="result" :sun="sun" :tz="tz" :user-location="userLocation" :heading="heading" @pick="setPoint" />
  <CompassControl :day="result" />
  <SidePanel
    v-model:date="date"
    v-model:minutes="minutes"
    :point="point"
    :tz="tz"
    :day="result"
    :sun="sun"
    :locating="locating"
    :has-user-location="!!userLocation"
    @locate="locate"
    @now="goNow"
  />
</template>
