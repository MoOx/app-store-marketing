/**
 * The same language, as each of the three parties spells it.
 *
 * The keys are Apple's, because the decks and the listing are filed under them.
 * `app` is the tag most apps use for the language itself, and the one captures
 * are filed under unless the app says otherwise.
 */
const LOCALES = {
  "en-US": { app: "en", play: "en-US" },
  "fr-FR": { app: "fr", play: "fr-FR" },
  "de-DE": { app: "de", play: "de-DE" },
  "es-ES": { app: "es", play: "es-ES" },
  it: { app: "it", play: "it-IT" },
  "pt-BR": { app: "pt-BR", play: "pt-BR" },
  ja: { app: "ja", play: "ja-JP" },
  ko: { app: "ko", play: "ko-KR" },
  "zh-Hans": { app: "zh-Hans", play: "zh-CN" },
  "ar-SA": { app: "ar", play: "ar", rtl: true },
};

/**
 * Every limit the two stores enforce. Exceeding one is a rejection, so it is a
 * failure here. Where both stores take a field, the tighter limit is the one
 * written down: `release` goes to Apple (4000) and to Play (500).
 */
const LIMITS = {
  name: [30, "App Store name and Play title"],
  subtitle: [30, "App Store subtitle"],
  short: [80, "Play short description"],
  promo: [170, "App Store promotional text"],
  keywords: [100, "App Store keywords"],
  description: [4000, "description, both stores"],
  release: [500, "release notes and changelog"],
};

const isRtl = (lang) => /^(ar|he|fa|ur)\b/.test(lang ?? "");

function playLocale(locale) {
  const known = LOCALES[locale];
  if (!known) throw new Error(`unknown store locale "${locale}": add it to lib/locales.cjs`);
  return known.play;
}

module.exports = { LOCALES, LIMITS, isRtl, playLocale };
