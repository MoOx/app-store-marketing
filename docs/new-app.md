# Adding an app

Everything below lives in the app's repository, in `marketing/`. Paths are
relative to the app's folder.

## 1. `marketing/app.json`

```json
{
  "slug": "my-app",
  "name": "My App",
  "icon": {
    "site": "assets/icon.png",
    "play": "marketing/play-icon.png",
    "featureGraphic": "marketing/feature-graphic.png"
  },
  "watch": ["src"],
  "captures": {
    "shots": ["01-home", "02-detail"],
    "platforms": {
      "ios": { "command": "marketing/capture-ios.sh" },
      "android": { "command": "marketing/capture-android.sh" }
    }
  },
  "decks": {
    "app-store": {
      "spec": "marketing/shots.json", "store": "apple", "platform": "ios",
      "device": "iphone-6.9", "slot": "APP_IPHONE_67"
    },
    "play": {
      "spec": "marketing/shots.json", "store": "play", "platform": "android",
      "device": "pixel-1080x2400"
    }
  },
  "pressKit": { "lang": "en", "repository": null }
}
```

- `icon`: flat PNG files the app's own icon script writes. The tool never draws
  an icon. `site` is a square of 512 or more, `play` is 512 x 512 (made from
  `site` when absent), `featureGraphic` is 1024 x 500 and Play requires it.
- `watch`: sources whose change makes the captures out of date.
- `device`: a name from `lib/devices.cjs`, or the metrics themselves.
- `pressKit.repository`: the address of the source code, only when it is public.

## 2. Captures

One command per platform, whatever it does. It is told what to take:

| Variable | Holds |
| --- | --- |
| `ASM_PLATFORM` | `ios`, `android` |
| `ASM_OUT` | the folder to write to |
| `ASM_LANGS` | the app's languages, separated by spaces |
| `ASM_SHOTS` | the shots, separated by spaces |

and writes `$ASM_OUT/<lang>/<shot>.png`, at the size of the deck's device.
Leave `command` out for captures put there by hand.

## 3. `marketing/shots.json`

The order of the pictures, their layout, and their words per store locale
(`locales.<locale>.copy.<shot id>` holds `headline`, `sub` and `body`). A
`screen` path may hold `{lang}` and `{platform}`, so one file serves both
stores. An entry of `copy` that has no shot is a card made of words, which only
the website shows. `app-marketing serve` shows the result while it is written.

`layout` is how the phone sits: `flat`, `tilt`, `tilt-right`, `half` (cut by the
frame), `full` (the capture alone) or `card` (no phone). `turn` replaces the
angles of a layout by your own: `[x, y, z]`, in degrees.

`scale` is the width of the phone, a share of the picture's: above 1 is a close
up that leaves the frame. `drop` and `shift` push it down and to the right, in
pixels. A phone that lies down (`x` around -25) and leans (`z` around 15) shows
its volume. A language can say its own, beside its words. So can a platform, since
the two pictures differ in size: `"android": { "drop": -380 }` in the shot.

### Layers: what comes out of the phone

Pictures of the app with a transparent background (svg or png: the layers of its
icon, a card, a star), held above the glass in the perspective of the phone. The
tool knows nothing of what they show.

```json
"layers": {
  "at": [0.87, 0.85], "width": 0.84, "face": 5,
  "images": [
    { "image": "assets/icon/back.svg", "lift": 0.05 },
    { "image": "assets/icon/front.svg", "lift": 0.2, "thickness": 0.05, "edge": "#8f7eff" },
    { "image": "marketing/layers/star.svg", "at": [1.1, 0.7], "width": 0.1, "lift": 0.3 }
  ]
}
```

What is beside `images` is shared by all of them, and each can say its own. They
are drawn in the order they are written, the lowest first. Lengths are shares of
the screen, so the same layers serve both stores.

| Field | Means | Default |
| --- | --- | --- |
| `at` | the middle of the picture on the screen, from its top left corner; above 1 is outside | `[0.5, 0.5]` |
| `width` | its width, a share of the screen's | `0.5` |
| `lift` | its height above the glass, a share of the screen's width | `0.05` |
| `face` | how many degrees it comes back towards the eye; 0 is parallel to the glass | `0` |
| `turn` | its own angles, `[x, y, z]` in degrees, on top of that | `[0, 0, 0]` |
| `thickness` | its depth, a share of the screen's width | `0` |
| `edge` | the colour of that depth; the picture, darker, when absent | |
| `shadow` | how dark its shadow on the glass is, from 0 to 1 | `0.3` |

Layers made from the same square (those of an icon) stay aligned with one `at`
and one `width`: only `lift` tells them apart.

## 4. `marketing/listing.json` and `marketing/privacy.md`

`urls` holds `support`, `marketing` and `privacy`. `locales.<locale>` holds
`name`, `subtitle`, `short`, `promo`, `keywords`, `description` and `release`.
All are required, and checked against the limits in `lib/locales.cjs`.

Links to the stores are optional, and the app can be prepared without them:
`urls.appStore` and `urls.play` once released, `urls.appStoreBeta` and
`urls.playBeta` for a public beta. The website shows "coming soon" until then.

## 5. What to commit

Commit the words, the scripts and the icons. Ignore `marketing/captures/`,
`marketing/renders/` and `marketing/press-kit/`: they are output, and heavy.
`press-kit --publish` replaces a branch named `press-kit` that has one commit.
