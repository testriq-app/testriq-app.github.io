# testriq-app.github.io

The Testriq website, served by GitHub Pages at https://testriq-app.github.io/.
The app itself lives in the `adibbhuiyann/testriq` repository and is served at https://adibbhuiyann.github.io/testriq/.

## Pages

`index.html`, `ielts.html`, `sat.html`, `pte.html`, `features.html`, `faq.html`, `about.html` and `contact.html` share one header, menu and footer.
`404.html` is the page-not-found page.

## Files

- `tokens.css` holds every colour, font and size; `base.css` the resets; `site.css` the page styles.
- `js/site.js` runs the scrambling words, the menu, the motion switch, the SAT question and the contact form.
- `js/stage.js` is the 3D scene in the heroes. It is built from `src/stage.src.js` with three.js and esbuild.
- `img/stage-*.webp` are still frames of each scene, shown before it starts and when scripting is off.

## Rebuilding the 3D scene

After editing `src/stage.src.js`:

```sh
npm install three@0.187.0 esbuild
npx esbuild src/stage.src.js --bundle --format=esm --minify --outfile=js/stage.js
```

Then open any page with `?poster` added to the address and run `__stageSnap()` in the console to get a new still frame for `img/`.

three.js is used under the MIT licence.
