# Conventions

- Everything written to a file is in English. Never use em dashes or en dashes.
- Dependencies come from npm, and only when they earn their place: three.js
  draws the phone. The rest is Node's own modules, Google Chrome, ImageMagick.
- Nothing about one app goes in here. What differs between apps is a field of
  `marketing/app.json`; how an app takes its captures or draws its icon stays in
  that app. What comes out of a phone is a picture of the app (`layers`), never
  a model or a drawing kept here.
- The preview (`serve`) and the store picture (`deck`) are the same page. Never
  add a second path to draw a shot.
- Every Chrome runs on a profile of its own. On a shared one, the same page came
  out a pixel apart from one run to the next.
- Something missing is an error, never replaced in silence: `deliver` empties a
  listing it is given no picture for.
- No secret belongs here. Signing and publishing use `MoOx/certificates`.

Run `npm test` before committing.
