import { ref, watch } from 'vue';

const STORAGE_KEY = 'sunsetcalc.locale';

export const LOCALES = [
  { code: 'ru', label: 'RU', intl: 'ru-RU' },
  { code: 'en', label: 'EN', intl: 'en-GB' },
];

const messages = {
  ru: {
    title: 'SunSetCalc — закат и рассвет на карте',
    hint: 'Кликните по карте, чтобы выбрать точку',
    lat: { n: 'с.ш.', s: 'ю.ш.' },
    lng: { e: 'в.д.', w: 'з.д.' },
    locate: 'Определить моё местоположение',
    toMyLocation: 'К моему местоположению',
    prevDay: 'Предыдущий день',
    nextDay: 'Следующий день',
    todayNow: 'Сегодня, сейчас',
    polarDay: 'Полярный день — солнце не заходит',
    polarNight: 'Полярная ночь — солнце не восходит',
    sunrise: 'Рассвет',
    sunset: 'Закат',
    yourTime: 'у вас {time}',
    dayUnit: 'д',
    solarNoon: 'Солнечный полдень',
    altitudeShort: 'высота {deg}°',
    dayLength: 'Продолжительность дня',
    goldenMorning: 'Золотой час утром',
    goldenEvening: 'Золотой час вечером',
    civilTwilight: 'Гражданские сумерки',
    sunAt: 'Положение солнца в',
    now: 'Сейчас',
    azimuth: 'Азимут',
    altitude: 'Высота',
    phase: 'Фаза',
    phases: {
      day: 'День',
      golden: 'Золотой час',
      civil: 'Гражданские сумерки',
      nautical: 'Навигационные сумерки',
      astro: 'Астрономические сумерки',
      night: 'Ночь',
    },
    legend: { sunrise: 'рассвет', sunset: 'закат', path: 'путь солнца', shadow: 'тень' },
    expand: 'Развернуть панель',
    collapse: 'Свернуть панель',
    youAreHere: 'Вы здесь',
    compassUi: {
      on: 'Включить компас',
      off: 'Выключить компас',
      waiting: 'Ждём данные компаса…',
      ahead: 'прямо',
      unavailable: 'Компас недоступен',
      unavailableDetail: 'Устройство не передаёт направление: нет магнитометра или страница открыта не по HTTPS.',
      denied: 'Нет доступа к датчикам',
      deniedDetail: 'Разрешите доступ к движению и ориентации в настройках браузера.',
    },
    install: {
      button: 'Установить приложение',
      iosTitle: 'Установка на iPhone / iPad',
      iosIntro: 'Добавьте SunSetCalc на экран «Домой» — он будет открываться как отдельное приложение:',
      iosStep1: 'Нажмите кнопку «Поделиться» в панели Safari',
      iosStep2: 'Выберите «На экран „Домой“»',
      iosStep3: 'Нажмите «Добавить»',
      iosNote: 'В iOS ниже 16.4 установка доступна только из Safari.',
      ok: 'Понятно',
    },
    geo: {
      unsupported: 'Геолокация недоступна',
      unsupportedDetail: 'Браузер не поддерживает определение местоположения',
      failed: 'Не удалось определить местоположение',
      denied: 'Доступ к геолокации запрещён. Выберите точку на карте.',
    },
    units: { h: 'ч', min: 'мин', s: 'с' },
    cardinal: ['С', 'В', 'Ю', 'З'],
    compass: ['С', 'ССВ', 'СВ', 'ВСВ', 'В', 'ВЮВ', 'ЮВ', 'ЮЮВ', 'Ю', 'ЮЮЗ', 'ЮЗ', 'ЗЮЗ', 'З', 'ЗСЗ', 'СЗ', 'ССЗ'],
  },
  en: {
    title: 'SunSetCalc — sunrise & sunset on the map',
    hint: 'Click on the map to pick a location',
    lat: { n: 'N', s: 'S' },
    lng: { e: 'E', w: 'W' },
    locate: 'Detect my location',
    toMyLocation: 'Go to my location',
    prevDay: 'Previous day',
    nextDay: 'Next day',
    todayNow: 'Today, now',
    polarDay: 'Polar day — the sun never sets',
    polarNight: 'Polar night — the sun never rises',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    yourTime: 'your time {time}',
    dayUnit: 'd',
    solarNoon: 'Solar noon',
    altitudeShort: 'altitude {deg}°',
    dayLength: 'Day length',
    goldenMorning: 'Morning golden hour',
    goldenEvening: 'Evening golden hour',
    civilTwilight: 'Civil twilight',
    sunAt: 'Sun position at',
    now: 'Now',
    azimuth: 'Azimuth',
    altitude: 'Altitude',
    phase: 'Phase',
    phases: {
      day: 'Day',
      golden: 'Golden hour',
      civil: 'Civil twilight',
      nautical: 'Nautical twilight',
      astro: 'Astronomical twilight',
      night: 'Night',
    },
    legend: { sunrise: 'sunrise', sunset: 'sunset', path: 'sun path', shadow: 'shadow' },
    expand: 'Expand panel',
    collapse: 'Collapse panel',
    youAreHere: 'You are here',
    compassUi: {
      on: 'Turn compass on',
      off: 'Turn compass off',
      waiting: 'Waiting for compass…',
      ahead: 'ahead',
      unavailable: 'Compass unavailable',
      unavailableDetail: 'The device does not report heading: no magnetometer or the page is not served over HTTPS.',
      denied: 'No access to sensors',
      deniedDetail: 'Allow motion & orientation access in your browser settings.',
    },
    install: {
      button: 'Install app',
      iosTitle: 'Install on iPhone / iPad',
      iosIntro: 'Add SunSetCalc to your Home Screen to open it as a standalone app:',
      iosStep1: 'Tap the Share button in the Safari toolbar',
      iosStep2: 'Choose “Add to Home Screen”',
      iosStep3: 'Tap “Add”',
      iosNote: 'On iOS older than 16.4 installation works only from Safari.',
      ok: 'Got it',
    },
    geo: {
      unsupported: 'Geolocation unavailable',
      unsupportedDetail: 'Your browser does not support geolocation',
      failed: 'Could not detect your location',
      denied: 'Location access denied. Pick a point on the map.',
    },
    units: { h: 'h', min: 'min', s: 's' },
    cardinal: ['N', 'E', 'S', 'W'],
    compass: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'],
  },
};

/** Локали PrimeVue (календарь и пр.). */
export const primeLocales = {
  ru: {
    firstDayOfWeek: 1,
    dayNames: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
    dayNamesShort: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
    dayNamesMin: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
    monthNames: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    monthNamesShort: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
    today: 'Сегодня',
    clear: 'Очистить',
    dateFormat: 'dd.mm.yy',
    weekHeader: 'Нед',
    chooseDate: 'Выберите дату',
    prevMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
    prevYear: 'Предыдущий год',
    nextYear: 'Следующий год',
  },
  en: {
    firstDayOfWeek: 1,
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dayNamesMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    monthNames: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthNamesShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    today: 'Today',
    clear: 'Clear',
    dateFormat: 'dd/mm/yy',
    weekHeader: 'Wk',
    chooseDate: 'Choose date',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    prevYear: 'Previous year',
    nextYear: 'Next year',
  },
};

function detect() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && messages[saved]) return saved;
  } catch {
    // хранилище недоступно — берём язык браузера
  }
  return (navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export const locale = ref(detect());

watch(
  locale,
  (l) => {
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // не критично
    }
    document.documentElement.lang = l;
    document.title = messages[l].title;
  },
  { immediate: true },
);

/** BCP 47-тег текущей локали для Intl. */
export function intlLocale() {
  return LOCALES.find((l) => l.code === locale.value).intl;
}

/** Перевод по ключу вида 'a.b.c' с подстановкой {param}. Возвращает и массивы/объекты. */
export function t(key, params) {
  let v = messages[locale.value];
  for (const part of key.split('.')) v = v?.[part];
  if (v === undefined) return key;
  if (params && typeof v === 'string') v = v.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? '');
  return v;
}
