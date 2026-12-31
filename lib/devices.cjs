/**
 * The phones a deck is drawn on, in store pixels.
 *
 * `shot` is the size of the picture a store asks for and of the capture it is
 * composed from. A spec can still override any field with its own `device`.
 */
const DEVICES = {
  // The 6.9 inch iPhone, the only iPhone slot that has to be uploaded: App
  // Store Connect scales it down to every smaller shelf.
  "iphone-6.9": {
    shot: { w: 1320, h: 2868 },
    cutout: { shape: "island", w: 375, h: 112, y: 33, r: 56, x: 0.5 },
    screenRadius: 165,
    bezel: 26,
    // Titanium: a flat grey border is what makes a CSS phone look like one.
    rim: "linear-gradient(150deg, #b9bcc0 0%, #6f7378 22%, #2c2e31 48%, #7d8186 78%, #cfd2d6 100%)",
  },
  // A Pixel 6, 7 or 8: 1080 x 2400 at 420 dpi, with a centred punch hole.
  "pixel-1080x2400": {
    shot: { w: 1080, h: 2400 },
    cutout: { shape: "punch", w: 68, h: 68, y: 37, r: 34, x: 0.5 },
    screenRadius: 92,
    bezel: 20,
    rim: "linear-gradient(150deg, #8d9196 0%, #4d5054 22%, #1e2022 48%, #5d6165 78%, #a7abb0 100%)",
  },
};

module.exports = { DEVICES };
