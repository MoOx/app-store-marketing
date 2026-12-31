#!/usr/bin/env node
/** Run from an app's folder, the one that holds marketing/app.json. */
const COMMANDS = {
  check: "the words, the icons and the captures, against what the stores ask",
  capture: "runs the app's own capture commands   [--platform ios] [--lang fr] [--only shot]",
  serve: "the decks and the words, live in a browser   [--port 4321]",
  deck: "composes the store pictures   [--deck app-store] [--locale fr-FR] [--only shot]",
  listing: "writes the two trees fastlane uploads   [--text-only]",
  "press-kit": "what the website reads   [--publish]",
};

function check() {
  const { app } = require("../lib/app.cjs");
  const { captureProblems } = require("../lib/capture.cjs");
  const { iconProblems } = require("../lib/images.cjs");
  const { listingProblems } = require("../lib/listing.cjs");
  require("../lib/fingerprint.cjs").check(false);
  const problems = [
    ...listingProblems(),
    ...iconProblems(),
    ...Object.keys(app().captures.platforms).flatMap((platform) => captureProblems(platform)),
  ];
  if (problems.length > 0) throw new Error(problems.join("\n    "));
  console.log("\n  Everything the stores ask for is there.\n");
}

const RUN = {
  check,
  capture: () => require("../lib/capture.cjs").capture(),
  serve: () => require("../lib/serve.cjs").serve(),
  deck: () => require("../lib/compose.cjs").deck(),
  listing: () => require("../lib/listing.cjs").listing(),
  "press-kit": () => require("../lib/press-kit.cjs").pressKit(),
};

const command = process.argv[2];
if (!Object.hasOwn(RUN, command ?? "")) {
  console.log("\n  app-marketing <command> [--app <folder>]\n");
  for (const [name, what] of Object.entries(COMMANDS)) console.log(`    ${name.padEnd(10)} ${what}`);
  console.log("");
  process.exit(command ? 1 : 0);
}
/** A run takes minutes and writes files: one asked for by mistake does not start. */
function refuseUnknownOptions() {
  const known = ["--app", ...(COMMANDS[command].match(/--[a-z-]+/g) ?? [])];
  const unknown = process.argv.slice(3).find((arg) => arg.startsWith("-") && !known.includes(arg));
  if (unknown) throw new Error(`${command} has no option ${unknown}: it takes ${known.join(", ")}`);
}

async function main() {
  try {
    refuseUnknownOptions();
    await RUN[command]();
  } catch (error) {
    // Something missing is something to go and do, not a stack trace to read.
    console.error(`\n  ${error.message}\n`);
    if (process.env.ASM_DEBUG) console.error(error);
    process.exitCode = 1;
  }
}
main();
