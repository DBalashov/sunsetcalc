<script setup>
import { computed } from 'vue';
import Button from 'primevue/button';
import DatePicker from 'primevue/datepicker';
import Slider from 'primevue/slider';
import Divider from 'primevue/divider';
import Message from 'primevue/message';
import {
  browserTimeZone, compassPoint, dayShift, formatDelta, formatDuration, formatOffset, formatTime, isValid,
} from '../lib/sun';

const props = defineProps({
  point: { type: Object, required: true },
  tz: { type: String, required: true },
  day: { type: Object, required: true },
  sun: { type: Object, required: true },
  locating: Boolean,
  hasUserLocation: Boolean,
});
const emit = defineEmits(['locate', 'now']);

const date = defineModel('date', { type: Date, required: true });
const minutes = defineModel('minutes', { type: Number, required: true });

const noonTime = computed(() => props.day.noon.time);
const offset = computed(() => formatOffset(props.tz, noonTime.value));
const browserDiffers = computed(() => formatOffset(browserTimeZone, noonTime.value) !== offset.value);

const coords = computed(() => {
  const { lat, lng } = props.point;
  return `${Math.abs(lat).toFixed(5)}° ${lat >= 0 ? 'с.ш.' : 'ю.ш.'}, ${Math.abs(lng).toFixed(5)}° ${lng >= 0 ? 'в.д.' : 'з.д.'}`;
});

const longDate = computed(() =>
  date.value.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
);

function t(d) {
  return formatTime(d, props.tz);
}

/** Время события в часовом поясе браузера (если он отличается от пояса точки). */
function local(d) {
  if (!isValid(d)) return '';
  const shift = dayShift(d, props.tz, browserTimeZone);
  return formatTime(d, browserTimeZone) + (shift ? ` (${shift > 0 ? '+' : '−'}${Math.abs(shift)} д)` : '');
}

function range(a, b) {
  return isValid(a) && isValid(b) ? `${t(a)} – ${t(b)}` : '—';
}

function shiftDay(n) {
  const d = new Date(date.value);
  d.setDate(d.getDate() + n);
  date.value = d;
}

const timeLabel = computed(() => {
  const h = Math.floor(minutes.value / 60);
  const m = minutes.value % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
});

const sunState = computed(() => {
  const a = props.sun.altitude;
  if (a > 6) return 'День';
  if (a > -0.833) return 'Золотой час';
  if (a > -6) return 'Гражданские сумерки';
  if (a > -12) return 'Навигационные сумерки';
  if (a > -18) return 'Астрономические сумерки';
  return 'Ночь';
});
</script>

<template>
  <aside class="panel">
    <header class="head">
      <div class="logo"><i class="pi pi-sun" /></div>
      <div>
        <h1>SunSetCalc</h1>
        <p>Кликните по карте, чтобы выбрать точку</p>
      </div>
    </header>

    <section class="location">
      <div class="coords">
        <i class="pi pi-map-marker" />
        <span>{{ coords }}</span>
      </div>
      <div class="tz">
        <i class="pi pi-clock" />
        <span>{{ tz }} · {{ offset }}</span>
      </div>
      <Button
        :label="hasUserLocation ? 'К моему местоположению' : 'Определить моё местоположение'"
        icon="pi pi-compass"
        size="small"
        severity="secondary"
        outlined
        :loading="locating"
        @click="emit('locate')"
      />
    </section>

    <Divider />

    <section>
      <div class="date-row">
        <Button icon="pi pi-chevron-left" text rounded aria-label="Предыдущий день" @click="shiftDay(-1)" />
        <div class="date-title">{{ longDate }}</div>
        <Button icon="pi pi-chevron-right" text rounded aria-label="Следующий день" @click="shiftDay(1)" />
      </div>
      <DatePicker v-model="date" inline class="calendar" />
      <Button label="Сегодня, сейчас" icon="pi pi-calendar" size="small" text class="today" @click="emit('now')" />
    </section>

    <Divider />

    <Message v-if="day.polar === 'day'" severity="warn" icon="pi pi-sun">Полярный день — солнце не заходит</Message>
    <Message v-else-if="day.polar === 'night'" severity="info" icon="pi pi-moon">Полярная ночь — солнце не восходит</Message>

    <section v-else class="events">
      <div class="event sunrise">
        <div class="ev-title"><i class="pi pi-arrow-up" /> Рассвет</div>
        <div class="ev-time">{{ t(day.sunrise?.time) }}</div>
        <div class="ev-az">{{ day.sunrise.bearing.toFixed(1) }}° · {{ compassPoint(day.sunrise.bearing) }}</div>
        <div v-if="browserDiffers" class="ev-local">у вас {{ local(day.sunrise.time) }}</div>
      </div>
      <div class="event sunset">
        <div class="ev-title"><i class="pi pi-arrow-down" /> Закат</div>
        <div class="ev-time">{{ t(day.sunset?.time) }}</div>
        <div class="ev-az">{{ day.sunset.bearing.toFixed(1) }}° · {{ compassPoint(day.sunset.bearing) }}</div>
        <div v-if="browserDiffers" class="ev-local">у вас {{ local(day.sunset.time) }}</div>
      </div>
    </section>

    <dl class="details">
      <dt>Солнечный полдень</dt>
      <dd>{{ t(day.noon.time) }} · высота {{ day.noon.altitude.toFixed(1) }}°</dd>
      <dt>Продолжительность дня</dt>
      <dd>
        {{ formatDuration(day.dayLength) }}
        <span class="delta" :class="{ up: day.dayLengthDelta > 0, down: day.dayLengthDelta < 0 }">{{ formatDelta(day.dayLengthDelta) }}</span>
      </dd>
      <dt>Золотой час утром</dt>
      <dd>{{ range(day.sunrise?.time, day.goldenMorningEnd) }}</dd>
      <dt>Золотой час вечером</dt>
      <dd>{{ range(day.goldenEveningStart, day.sunset?.time) }}</dd>
      <dt>Гражданские сумерки</dt>
      <dd>{{ range(day.dawn, day.sunrise?.time) }}<br />{{ range(day.sunset?.time, day.dusk) }}</dd>
    </dl>

    <Divider />

    <section class="sun-now">
      <div class="sun-head">
        <span>Положение солнца в</span>
        <b class="clock">{{ timeLabel }}</b>
        <Button label="Сейчас" size="small" text @click="emit('now')" />
      </div>
      <Slider v-model="minutes" :min="0" :max="1439" :step="5" class="slider" />
      <div class="sun-values">
        <div><span>Азимут</span><b>{{ sun.bearing.toFixed(1) }}° {{ compassPoint(sun.bearing) }}</b></div>
        <div><span>Высота</span><b>{{ sun.altitude.toFixed(1) }}°</b></div>
        <div><span>Фаза</span><b>{{ sunState }}</b></div>
      </div>
    </section>

    <footer class="legend">
      <span><i class="dot" style="background: #f59e0b" /> рассвет</span>
      <span><i class="dot" style="background: #e11d48" /> закат</span>
      <span><i class="dot" style="background: #fbbf24" /> путь солнца</span>
      <span><i class="dot" style="background: #1e293b" /> тень</span>
    </footer>
  </aside>
</template>

<style scoped>
.panel {
  position: absolute;
  top: 20px;
  left: 20px;
  bottom: 20px;
  z-index: 1000;
  width: 440px;
  overflow-y: auto;
  padding: 24px;
  border-radius: 18px;
  background: color-mix(in srgb, var(--p-content-background) 92%, transparent);
  backdrop-filter: blur(10px);
  color: var(--p-text-color);
  box-shadow: 0 12px 40px rgb(0 0 0 / 0.22);
  cursor: default;
}

.head { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; }
.logo {
  display: grid; place-items: center;
  width: 48px; height: 48px; border-radius: 14px;
  background: linear-gradient(135deg, #fbbf24, #e11d48);
  color: #fff;
}
.logo .pi { font-size: 24px; }
h1 { margin: 0; font-size: 22px; font-weight: 700; }
.head p { margin: 2px 0 0; color: var(--p-text-muted-color); font-size: 13px; }

.location { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.coords, .tz { display: flex; gap: 8px; align-items: center; font-size: 14px; }
.coords span { font-variant-numeric: tabular-nums; font-weight: 600; }
.tz { color: var(--p-text-muted-color); }
.location :deep(.p-button) { margin-top: 6px; }

.date-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.date-title { font-weight: 600; font-size: 15px; text-transform: capitalize; }
.calendar { width: 100%; }
.calendar :deep(.p-datepicker-panel) { width: 100%; border: none; padding: 0; background: transparent; }
.today { margin-top: 4px; }

.events { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.event { padding: 14px 16px; border-radius: 14px; color: #fff; }
.event.sunrise { background: linear-gradient(160deg, #fbbf24, #d97706); }
.event.sunset { background: linear-gradient(160deg, #fb7185, #9f1239); }
.ev-title { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.95; display: flex; gap: 6px; align-items: center; }
.ev-title .pi { font-size: 12px; }
.ev-time { font-size: 34px; font-weight: 700; line-height: 1.15; margin: 4px 0; font-variant-numeric: tabular-nums; }
.ev-az { font-size: 15px; font-weight: 600; }
.ev-local { font-size: 12px; opacity: 0.85; margin-top: 4px; }

.details {
  display: grid; grid-template-columns: auto 1fr; gap: 8px 16px;
  margin: 18px 0 0; font-size: 14px;
}
.details dt { color: var(--p-text-muted-color); }
.details dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; }
.delta { margin-left: 6px; font-size: 12px; color: var(--p-text-muted-color); }
.delta.up { color: #16a34a; }
.delta.down { color: #dc2626; }

.sun-head { display: flex; align-items: center; gap: 10px; font-size: 14px; }
.sun-head .clock { font-size: 22px; font-variant-numeric: tabular-nums; }
.sun-head :deep(.p-button) { margin-left: auto; }
.slider { margin: 16px 6px 18px; }
.sun-values { display: grid; grid-template-columns: 1fr 1fr 1.4fr; gap: 10px; }
.sun-values div { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 12px; background: var(--p-content-hover-background); }
.sun-values span { font-size: 12px; color: var(--p-text-muted-color); }
.sun-values b { font-size: 14px; font-variant-numeric: tabular-nums; }

.legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 20px; font-size: 12px; color: var(--p-text-muted-color); }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.dot { display: inline-block; width: 14px; height: 4px; border-radius: 2px; }
</style>
