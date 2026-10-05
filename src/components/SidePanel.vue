<script setup>
import { computed, ref, watch } from 'vue';
import Button from 'primevue/button';
import DatePicker from 'primevue/datepicker';
import Slider from 'primevue/slider';
import Divider from 'primevue/divider';
import Message from 'primevue/message';
import SelectButton from 'primevue/selectbutton';
import Dialog from 'primevue/dialog';
import {
  browserTimeZone, compassPoint, dayShift, formatDelta, formatDuration, formatOffset, formatTime, isValid,
} from '../lib/sun';
import { LOCALES, intlLocale, locale, t } from '../lib/i18n';
import { isMobile } from '../lib/media';
import { canInstall, promptInstall } from '../lib/install';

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

// на телефоне панель по умолчанию свёрнута до краткой сводки, чтобы не закрывать карту
const collapsed = ref(isMobile.value);
watch(isMobile, (m) => {
  collapsed.value = m;
});

const iosHelp = ref(false);
async function install() {
  if (!(await promptInstall())) iosHelp.value = true;
}

const noonTime = computed(() => props.day.noon.time);
const offset = computed(() => formatOffset(props.tz, noonTime.value));
const browserDiffers = computed(() => formatOffset(browserTimeZone, noonTime.value) !== offset.value);

const coords = computed(() => {
  const { lat, lng } = props.point;
  return `${Math.abs(lat).toFixed(5)}° ${lat >= 0 ? t('lat.n') : t('lat.s')}, ${Math.abs(lng).toFixed(5)}° ${lng >= 0 ? t('lng.e') : t('lng.w')}`;
});

const longDate = computed(() =>
  date.value.toLocaleDateString(intlLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
);

function time(d) {
  return formatTime(d, props.tz);
}

/** Время события в часовом поясе браузера (если он отличается от пояса точки). */
function local(d) {
  if (!isValid(d)) return '';
  const shift = dayShift(d, props.tz, browserTimeZone);
  const suffix = shift ? ` (${shift > 0 ? '+' : '−'}${Math.abs(shift)} ${t('dayUnit')})` : '';
  return t('yourTime', { time: formatTime(d, browserTimeZone) + suffix });
}

function range(a, b) {
  return isValid(a) && isValid(b) ? `${time(a)} – ${time(b)}` : '—';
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
  if (a > 6) return t('phases.day');
  if (a > -0.833) return t('phases.golden');
  if (a > -6) return t('phases.civil');
  if (a > -12) return t('phases.nautical');
  if (a > -18) return t('phases.astro');
  return t('phases.night');
});
</script>

<template>
  <aside class="panel" :class="{ collapsed, mobile: isMobile }">
    <header class="head">
      <div class="logo"><i class="pi pi-sun" /></div>
      <div class="head-text">
        <h1>SunsetCalc</h1>
        <p>{{ t('hint') }}</p>
      </div>
      <SelectButton
        v-model="locale"
        :options="LOCALES"
        option-label="label"
        option-value="code"
        :allow-empty="false"
        size="small"
        class="lang"
      />
      <Button
        v-if="canInstall"
        v-tooltip.bottom="t('install.button')"
        icon="pi pi-download"
        text
        rounded
        :aria-label="t('install.button')"
        @click="install"
      />
      <Button
        :icon="collapsed ? (isMobile ? 'pi pi-chevron-up' : 'pi pi-chevron-down') : (isMobile ? 'pi pi-chevron-down' : 'pi pi-chevron-up')"
        text
        rounded
        severity="secondary"
        :aria-label="collapsed ? t('expand') : t('collapse')"
        @click="collapsed = !collapsed"
      />
    </header>

    <!-- краткая сводка в свёрнутом виде -->
    <button v-if="collapsed" type="button" class="summary" @click="collapsed = false">
      <template v-if="day.polar">
        <i :class="day.polar === 'day' ? 'pi pi-sun' : 'pi pi-moon'" />
        {{ day.polar === 'day' ? t('polarDay') : t('polarNight') }}
      </template>
      <template v-else>
        <span class="chip sunrise"><i class="pi pi-arrow-up" /> {{ time(day.sunrise.time) }} · {{ day.sunrise.bearing.toFixed(0) }}°</span>
        <span class="chip sunset"><i class="pi pi-arrow-down" /> {{ time(day.sunset.time) }} · {{ day.sunset.bearing.toFixed(0) }}°</span>
      </template>
      <span class="summary-date">{{ date.toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short' }) }}</span>
    </button>

    <div v-show="!collapsed" class="body">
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
          :label="hasUserLocation ? t('toMyLocation') : t('locate')"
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
          <Button icon="pi pi-chevron-left" text rounded :aria-label="t('prevDay')" @click="shiftDay(-1)" />
          <div class="date-title">{{ longDate }}</div>
          <Button icon="pi pi-chevron-right" text rounded :aria-label="t('nextDay')" @click="shiftDay(1)" />
        </div>
        <DatePicker v-if="isMobile" v-model="date" show-icon fluid :manual-input="false" class="calendar-input" />
        <DatePicker v-else v-model="date" inline class="calendar" />
        <Button :label="t('todayNow')" icon="pi pi-calendar" size="small" text class="today" @click="emit('now')" />
      </section>

      <Divider />

      <Message v-if="day.polar === 'day'" severity="warn" icon="pi pi-sun">{{ t('polarDay') }}</Message>
      <Message v-else-if="day.polar === 'night'" severity="info" icon="pi pi-moon">{{ t('polarNight') }}</Message>

      <section v-else class="events">
        <div class="event sunrise">
          <div class="ev-title"><i class="pi pi-arrow-up" /> {{ t('sunrise') }}</div>
          <div class="ev-time">{{ time(day.sunrise.time) }}</div>
          <div class="ev-az">{{ day.sunrise.bearing.toFixed(1) }}° · {{ compassPoint(day.sunrise.bearing) }}</div>
          <div v-if="browserDiffers" class="ev-local">{{ local(day.sunrise.time) }}</div>
        </div>
        <div class="event sunset">
          <div class="ev-title"><i class="pi pi-arrow-down" /> {{ t('sunset') }}</div>
          <div class="ev-time">{{ time(day.sunset.time) }}</div>
          <div class="ev-az">{{ day.sunset.bearing.toFixed(1) }}° · {{ compassPoint(day.sunset.bearing) }}</div>
          <div v-if="browserDiffers" class="ev-local">{{ local(day.sunset.time) }}</div>
        </div>
      </section>

      <dl class="details">
        <dt>{{ t('solarNoon') }}</dt>
        <dd>{{ time(day.noon.time) }} · {{ t('altitudeShort', { deg: day.noon.altitude.toFixed(1) }) }}</dd>
        <dt>{{ t('dayLength') }}</dt>
        <dd>
          {{ formatDuration(day.dayLength) }}
          <span class="delta" :class="{ up: day.dayLengthDelta > 0, down: day.dayLengthDelta < 0 }">{{ formatDelta(day.dayLengthDelta) }}</span>
        </dd>
        <dt>{{ t('goldenMorning') }}</dt>
        <dd>{{ range(day.sunrise?.time, day.goldenMorningEnd) }}</dd>
        <dt>{{ t('goldenEvening') }}</dt>
        <dd>{{ range(day.goldenEveningStart, day.sunset?.time) }}</dd>
        <dt>{{ t('civilTwilight') }}</dt>
        <dd>{{ range(day.dawn, day.sunrise?.time) }}<br />{{ range(day.sunset?.time, day.dusk) }}</dd>
      </dl>

      <Divider />

      <section class="sun-now">
        <div class="sun-head">
          <span>{{ t('sunAt') }}</span>
          <b class="clock">{{ timeLabel }}</b>
          <Button :label="t('now')" size="small" text @click="emit('now')" />
        </div>
        <Slider v-model="minutes" :min="0" :max="1439" :step="5" class="slider" />
        <div class="sun-values">
          <div><span>{{ t('azimuth') }}</span><b>{{ sun.bearing.toFixed(1) }}° {{ compassPoint(sun.bearing) }}</b></div>
          <div><span>{{ t('altitude') }}</span><b>{{ sun.altitude.toFixed(1) }}°</b></div>
          <div><span>{{ t('phase') }}</span><b>{{ sunState }}</b></div>
        </div>
      </section>

      <footer class="legend">
        <span><i class="dot" style="background: #f59e0b" /> {{ t('legend.sunrise') }}</span>
        <span><i class="dot" style="background: #e11d48" /> {{ t('legend.sunset') }}</span>
        <span><i class="dot" style="background: #fbbf24" /> {{ t('legend.path') }}</span>
        <span><i class="dot" style="background: #1e293b" /> {{ t('legend.shadow') }}</span>
      </footer>
    </div>
  </aside>

  <Dialog v-model:visible="iosHelp" modal :header="t('install.iosTitle')" :style="{ width: '26rem', maxWidth: 'calc(100vw - 32px)' }">
    <p class="ios-intro">{{ t('install.iosIntro') }}</p>
    <ol class="ios-steps">
      <li><i class="pi pi-upload" /> {{ t('install.iosStep1') }}</li>
      <li><i class="pi pi-plus-circle" /> {{ t('install.iosStep2') }}</li>
      <li><i class="pi pi-check" /> {{ t('install.iosStep3') }}</li>
    </ol>
    <p class="ios-note">{{ t('install.iosNote') }}</p>
    <template #footer>
      <Button :label="t('install.ok')" @click="iosHelp = false" />
    </template>
  </Dialog>
</template>

<style scoped>
.panel {
  position: absolute;
  top: calc(20px + env(safe-area-inset-top));
  left: calc(20px + env(safe-area-inset-left));
  z-index: 1000;
  display: flex;
  flex-direction: column;
  width: 440px;
  max-height: calc(100dvh - 40px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  box-sizing: border-box;
  padding: 24px;
  border-radius: 18px;
  background: color-mix(in srgb, var(--p-content-background) 92%, transparent);
  backdrop-filter: blur(10px);
  color: var(--p-text-color);
  box-shadow: 0 12px 40px rgb(0 0 0 / 0.22);
  cursor: default;
}
.body {
  overflow-y: auto;
  margin: 0 -24px -24px;
  padding: 18px 24px 24px;
}

.head { display: flex; align-items: center; gap: 14px; }
.head-text { flex: 1; min-width: 0; }
.logo {
  flex: none;
  display: grid; place-items: center;
  width: 48px; height: 48px; border-radius: 14px;
  background: linear-gradient(135deg, #fbbf24, #e11d48);
  color: #fff;
}
.logo .pi { font-size: 24px; }
h1 { margin: 0; font-size: 22px; font-weight: 700; }
.head p { margin: 2px 0 0; color: var(--p-text-muted-color); font-size: 13px; }
.lang { flex: none; }

.summary {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  margin-top: 14px; padding: 0;
  border: none; background: none; color: inherit; font: inherit; font-size: 15px;
  text-align: left; cursor: pointer;
}
.chip {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 12px; border-radius: 999px;
  color: #fff; font-weight: 700; font-variant-numeric: tabular-nums;
}
.chip .pi { font-size: 12px; }
.chip.sunrise { background: #d97706; }
.chip.sunset { background: #e11d48; }
.summary-date { margin-left: auto; color: var(--p-text-muted-color); font-size: 13px; }

.location { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.coords, .tz { display: flex; gap: 8px; align-items: center; font-size: 14px; }
.coords span { font-variant-numeric: tabular-nums; font-weight: 600; }
.tz { color: var(--p-text-muted-color); }
.location :deep(.p-button) { margin-top: 6px; }

.date-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.date-title { font-weight: 600; font-size: 15px; text-align: center; }
.date-title::first-letter { text-transform: uppercase; }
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
.delta { margin-left: 6px; font-size: 12px; color: var(--p-text-muted-color); white-space: nowrap; }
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

.ios-intro { margin: 0 0 12px; }
.ios-steps { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 10px; }
.ios-steps .pi { margin: 0 4px; color: var(--p-primary-color); }
.ios-note { margin: 14px 0 0; font-size: 13px; color: var(--p-text-muted-color); }

/* ---------- телефон: нижняя шторка на всю ширину ---------- */
.panel.mobile {
  top: auto;
  left: calc(8px + env(safe-area-inset-left));
  right: calc(8px + env(safe-area-inset-right));
  bottom: 8px;
  width: auto;
  max-height: 65dvh;
  padding: 14px 16px calc(14px + env(safe-area-inset-bottom));
  border-radius: 18px;
}
.panel.mobile .body {
  margin: 0 -16px -14px;
  padding: 14px 16px 16px;
}
.panel.mobile .head { gap: 10px; }
.panel.mobile .logo { width: 38px; height: 38px; border-radius: 11px; }
.panel.mobile .logo .pi { font-size: 19px; }
.panel.mobile h1 { font-size: 18px; }
.panel.mobile .head p { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.panel.mobile .summary { margin-top: 10px; font-size: 14px; }
.panel.mobile .coords, .panel.mobile .tz { font-size: 13px; }
.panel.mobile .events { gap: 8px; }
.panel.mobile .event { padding: 10px 12px; border-radius: 12px; }
.panel.mobile .ev-time { font-size: 28px; }
.panel.mobile .ev-az { font-size: 13px; }
.panel.mobile .details { font-size: 13px; gap: 6px 12px; }
.panel.mobile .sun-values { gap: 6px; }
.panel.mobile .sun-values div { padding: 8px 10px; }
.panel.mobile .sun-values b { font-size: 13px; }
.panel.mobile :deep(.p-divider) { margin: 12px 0; }
</style>
