const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");

const BIN = path.join(__dirname, "../bin/app-marketing.cjs");
const { LIMITS } = require("../lib/locales.cjs");

/** A plain RGB PNG, without anything to draw it with. */
function png(width, height) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.alloc((width * 3 + 1) * height);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", zlib.deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

let root;
const put = (file, data) => {
  const to = path.join(root, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, Buffer.isBuffer(data) || typeof data === "string" ? data : JSON.stringify(data));
};
const run = (...args) => {
  const { status, stdout, stderr } = spawnSync("node", [BIN, ...args], { cwd: root, encoding: "utf8" });
  return { status, said: stdout + stderr };
};

const words = Object.fromEntries(Object.keys(LIMITS).map((field) => [field, `A ${field}`]));
const LISTING = {
  urls: { support: "https://a.example", marketing: "https://a.example", privacy: "https://a.example" },
  locales: { "en-US": words, "ar-SA": words },
};
const said = (lang) => ({ lang, copy: { home: { headline: "Home" }, quiet: { headline: "Quiet" } } });
const deck = (platform, store, device) => ({ spec: "marketing/shots.json", platform, store, device });

before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "asm-test-"));
  put("icon.png", png(1024, 1024));
  put("marketing/app.json", {
    slug: "test",
    name: "Test",
    icon: { site: "icon.png" },
    captures: { shots: ["01-home"], platforms: { ios: { command: "node take.cjs" }, android: {} } },
    decks: {
      "app-store": deck("ios", "apple", "iphone-6.9"),
      play: deck("android", "play", "pixel-1080x2400"),
    },
  });
  put("marketing/shots.json", {
    shots: [{ id: "home", layout: "flat", screen: "marketing/captures/{platform}/{lang}/01-home.png" }],
    locales: { "en-US": said("en"), "ar-SA": said("ar") },
  });
  put("marketing/listing.json", LISTING);
  put("marketing/privacy.md", "# Privacy\n");
  put("shot.png", png(1320, 2868));
  put(
    "take.cjs",
    `const fs = require("fs");
     for (const lang of process.env.ASM_LANGS.split(" ")) for (const shot of process.env.ASM_SHOTS.split(" ")) {
       fs.mkdirSync(process.env.ASM_OUT + "/" + lang, { recursive: true });
       fs.copyFileSync("shot.png", process.env.ASM_OUT + "/" + lang + "/" + shot + ".png");
     }`,
  );
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

test("captures: the app's command is run, and what is missing is named", () => {
  assert.equal(run("capture", "--platform", "ios").status, 0);
  const missing = run("check");
  assert.equal(missing.status, 1);
  assert.match(missing.said, /missing: marketing\/captures\/android\/ar\/01-home\.png/);
  assert.doesNotMatch(missing.said, /captures\/ios/);
});

test("captures: a wrong size is refused", () => {
  for (const lang of ["en", "ar"]) put(`marketing/captures/android/${lang}/01-home.png`, png(1080, 2340));
  assert.match(run("check").said, /1080 x 2340, the deck wants 1080 x 2400/);
  for (const lang of ["en", "ar"]) put(`marketing/captures/android/${lang}/01-home.png`, png(1080, 2400));
  assert.equal(run("check").status, 0);
});

test("listing: a text over its limit is refused, counted in characters", () => {
  const over = structuredClone(LISTING);
  over.locales["ar-SA"].name = "é".repeat(31);
  put("marketing/listing.json", over);
  assert.match(run("listing", "--text-only").said, /ar-SA: .* is 31 characters, the limit is 30/);
  assert.ok(!fs.existsSync(path.join(root, "fastlane")));
  put("marketing/listing.json", LISTING);
});

test("listing: a deck that is not whole is refused, each store has its locale", () => {
  assert.match(run("listing").said, /app-store en-US \(0 of 1\)/);
  for (const [name, locale] of [["app-store", "en-US"], ["app-store", "ar-SA"], ["play", "en-US"], ["play", "ar-SA"]]) {
    put(`marketing/renders/${name}/${locale}/01_home.png`, png(10, 10));
  }
  assert.equal(run("listing").status, 0);
  const there = (file) => fs.existsSync(path.join(root, "fastlane", file));
  assert.ok(there("metadata/ar-SA/name.txt"));
  assert.ok(there("metadata/android/ar/title.txt"));
  assert.ok(there("screenshots/ar-SA/01-01_home.png"));
  assert.ok(there("metadata/android/ar/images/phoneScreenshots/01-01_home.png"));
});

test("press kit: it points at nothing outside of itself", () => {
  assert.equal(run("press-kit").status, 0);
  const kit = path.join(root, "marketing/press-kit");
  const manifest = JSON.parse(fs.readFileSync(path.join(kit, "index.json"), "utf8"));
  const files = [manifest.icon, manifest.listing, manifest.privacy, ...Object.values(manifest.shots).flat()];
  for (const file of files) assert.ok(fs.existsSync(path.join(kit, file)), file);
  assert.equal(manifest.repository, null);
  assert.deepEqual(manifest.story.map(({ id, image }) => [id, !!image]), [["home", true], ["quiet", false]]);
});

test("deck: composed at the store's size", () => {
  const made = run("deck", "--deck", "play", "--locale", "ar-SA");
  assert.equal(made.status, 0, made.said);
  const { pngInfo } = require("../lib/images.cjs");
  const [file] = fs.readdirSync(path.join(root, "marketing/renders/play/ar-SA"));
  const { width, height } = pngInfo(path.join(root, "marketing/renders/play/ar-SA", file));
  assert.deepEqual([width, height], [1080, 2400]);
});

test("deck: a layer is drawn above the phone, one that is missing or misspelt is named", () => {
  const shots = JSON.parse(fs.readFileSync(path.join(root, "marketing/shots.json"), "utf8"));
  const bare = structuredClone(shots);
  const file = path.join(root, "marketing/renders/play/en-US/01_home.png");
  const compose = (image) => {
    shots.shots[0].layers = { at: [0.5, 0.5], images: [image] };
    put("marketing/shots.json", shots);
    return run("deck", "--deck", "play", "--locale", "en-US");
  };
  assert.match(compose({ image: "no.svg" }).said, /no layer at no\.svg/);
  put("dot.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#0f0"/></svg>');
  assert.match(compose({ image: "dot.svg", hight: 1 }).said, /a layer has no "hight"/);
  const made = compose({ image: "dot.svg", lift: 0.2, face: 5, thickness: 0.02 });
  assert.equal(made.status, 0, made.said);
  // The middle of the phone: the layer, in its own colour.
  const { stdout } = spawnSync("magick", [file, "-crop", "1x1+540+1400", "-format", "%[hex:u.p{0,0}]", "info:"], { encoding: "utf8" });
  assert.match(stdout, /^00FF00/);
  put("marketing/shots.json", bare);
});

test("deck: a platform can have its own placing, and a language has the last word", () => {
  const shots = JSON.parse(fs.readFileSync(path.join(root, "marketing/shots.json"), "utf8"));
  const own = structuredClone(shots);
  const { id } = own.shots[0];
  Object.assign(own.shots[0], { drop: 1, shift: 1, android: { drop: 2, shift: 2 } });
  Object.assign(own.locales["ar-SA"].copy[id], { android: { shift: 3 } });
  put("marketing/shots.json", own);
  const ask = `const { shots } = require(${JSON.stringify(path.join(__dirname, "../lib/compose.cjs"))}).readSpec("play");
    console.log(JSON.stringify(["en-US", "ar-SA"].map((l) => { const [s] = shots(l).shots; return [s.drop, s.shift]; })))`;
  const { stdout, stderr } = spawnSync("node", ["-e", ask], { cwd: root, encoding: "utf8" });
  put("marketing/shots.json", shots);
  assert.equal(stdout.trim(), "[[2,2],[2,3]]", stderr);
});

test("an option it does not know starts nothing", () => {
  const made = run("press-kit", "--help");
  assert.equal(made.status, 1);
  assert.match(made.said, /no option --help/);
});
