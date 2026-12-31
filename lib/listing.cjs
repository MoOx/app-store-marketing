/**
 * The two store listings, written out of one file.
 *
 * `deliver` and `supply` both read a tree of small text files, and the two
 * trees disagree about folder names, locale codes and what a description is
 * called. The app's listing.json holds the words once and this writes both,
 * after checking every limit: a store rejecting a listing costs a review.
 *
 * Nothing here invents copy. A missing field is an error and not a reason to
 * fall back to English: a half translated page reads worse than an English one.
 */
const fs = require("fs");
const path = require("path");

const { app, flag, inApp, readJson } = require("./app.cjs");
const { localeDir, readSpec } = require("./compose.cjs");
const { iconProblems, magick } = require("./images.cjs");
const { LIMITS, playLocale } = require("./locales.cjs");

// Code points: the stores count an accented letter or a Japanese character as
// one, which `.length` does not always do.
const lengthOf = (text) => [...text].length;

function listingProblems() {
  const spec = readJson(app().listing);
  const problems = [];
  for (const field of ["support", "marketing", "privacy"]) {
    if (!spec.urls?.[field]) problems.push(`urls.${field} is missing`);
  }
  for (const [locale, copy] of Object.entries(spec.locales)) {
    playLocale(locale);
    for (const [field, [limit, what]] of Object.entries(LIMITS)) {
      const value = copy[field];
      if (typeof value !== "string" || value.trim() === "") {
        problems.push(`${locale}: ${field} is missing`);
      } else if (lengthOf(value) > limit) {
        problems.push(`${locale}: ${what} is ${lengthOf(value)} characters, the limit is ${limit}`);
      }
    }
  }
  return problems;
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text.endsWith("\n") ? text : `${text}\n`);
}

/**
 * Every deck for one locale, into the one folder the store reads. Both stores
 * order screenshots by filename, so the number runs across the decks.
 */
function screenshots(sources, to) {
  const files = sources.flatMap((dir) =>
    fs.existsSync(dir)
      ? fs
          .readdirSync(dir)
          .filter((file) => file.endsWith(".png"))
          .sort()
          .map((file) => path.join(dir, file))
      : [],
  );
  if (files.length === 0) return 0;
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  files.forEach((file, i) => {
    const number = String(i + 1).padStart(2, "0");
    fs.copyFileSync(file, path.join(to, `${number}-${path.basename(file)}`));
  });
  return files.length;
}

/** `--text-only` writes the words and leaves the screenshots of the stores alone. */
function listing() {
  const problems = [...listingProblems(), ...iconProblems()];
  if (problems.length > 0) {
    throw new Error(`nothing written:\n${problems.map((p) => `    ${p}`).join("\n")}`);
  }
  const spec = readJson(app().listing);
  const { decks, icon } = app();
  const textOnly = flag("text-only");
  const decksOf = (store) => Object.keys(decks).filter((name) => decks[name].store === store);
  const fastlane = inApp(app().fastlane);

  const counted = Object.keys(spec.locales).map((locale) => {
    const shots = (store, to) =>
      textOnly ? 0 : screenshots(decksOf(store).map((name) => localeDir(name, locale)), to);
    return [locale, shots];
  });

  // Checked before anything is written. `deliver` runs with
  // `overwrite_screenshots`: given no picture, it deletes those of the store.
  if (!textOnly) {
    const missing = Object.keys(decks).flatMap((name) => {
      const wanted = readSpec(name).spec.shots.length;
      return Object.keys(spec.locales).flatMap((locale) => {
        const dir = localeDir(name, locale);
        const there = fs.existsSync(dir)
          ? fs.readdirSync(dir).filter((file) => file.endsWith(".png")).length
          : 0;
        return there === wanted ? [] : [`${name} ${locale} (${there} of ${wanted})`];
      });
    });
    if (missing.length > 0) {
      throw new Error(
        `the deck is not whole: ${missing.join(", ")}\n` +
          "    An upload without pictures empties the store's listing. Compose them with\n" +
          "    `app-marketing deck`, or write the words alone with --text-only.",
      );
    }
  }

  for (const [locale, shots] of counted) {
    const copy = spec.locales[locale];
    const apple = path.join(fastlane, "metadata", locale);
    write(path.join(apple, "name.txt"), copy.name);
    write(path.join(apple, "subtitle.txt"), copy.subtitle);
    write(path.join(apple, "description.txt"), copy.description);
    write(path.join(apple, "keywords.txt"), copy.keywords);
    write(path.join(apple, "promotional_text.txt"), copy.promo);
    write(path.join(apple, "release_notes.txt"), copy.release);
    write(path.join(apple, "support_url.txt"), spec.urls.support);
    write(path.join(apple, "marketing_url.txt"), spec.urls.marketing);
    write(path.join(apple, "privacy_url.txt"), spec.urls.privacy);

    const play = path.join(fastlane, "metadata", "android", playLocale(locale));
    write(path.join(play, "title.txt"), copy.name);
    write(path.join(play, "short_description.txt"), copy.short);
    write(path.join(play, "full_description.txt"), copy.description);
    write(path.join(play, "changelogs", "default.txt"), copy.release);

    const images = path.join(play, "images");
    fs.mkdirSync(images, { recursive: true });
    if (icon.play) fs.copyFileSync(inApp(icon.play), path.join(images, "icon.png"));
    else {
      // Play wants 32 bits, whatever the drawing holds.
      const to = `PNG32:${path.join(images, "icon.png")}`;
      magick([inApp(icon.site), "-resize", "512x512", "-strip", to]);
    }
    if (icon.featureGraphic) {
      fs.copyFileSync(inApp(icon.featureGraphic), path.join(images, "featureGraphic.png"));
    }

    const onApple = shots("apple", path.join(fastlane, "screenshots", locale));
    const onPlay = shots("play", path.join(images, "phoneScreenshots"));
    console.log(
      `  ${locale.padEnd(8)} -> ${playLocale(locale).padEnd(8)} ${onApple} App Store, ${onPlay} Play pictures`,
    );
  }
  console.log(`\n  written under ${app().fastlane}/\n`);
}

module.exports = { listing, listingProblems, lengthOf };
