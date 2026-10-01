<script setup>
import { computed, onBeforeUnmount } from 'vue';
import Button from 'primevue/button';
import { useToast } from 'primevue/usetoast';
import {
  compassActive, compassDebug, compassSupported, debugInfo, heading, startCompass, stopCompass, turnAngle,
} from '../lib/compass';
import { compassPoint } from '../lib/sun';
import { t } from '../lib/i18n';

const props = defineProps({
  day: { type: Object, required: true },
});

const toast = useToast();

async function toggle() {
  if (compassActive.value) {
    stopCompass();
    return;
  }
  const err = await startCompass();
  if (err) {
    toast.add({ severity: 'warn', summary: t(`compassUi.${err}`), detail: t(`compassUi.${err}Detail`), life: 6000 });
  }
}

onBeforeUnmount(stopCompass);

function hint(target) {
  const d = Math.round(turnAngle(heading.value, target));
  if (Math.abs(d) <= 3) return t('compassUi.ahead');
  return d > 0 ? `${d}° →` : `← ${-d}°`;
}

const targets = computed(() => {
  if (heading.value === null || props.day.polar) return [];
  return [
    { cls: 'sunrise', icon: 'pi pi-arrow-up', label: t('sunrise'), text: hint(props.day.sunrise.bearing) },
    { cls: 'sunset', icon: 'pi pi-arrow-down', label: t('sunset'), text: hint(props.day.sunset.bearing) },
  ];
});
</script>

<template>
  <div v-if="compassSupported" class="compass" :class="{ active: compassActive }">
    <Button
      icon="pi pi-compass"
      rounded
      :severity="compassActive ? 'info' : 'secondary'"
      :aria-label="compassActive ? t('compassUi.off') : t('compassUi.on')"
      @click="toggle"
    />
    <template v-if="compassActive">
      <span v-if="heading === null" class="reading muted">{{ t('compassUi.waiting') }}</span>
      <template v-else>
        <span class="reading">{{ Math.round(heading) % 360 }}° {{ compassPoint(heading) }}</span>
        <span v-for="x in targets" :key="x.cls" class="target" :class="x.cls" :title="x.label">
          <i :class="x.icon" /> <b>{{ x.text }}</b>
        </span>
      </template>
    </template>
  </div>
  <div v-if="compassDebug && compassActive" class="compass-debug">
    {{ debugInfo }}<br />heading={{ heading === null ? 'null' : heading.toFixed(1) }}
  </div>
</template>

<style scoped>
.compass {
  position: absolute;
  top: calc(12px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 120px);
  border-radius: 999px;
  white-space: nowrap;
}
.compass.active {
  padding: 4px 12px 4px 4px;
  background: color-mix(in srgb, var(--p-content-background) 92%, transparent);
  backdrop-filter: blur(10px);
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.2);
}
.compass :deep(.p-button) {
  flex: none;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.2);
}
.reading {
  font-weight: 700;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}
.reading.muted {
  font-weight: 400;
  font-size: 13px;
  color: var(--p-text-muted-color);
}
.target {
  padding: 3px 9px;
  border-radius: 999px;
  color: #fff;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.target .pi { font-size: 10px; }
.target.sunrise { background: #d97706; }
.target.sunset { background: #e11d48; }
.compass-debug {
  position: absolute;
  top: calc(64px + env(safe-area-inset-top));
  left: 12px;
  right: 12px;
  z-index: 1000;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgb(0 0 0 / 0.75);
  color: #fff;
  font: 11px/1.4 ui-monospace, monospace;
  word-break: break-all;
}

/* на телефоне верх-право занят кнопками масштаба — прижимаемся влево */
@media (max-width: 768px) {
  .compass {
    left: calc(12px + env(safe-area-inset-left));
    transform: none;
    max-width: calc(100vw - 80px);
  }
  .compass.active { gap: 6px; padding-right: 8px; }
  .reading { font-size: 14px; }
}
</style>
