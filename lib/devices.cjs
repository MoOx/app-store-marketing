/**
 * The phones a deck is drawn on, in pixels of their capture.
 *
 * `shot` is the size of the picture a store asks for and of the capture it is
 * composed from. `body` is what is around the screen: the metal (`rim`), the
 * black (`border`), and the buttons, counted from the top of the screen. A spec
 * can still override any field with its own `device`.
 */
const DEVICES = {
  // The 6.9 inch iPhone, the only iPhone slot that has to be uploaded: App
  // Store Connect scales it down to every smaller shelf.
  "iphone-6.9": {
    shot: { w: 1320, h: 2868 },
    cutout: { shape: "island", w: 375, h: 112, y: 33, r: 56, x: 0.5 },
    screenRadius: 165,
    body: {
      rim: 19,
      border: 24,
      thickness: 150,
      metal: "#babac0",
      buttons: [
        { side: "left", y: 510, length: 125 },
        { side: "left", y: 705, length: 235 },
        { side: "left", y: 985, length: 235 },
        { side: "right", y: 780, length: 390 },
      ],
    },
  },
  // A Pixel 6, 7 or 8: 1080 x 2400 at 420 dpi, with a centred punch hole.
  "pixel-1080x2400": {
    shot: { w: 1080, h: 2400 },
    cutout: { shape: "punch", w: 68, h: 68, y: 37, r: 34, x: 0.5 },
    screenRadius: 92,
    body: {
      rim: 20,
      border: 27,
      thickness: 145,
      metal: "#8b8e94",
      buttons: [
        { side: "right", y: 590, length: 165 },
        { side: "right", y: 850, length: 330 },
      ],
    },
  },
};

module.exports = { DEVICES };
