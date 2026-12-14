// Reusable offline reference. No product integrations or dependencies.
export const languages = Object.freeze(['pt-BR', 'en-US', 'es']);
export const defaultLanguage = 'en-US';
const validKey = /^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)*$/;
const placeholder = /\{([a-z][a-zA-Z0-9_]*)\}/g;
const own = (o, k) => Object.hasOwn(o, k);
const sig = (str) => [...new Set([...str.matchAll(placeholder)].map(m => m[1]))].sort().join('|');
const pluralKeys = new Set(['zero','one','two','few','many','other']);
const clean = (value) => typeof value === 'string' && !!value.trim() &&
  !value.replace(placeholder, '').match(/[{}]/);

export function resolveLanguage(tag) {
  if (typeof tag !== 'string' || !tag) return defaultLanguage;
  try {
    const base = new Intl.Locale(tag).language;
    return ({ pt:'pt-BR', en:'en-US', es:'es' })[base] ?? defaultLanguage;
  } catch { return defaultLanguage; }
}

export function validateCatalogs(catalogs) {
  if (!catalogs || typeof catalogs !== 'object') throw new TypeError('catalogs required');
  for (const language of languages) {
    if (!own(catalogs, language) || !catalogs[language] ||
        typeof catalogs[language] !== 'object' || Array.isArray(catalogs[language])) {
      throw new TypeError(`missing catalog: ${language}`);
    }
  }
  if (Object.keys(catalogs).length !== languages.length) throw new RangeError('unexpected catalog');
  const base = catalogs[defaultLanguage], keys = Object.keys(base).sort();
  if (!keys.length || keys.some(k => !validKey.test(k))) throw new Error('invalid message IDs');
  const output = Object.create(null);
  for (const language of languages) {
    const actual = catalogs[language];
    if (Object.keys(actual).sort().join('|') !== keys.join('|')) throw new Error(`key parity: ${language}`);
    const copy = Object.create(null);
    for (const key of keys) {
      const ref = base[key], msg = actual[key];
      if (typeof ref === 'string') {
        if (!clean(ref) || !clean(msg) || sig(ref) !== sig(msg)) throw new Error(`entry: ${language}/${key}`);
        copy[key] = msg;
      } else {
        if (!ref || Array.isArray(ref) || typeof ref !== 'object' || !msg ||
            typeof msg !== 'object' || Array.isArray(msg) || !own(msg,'other') || !clean(ref.other)) {
          throw new Error(`plural entry: ${language}/${key}`);
        }
        const forms = Object.entries(msg), signature = sig(ref.other);
        const required = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
        if (!signature.split('|').includes('count') ||
            required.some(category => !own(msg,category)) ||
            forms.some(([k,v]) => !pluralKeys.has(k) || !clean(v) || sig(v) !== signature)) {
          throw new Error(`plural forms: ${language}/${key}`);
        }
        copy[key] = Object.freeze(Object.assign(Object.create(null), msg));
      }
    }
    output[language] = Object.freeze(copy);
  }
  return Object.freeze(output);
}

export function makeI18n(catalogs, tag, options={}) {
  const validated = validateCatalogs(catalogs);
  const lang = resolveLanguage(tag), dict = validated[lang];
  // Content ES is international. Formatting territory, timezone and currency are separate settings.
  const formatLocale = options.formatLocale ?? (lang === 'es' ? 'es-419' : lang);
  const formatTag = new Intl.Locale(formatLocale);
  if (formatTag.language !== new Intl.Locale(lang).language) throw new RangeError('format language differs');
  if (Intl.NumberFormat.supportedLocalesOf([formatLocale]).length !== 1) throw new RangeError('missing format locale');
  const timeZone = options.timeZone ?? 'UTC';
  const qty = new Intl.NumberFormat(formatLocale);
  const plural = new Intl.PluralRules(formatLocale);
  const date = new Intl.DateTimeFormat(formatLocale, { timeZone, dateStyle:'medium' });
  const format = (template, vars) => template.replace(placeholder, (_,key) => {
    if (!vars || !own(vars,key) || !['string','number','bigint'].includes(typeof vars[key]) ||
        (typeof vars[key] === 'number' && !Number.isFinite(vars[key]))) {
      throw new TypeError(`missing or invalid parameter: ${key}`);
    }
    return typeof vars[key] === 'string' ? vars[key] : qty.format(vars[key]);
  });
  return Object.freeze({
    lang, formatLocale, timeZone,
    t(id, vars={}) {
      if (!own(dict,id)) throw new RangeError(`unknown message: ${id}`);
      if (typeof dict[id] !== 'string') throw new TypeError('use plural for a count');
      return format(dict[id],vars);
    },
    plural(id, count, vars={}) {
      if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('invalid plural count');
      if (!own(dict,id) || typeof dict[id] === 'string') throw new RangeError('unknown plural message');
      return format(dict[id][plural.select(count)] ?? dict[id].other, {...vars,count});
    },
    money(minor, currency, scale) {
      if (typeof minor !== 'bigint' || !/^[A-Z]{3}$/.test(currency) ||
          !Number.isInteger(scale) || scale < 0 || scale > 3) throw new TypeError('invalid money input');
      const sep = minor < 0n ? '-' : '';
      const digits = (minor < 0n ? -minor : minor).toString().padStart(scale+1,'0');
      const exact = scale ? sep + digits.slice(0,-scale) + '.' + digits.slice(-scale) : sep + digits;
      const nf = new Intl.NumberFormat(formatLocale, {
        style:'currency',currency,currencyDisplay:'code',minimumFractionDigits:scale,maximumFractionDigits:scale
      });
      // Modern ECMA-402 parses a decimal string as a mathematical value, without Number rounding.
      // Confirm that support on the actual runtime before formatting any value.
      const probe = new Intl.NumberFormat('en-US',{useGrouping:false}).format('9007199254740993');
      if (probe !== '9007199254740993') throw new Error('runtime lacks exact decimal Intl input');
      return nf.format(exact);
    },
    instant(epochMs) {
      if (!Number.isSafeInteger(epochMs) || Math.abs(epochMs) > 8.64e15) throw new TypeError('invalid instant');
      return date.format(epochMs);
    }
  });
}
