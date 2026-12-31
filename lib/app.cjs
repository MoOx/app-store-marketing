/**
 * The app being worked on: its folder, and its `marketing/app.json`.
 *
 * The tool knows nothing about any app. Everything it needs to be told is in
 * that file, and every path in it is relative to the app's own folder.
 */
const fs = require("fs");
const path = require("path");

const CONFIG = "marketing/app.json";

function argument(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}

const flag = (name) => process.argv.includes(`--${name}`);

const ROOT = path.resolve(argument("app", process.cwd()));
const inApp = (file) => (path.isAbsolute(file) ? file : path.join(ROOT, file));
const readJson = (file) => JSON.parse(fs.readFileSync(inApp(file), "utf8"));

const DEFAULTS = {
  listing: "marketing/listing.json",
  privacy: "marketing/privacy.md",
  captures: { dir: "marketing/captures", platforms: {}, shots: [] },
  renders: "marketing/renders",
  fastlane: "fastlane",
  watch: [],
  icon: {},
  pressKit: {},
};

let loaded;
function app() {
  if (loaded) return loaded;
  if (!fs.existsSync(inApp(CONFIG))) {
    throw new Error(
      `no ${CONFIG} in ${ROOT}\n    run this from an app's folder, or pass --app <folder>. See docs/new-app.md`,
    );
  }
  const read = readJson(CONFIG);
  for (const field of ["slug", "name", "decks"]) {
    if (!read[field]) throw new Error(`${CONFIG} has no "${field}"`);
  }
  loaded = {
    ...DEFAULTS,
    ...read,
    captures: { ...DEFAULTS.captures, ...read.captures },
  };
  return loaded;
}

/** `--only a,b`, or every name there is. */
function chosen(name, all) {
  const wanted = argument(name, null)?.split(",");
  if (!wanted) return all;
  const unknown = wanted.filter((one) => !all.includes(one));
  if (unknown.length > 0) {
    throw new Error(`--${name}: no "${unknown.join('", "')}". There is: ${all.join(", ")}`);
  }
  return wanted;
}

module.exports = { ROOT, CONFIG, app, argument, flag, inApp, readJson, chosen };
