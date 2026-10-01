import * as SunCalc from 'suncalc';
import tzLookup from 'tz-lookup';
import { intlLocale, t } from './i18n';

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;

export const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** IANA-таймзона для координат (оффлайн, по полигонам tz-lookup). */
export function timeZoneAt(lat, lng) {
  try {
    return tzLookup(lat, lng);
  } catch {
    return browserTimeZone;
  }
}

const partsFormatters = new Map();
function partsFormatter(tz) {
  let f = partsFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    partsFormatters.set(tz, f);
  }
  return f;
}

/** Календарные поля момента времени в заданной таймзоне. */
export function zonedParts(date, tz) {
  const p = {};
  for (const { type, value } of partsFormatter(tz).formatToParts(date)) p[type] = +value;
  return { y: p.year, m: p.month - 1, d: p.day, h: p.hour, mi: p.minute, s: p.second };
}

/** Смещение таймзоны относительно UTC в мс для момента времени. */
export function tzOffset(tz, date) {
  const p = zonedParts(date, tz);
  const asUtc = Date.UTC(p.y, p.m, p.d, p.h, p.mi, p.s);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Локальное время (y, m, d, h, mi) в таймзоне tz -> Date (UTC-момент). */
export function zonedToDate(y, m, d, h, mi, tz) {
  const guess = Date.UTC(y, m, d, h, mi);
  let ts = guess - tzOffset(tz, new Date(guess));
  // повторная коррекция на случай перехода летнего времени
  ts = guess - tzOffset(tz, new Date(ts));
  return new Date(ts);
}

export function todayIn(tz) {
  const p = zonedParts(new Date(), tz);
  return { y: p.y, m: p.m, d: p.d };
}

export function minutesOfDay(date, tz) {
  const p = zonedParts(date, tz);
  return p.h * 60 + p.mi;
}

const timeFormatters = new Map();
export function formatTime(date, tz, withSeconds = false) {
  if (!isValid(date)) return '—';
  const lang = intlLocale();
  const key = `${lang}|${tz}|${withSeconds}`;
  let f = timeFormatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(lang, {
      timeZone: tz,
      hourCycle: 'h23',
      hour: '2-digit', minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : {}),
    });
    timeFormatters.set(key, f);
  }
  return f.format(date);
}

/** Сдвиг календарного дня в tz2 относительно tz1 для момента (-1, 0, +1). */
export function dayShift(date, tz1, tz2) {
  const a = zonedParts(date, tz1);
  const b = zonedParts(date, tz2);
  return Math.round((Date.UTC(b.y, b.m, b.d) - Date.UTC(a.y, a.m, a.d)) / DAY);
}

export function formatOffset(tz, date) {
  const off = Math.round(tzOffset(tz, date) / MIN);
  const sign = off < 0 ? '−' : '+';
  const abs = Math.abs(off);
  const hh = Math.floor(abs / 60);
  const mm = abs % 60;
  return `UTC${sign}${hh}${mm ? ':' + String(mm).padStart(2, '0') : ''}`;
}

export function formatDuration(ms) {
  const total = Math.round(ms / MIN);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h} ${t('units.h')} ${String(m).padStart(2, '0')} ${t('units.min')}`;
}

export function formatDelta(ms) {
  const sec = Math.round(ms / 1000);
  const u = t('units');
  if (sec === 0) return `±0 ${u.s}`;
  const sign = sec > 0 ? '+' : '−';
  const abs = Math.abs(sec);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${sign}${m ? `${m} ${u.min} ` : ''}${s} ${u.s}`;
}

export function isValid(date) {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

export function compassPoint(bearing) {
  return t('compass')[Math.round(bearing / 22.5) % 16];
}

export function sunPosition(date, lat, lng) {
  // SunCalc 2.x: азимут в градусах от севера по часовой, высота в градусах (с учётом рефракции)
  const p = SunCalc.getPosition(date, lat, lng);
  return { bearing: p.azimuth, altitude: p.altitude };
}

function event(date, lat, lng) {
  if (!isValid(date)) return null;
  return { time: date, ...sunPosition(date, lat, lng) };
}

function polarState(times) {
  if (times.alwaysUp) return 'day';
  if (times.alwaysDown) return 'night';
  // переходный день у полярного круга, когда одно из событий не наступает
  if (!isValid(times.sunrise) || !isValid(times.sunset)) return 'day';
  return null;
}

function dayLength(times, polar) {
  if (polar === 'day') return DAY;
  if (polar === 'night') return 0;
  return times.sunset - times.sunrise;
}

/**
 * Полный расчёт солнечного дня для точки.
 * day = { y, m, d } — календарная дата в таймзоне точки tz.
 */
export function computeDay(lat, lng, day, tz) {
  const start = zonedToDate(day.y, day.m, day.d, 0, 0, tz);
  const end = zonedToDate(day.y, day.m, day.d + 1, 0, 0, tz);
  const noonRef = zonedToDate(day.y, day.m, day.d, 12, 0, tz);

  const times = SunCalc.getTimes(noonRef, lat, lng);
  const noon = event(times.solarNoon, lat, lng);

  const polar = polarState(times);

  const prevTimes = SunCalc.getTimes(new Date(noonRef.getTime() - DAY), lat, lng);
  const prevPolar = polarState(prevTimes);

  const length = dayLength(times, polar);
  const delta = length - dayLength(prevTimes, prevPolar);

  // траектория солнца над горизонтом, шаг 5 минут, разбитая на непрерывные участки
  const path = [];
  let segment = null;
  for (let t = start.getTime(); t <= end.getTime(); t += 5 * MIN) {
    const pos = sunPosition(new Date(t), lat, lng);
    if (pos.altitude > -0.833) {
      if (!segment) path.push((segment = []));
      segment.push({ t, ...pos, altitude: Math.max(pos.altitude, 0) });
    } else {
      segment = null;
    }
  }

  return {
    start,
    end,
    polar,
    sunrise: event(times.sunrise, lat, lng),
    sunset: event(times.sunset, lat, lng),
    noon,
    nadir: event(times.nadir, lat, lng),
    dawn: times.dawn,
    dusk: times.dusk,
    nauticalDawn: times.nauticalDawn,
    nauticalDusk: times.nauticalDusk,
    goldenMorningEnd: times.goldenHourEnd,
    goldenEveningStart: times.goldenHour,
    dayLength: length,
    dayLengthDelta: delta,
    path,
  };
}
