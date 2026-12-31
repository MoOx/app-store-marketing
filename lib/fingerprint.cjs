/**
 * Do these captures still show this app?
 *
 * Captures are output and are taken by hand, so a deck can quietly show an app
 * that no longer looks like that. A capture run stamps a fingerprint of what
 * `watch` lists in marketing/app.json, and composing a deck compares it. Lines
 * that are only a comment do not count.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const { app, inApp } = require("./app.cjs");

function files(target) {
  const abs = inApp(target);
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isDirectory()) {
    return fs
      .readdirSync(abs)
      .flatMap((name) => files(path.join(target, name)))
      .filter((f) => /\.([cm]?[jt]sx?|json|svg)$/.test(f));
  }
  return [target];
}

/** A comment on its own line cannot be inside a string, so this is safe. */
function meaningful(source) {
  return source
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      return t !== "" && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
    })
    .join("\n");
}

function fingerprint() {
  const hash = crypto.createHash("sha256");
  // Code unit order, which is what a bare sort() gave: the hash depends on it.
  for (const file of app().watch.flatMap(files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
    hash.update(file);
    hash.update(meaningful(fs.readFileSync(inApp(file), "utf8")));
  }
  return hash.digest("hex").slice(0, 16);
}

/** Captures sit one directory per language, so this counts what is under them. */
function shots(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .reduce(
      (n, entry) =>
        n +
        (entry.isDirectory()
          ? fs.readdirSync(path.join(dir, entry.name)).filter((f) => f.endsWith(".png")).length
          : 0),
      0,
    );
}
const stamp = (p) => inApp(path.join(app().captures.dir, p, ".fingerprint"));

function write(platform) {
  const file = stamp(platform);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${fingerprint()}\n`);
  console.log(`fingerprint: ${platform} stamped ${fingerprint()}`);
}

/** Returns the number of platforms whose captures no longer match. */
function check(quiet) {
  if (app().watch.length === 0) return 0;
  const now = fingerprint();
  let stale = 0;
  for (const platform of Object.keys(app().captures.platforms)) {
    const file = stamp(platform);
    const dir = path.dirname(file);
    if (!fs.existsSync(dir) || shots(dir) === 0) {
      continue;
    }
    const was = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : "none";
    if (was === now) {
      if (!quiet) console.log(`fingerprint: ${platform} up to date`);
      continue;
    }
    stale += 1;
    console.warn(
      `\n  ! the interface changed since the ${platform} captures were taken` +
        ` (${was} -> ${now})\n    app-marketing capture --platform ${platform}\n`,
    );
  }
  return stale;
}

module.exports = { fingerprint, check, write };
