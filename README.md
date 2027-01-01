# app-store-marketing

Prepares what the App Store, Google Play and the website show of an app: the
composed pictures, the texts in every language, and a press kit.

The tool holds no app. Each app keeps its own `marketing/` folder (its words,
the order of its shots, its privacy policy) and **its own way of taking its
captures**. What it takes from there is the same for all of them.

```
captures (the app's own script)  ->  deck      composed store pictures
                                 ->  listing   the two trees fastlane uploads
                                 ->  press-kit what the website reads
```

## Use

Node 22, Google Chrome and ImageMagick. Clone it next to the apps, run
`npm install` in it once, then use it from an app's folder:

```sh
node ../app-store-marketing/bin/app-marketing.cjs check
```

| Command | What it does |
| --- | --- |
| `check` | the words, icons and captures, against what the stores ask |
| `capture` | runs the app's own capture commands, then checks what came out |
| `serve` | the decks and the words, live in a browser |
| `deck` | composes the store pictures |
| `listing` | writes `fastlane/metadata` and `fastlane/screenshots` |
| `press-kit` | writes `marketing/press-kit`, and pushes it with `--publish` |

`--deck`, `--platform`, `--locale`, `--lang` and `--only` narrow a run. Nothing
is ever sent to a store from here: the app's fastlane lanes do that.

To add an app, see [docs/new-app.md](docs/new-app.md).

## Tests

```sh
npm test
```
