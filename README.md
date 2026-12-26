# co-ui

A page for the browser of a company's owner: the open tasks, who is on them, who works with whom, and what waits on the owner. [`co`](https://github.com/xgreenx/co) serves it and answers its questions.

## Layout

- **`page/`** is what a browser loads. It runs these files as they stand, with no build step.
  - **`page.json`** says what `/` shows to the owner, what every other browser gets, and which files load without a sign-in.
  - **`answers.d.ts`** holds the types of what `co` answers.
  - **`answers/`** holds the answers of a made-up company, as `co` writes them at the commit that `package.json` names under `co`. No browser gets them.
- **`tests/`** opens the page in Chromium, WebKit, Firefox and a phone's size, with no server.
  - **`samples.ts`** holds the same answers, where the types check them.
- **`three/`** packs the parts of three.js that the page uses into `page/three/three.js`.

## Open it

`co` brings a made-up company to look at: follow "Build" and "Try it" in [its README](https://github.com/xgreenx/co#build), up to the open page. It needs a Mac.

## Work on it

Node 26 or later:

```sh
npm ci
npm run check
npx playwright install chromium webkit firefox
npm test
```

`npm run check` checks the types, and that the page opens with fewer than 64,000 bytes over the line,
packed as `co` sends them.

**For a newer `co`:** write its commit into `package.json`, then take over its samples with `npm run samples -- <clone of co>`.

## Licence

The page is source-available under the [Functional Source License 1.1](LICENSE.md) (`FSL-1.1-ALv2`). You may use it, also at work, read it, change it and pass it on. You may not offer it to others in a commercial product or service that takes its place or does much the same. Pass the licence and the copyright notices on with each copy, a changed one too. Two years after a version comes out, that version is also under Apache 2.0.

These sentences are a summary; `LICENSE.md` decides. The parts of three.js in `page/three/three.js` are under the MIT licence, which stands at the head of that file.
