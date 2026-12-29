# TAKT · Mechanical keyboards

[3D home](https://takt-keyboards.vercel.app/) · [Browse six keyboards](https://takt-keyboards.vercel.app/keyboards/) · [K80 product page](https://takt-keyboards.vercel.app/keyboards/k80/) · [Build checks](https://github.com/jatindevz/takt-keyboards/actions/workflows/storefront.yml)

Explore the K65 by scrolling through its assembly or compare six keyboards from 60% to full size. Every model has four finishes and three switch choices. Product pages start with a gallery. **View in 3D** loads a model you can turn and separate into layers.

[![Ultramarine K80 tenkeyless keyboard](public/media/k80-blue-card.webp)](https://takt-keyboards.vercel.app/keyboards/k80/)

**Concept store.** Hardware, prices and availability are illustrative. Typing sounds are synthesized. The browser saves the bag locally. Demo checkout takes no money and sends no orders.

Smooth motion starts on. Use the motion switch on the 3D home page to change the setting for the keyboard stories and product viewers in this browser.

## Run locally

Use Node.js 24, npm and Python 3. The browser libraries and fonts are included.

```sh
git clone https://github.com/jatindevz/takt-keyboards.git
cd takt-keyboards
npm ci
npm start
```

Open [the homepage](http://127.0.0.1:5176/) or [the keyboard collection](http://127.0.0.1:5176/keyboards/). To see new edits while the server runs, run `npm run build` in a second terminal and refresh the page.

## Project structure

| Folder | Responsibility |
| --- | --- |
| [src/domain](src/domain) | Catalog, SKU rules, physical layouts, line items and prices in paise |
| [src/application](src/application) | Filtering, availability matching, bag actions and demo order review |
| [src/infrastructure](src/infrastructure) | Browser persistence, motion preferences and Web Audio |
| [src/presentation](src/presentation) | Pages, shared bag panel, templates, styles and the 3D viewer |
| [public](public) | WebP renders, fonts, Three.js and license notices |
| [scripts](scripts) | Static site generator, asset versioning and motion profiling |
| [tests](tests) | Source unit tests and built storefront integration tests |

## Build and verify

```sh
npm run check
```

This runs the unit tests, rebuilds all routes into `dist/`, then tests the generated pages, assets, layouts and module links. Use `npm run build` for just the static site. Serve the contents of `dist/` at a web root with directory indexes enabled.

GitHub Actions checks pull requests and pushes to `main`. Passing pushes produce a downloadable build for 14 days. Vercel runs the checks independently on each push to `main` and publishes the resulting `dist/` folder after they pass. No deployment credentials are needed to build or test.

Read the [architecture guide](docs/architecture.md), [store roadmap](docs/SCALING.md) and [product research](docs/RESEARCH.md). Third-party notices are included for [Three.js](public/lib/three.txt) and [Inter](public/lib/inter.txt).
