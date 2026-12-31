/**
 * Taking the captures, which every app does its own way.
 *
 * An app names one command per platform. Nothing else is asked of it than to
 * write `<out>/<lang>/<shot>.png` at the size of the deck's phone. What it was
 * asked for comes in the environment:
 *
 *   ASM_PLATFORM   ios, android...
 *   ASM_OUT        the folder to write to
 *   ASM_LANGS      the app's languages, separated by spaces
 *   ASM_SHOTS      the shots, separated by spaces
 *
 * What came out is then checked, whoever took it and however.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const { app, chosen, inApp, ROOT } = require("./app.cjs");
const { applyDevice, readSpec } = require("./compose.cjs");
const { write } = require("./fingerprint.cjs");
const { pngInfo } = require("./images.cjs");

/** The languages the decks are composed in, as the app calls them. */
function languages() {
  const all = Object.keys(app().decks).flatMap((name) =>
    Object.values(readSpec(name).spec.locales).map((said) => said.lang),
  );
  return [...new Set(all)];
}

/** The size a platform's captures have to be: that of the phone they go in. */
function sizeFor(platform) {
  const deck = Object.keys(app().decks).find((name) => app().decks[name].platform === platform);
  return deck ? applyDevice(readSpec(deck).spec.device) : null;
}

function captureProblems(platform, langs = languages(), shots = app().captures.shots) {
  const size = sizeFor(platform);
  const problems = [];
  for (const lang of langs) {
    for (const shot of shots) {
      const file = path.join(app().captures.dir, platform, lang, `${shot}.png`);
      if (!fs.existsSync(inApp(file))) {
        problems.push(`missing: ${file}`);
        continue;
      }
      const { width, height } = pngInfo(inApp(file));
      if (size && (width !== size.w || height !== size.h)) {
        problems.push(`${file} is ${width} x ${height}, the deck wants ${size.w} x ${size.h}`);
      }
    }
  }
  return problems;
}

function capture() {
  const { captures } = app();
  const langs = chosen("lang", languages());
  const shots = chosen("only", captures.shots);
  for (const platform of chosen("platform", Object.keys(captures.platforms))) {
    const { command } = captures.platforms[platform];
    if (!command) {
      console.log(`  ${platform}: no command, the captures are put there by hand`);
    } else {
      console.log(`\n  ${platform}: ${command}\n`);
      execFileSync(command, {
        cwd: ROOT,
        shell: true,
        stdio: "inherit",
        env: {
          ...process.env,
          ASM_PLATFORM: platform,
          ASM_OUT: inApp(path.join(captures.dir, platform)),
          ASM_LANGS: langs.join(" "),
          ASM_SHOTS: shots.join(" "),
        },
      });
    }
    const problems = captureProblems(platform, langs, shots);
    if (problems.length > 0) throw new Error(`${platform}:\n    ${problems.join("\n    ")}`);
    // A part of the captures does not speak for all of them.
    if (langs.length === languages().length && shots.length === captures.shots.length) write(platform);
  }
}

module.exports = { capture, captureProblems };
