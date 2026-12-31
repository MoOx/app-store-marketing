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
