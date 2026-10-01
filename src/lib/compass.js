import { ref } from 'vue';

const RAD = Math.PI / 180;

/** Есть ли датчики ориентации и сенсорный экран (на десктопе API есть, а данных нет). */
export const compassSupported =
  ('DeviceOrientationEvent' in window || 'AbsoluteOrientationSensor' in window) &&
  window.matchMedia('(pointer: coarse)').matches;

/** Курс телефона, градусы от севера по часовой; null — данных пока нет. */
export const heading = ref(null);
export const compassActive = ref(false);

/** Диагностика (?debug=1): источник данных и сырые значения последнего события. */
export const compassDebug = new URLSearchParams(location.search).has('debug');
export const debugInfo = ref('');

let smoothed = null;
let sensor = null;
let listening = false;

function screenAngle() {
  return screen.orientation?.angle ?? window.orientation ?? 0;
}

/**
 * Курс по горизонтальной проекции осей устройства в земной системе (x — восток, y — север).
 * back — задняя ось (куда смотрит камера), top — ось верхнего края экрана.
 * Телефон вертикально — берём камеру; горизонтально — верх экрана (как в Google Maps).
 * При наклоне «на себя» оба варианта совпадают, поэтому переход плавный.
 */
function headingFromAxes(back, top) {
  if (Math.hypot(back[0], back[1]) >= 0.35) return (Math.atan2(back[0], back[1]) / RAD + 360) % 360;
  return (Math.atan2(top[0], top[1]) / RAD + screenAngle() + 360) % 360;
}

/** Матрица поворота по углам Эйлера W3C DeviceOrientation (Z-X'-Y''), столбцы — оси устройства в земной СК. */
function headingFromEuler(alpha, beta, gamma) {
  const cA = Math.cos(alpha * RAD), sA = Math.sin(alpha * RAD);
  const cB = Math.cos(beta * RAD), sB = Math.sin(beta * RAD);
  const cG = Math.cos(gamma * RAD), sG = Math.sin(gamma * RAD);

  // ось Y устройства (верх экрана)
  const top = [-sA * cB, cA * cB];
  // ось −Z устройства (задняя сторона, камера)
  const back = [-(cA * sG + sA * sB * cG), -(sA * sG - cA * sB * cG)];
  return headingFromAxes(back, top);
}

/** То же по кватерниону AbsoluteOrientationSensor (устройство -> земная СК ENU). */
function headingFromQuaternion([x, y, z, w]) {
  const rotate = (vx, vy, vz) => {
    // v' = q * v * q^-1
    const ix = w * vx + y * vz - z * vy;
    const iy = w * vy + z * vx - x * vz;
    const iz = w * vz + x * vy - y * vx;
    const iw = -x * vx - y * vy - z * vz;
    return [
      ix * w + iw * -x + iy * -z - iz * -y,
      iy * w + iw * -y + iz * -x - ix * -z,
    ];
  };
  return headingFromAxes(rotate(0, 0, -1), rotate(0, 1, 0));
}

function push(h) {
  if (!Number.isFinite(h)) return;
  // сглаживание по кратчайшей дуге, чтобы конус не дрожал
  if (smoothed === null || !Number.isFinite(smoothed)) {
    smoothed = h;
  } else {
    const diff = ((h - smoothed + 540) % 360) - 180;
    smoothed = (smoothed + diff * 0.25 + 360) % 360;
  }
  heading.value = smoothed;
}

function onOrientation(e) {
  if (compassDebug) {
    const f = (v) => (typeof v === 'number' ? v.toFixed(0) : String(v));
    debugInfo.value = `${e.type.replace('deviceorientation', 'do')} abs=${e.absolute} a=${f(e.alpha)} b=${f(e.beta)} g=${f(e.gamma)} wk=${f(e.webkitCompassHeading)}`;
  }

  if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) {
    // iOS Safari: готовый магнитный курс верхнего края устройства
    push((e.webkitCompassHeading + screenAngle()) % 360);
    return;
  }
  // Android: абсолютные углы приходят в deviceorientationabsolute (или с absolute=true)
  const absolute = e.type === 'deviceorientationabsolute' || e.absolute === true;
  if (!absolute || typeof e.alpha !== 'number') return;
  if (sensor) stopSensor(); // события заработали — сенсор больше не нужен
  push(headingFromEuler(e.alpha, e.beta ?? 0, e.gamma ?? 0));
}

/** Запасной путь Chrome на Android: Generic Sensor API. */
async function startSensor() {
  if (!('AbsoluteOrientationSensor' in window)) return false;
  try {
    if (navigator.permissions) {
      const states = await Promise.all(
        ['accelerometer', 'gyroscope', 'magnetometer'].map((name) =>
          navigator.permissions.query({ name }).then((r) => r.state).catch(() => 'granted'),
        ),
      );
      if (compassDebug) debugInfo.value = `sensor permissions: ${states.join(', ')}`;
      if (states.includes('denied')) return false;
    }
    sensor = new window.AbsoluteOrientationSensor({ frequency: 30, referenceFrame: 'device' });
    sensor.addEventListener('reading', () => {
      if (compassDebug) debugInfo.value = `sensor q=${sensor.quaternion.map((v) => v.toFixed(2)).join(',')}`;
      push(headingFromQuaternion(sensor.quaternion));
    });
    sensor.addEventListener('error', (e) => {
      if (compassDebug) debugInfo.value = `sensor error: ${e.error?.name} ${e.error?.message}`;
      stopSensor();
    });
    sensor.start();
    return true;
  } catch (err) {
    if (compassDebug) debugInfo.value = `sensor init: ${err?.name} ${err?.message}`;
    sensor = null;
    return false;
  }
}

function stopSensor() {
  sensor?.stop();
  sensor = null;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Включить компас. Вызывать из обработчика клика: iOS спрашивает разрешение
 * только в ответ на действие пользователя.
 * Возвращает null при успехе или код ошибки: 'denied' | 'unavailable'.
 */
export async function startCompass() {
  if (!compassSupported) return 'unavailable';

  if (typeof window.DeviceOrientationEvent?.requestPermission === 'function') {
    try {
      if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return 'denied';
    } catch {
      return 'denied';
    }
  }

  smoothed = null;
  heading.value = null;
  debugInfo.value = compassDebug ? 'waiting for events…' : '';
  window.addEventListener('deviceorientationabsolute', onOrientation);
  window.addEventListener('deviceorientation', onOrientation);
  listening = true;
  compassActive.value = true;

  // нет абсолютных данных из событий — пробуем сенсор Chrome
  await wait(1500);
  if (!compassActive.value) return null;
  if (heading.value === null) await startSensor();

  await wait(2500);
  if (compassActive.value && heading.value === null) {
    // в режиме диагностики не выключаем, чтобы было видно, что приходит
    if (!compassDebug) stopCompass();
    return 'unavailable';
  }
  return null;
}

export function stopCompass() {
  if (listening) {
    window.removeEventListener('deviceorientationabsolute', onOrientation);
    window.removeEventListener('deviceorientation', onOrientation);
    listening = false;
  }
  stopSensor();
  compassActive.value = false;
  heading.value = null;
}

/** Угол поворота от текущего курса к цели: >0 — направо, <0 — налево. */
export function turnAngle(from, to) {
  return ((to - from + 540) % 360) - 180;
}
