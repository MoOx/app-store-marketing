/**
 * What the pictures of an app have to be, and the few things done to them.
 *
 * An app draws its icon its own way and this tool never does: it is told which
 * files came out of that, checks them against what each place asks for, and
 * resizes the one the website shows.
 */
const fs = require("fs");
const { execFileSync } = require("child_process");

const { app, inApp } = require("./app.cjs");

/** Width, height and transparency, out of the file's own header. */
function pngInfo(file) {
  const bytes = fs.readFileSync(file);
  if (bytes.length < 26 || bytes.readUInt32BE(0) !== 0x89504e47) {
    throw new Error(`${file} is not a PNG`);
  }
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    alpha: bytes[25] === 4 || bytes[25] === 6,
  };
}

let magickPath;
function magick(args) {
  magickPath ??= ["magick", "convert"].find((bin) => {
    try {
      execFileSync(bin, ["-version"], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  });
  if (!magickPath) throw new Error("ImageMagick is needed: brew install imagemagick");
  execFileSync(magickPath, args);
}

/**
 * The files `icon` names in marketing/app.json.
 *
 *   site             a square, 512 or more: the press kit and the website
 *   play             512 x 512 for Google Play; made from `site` when absent
 *   featureGraphic   1024 x 500, which Play will not publish a listing without
 */
function iconProblems() {
  const { icon } = app();
  const problems = [];
  const look = (name, ok, wanted) => {
    if (!icon[name]) return;
    if (!fs.existsSync(inApp(icon[name]))) {
      problems.push(`icon.${name}: no file at ${icon[name]}`);
      return;
    }
    const info = pngInfo(inApp(icon[name]));
    if (!ok(info)) problems.push(`icon.${name}: ${info.width} x ${info.height}, wanted ${wanted}`);
  };
  if (!icon.site) problems.push("icon.site is missing in marketing/app.json");
  look("site", (i) => i.width === i.height && i.width >= 512, "a square of 512 or more");
  look("play", (i) => i.width === 512 && i.height === 512, "512 x 512");
  look("featureGraphic", (i) => i.width === 1024 && i.height === 500, "1024 x 500");
  return problems;
}

module.exports = { pngInfo, magick, iconProblems };
