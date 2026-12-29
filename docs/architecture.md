# How TAKT works

## Page flow

| URL | What loads |
| --- | --- |
| `/` | The K65 story, with scroll-controlled assembly, sound test and specifications |
| `/keyboards/` | Six models, filters, price sorting, comparison and quick add |
| `/keyboards/{model}/` | A product gallery, optional 3D dialog, switch samples and purchase controls |
| `/keyboards/{model}/experience/` | Full-screen story for each additional model. The K65 uses the root URL. |
| `/bag/` | Saved builds, quantity controls and local demo review |

A product link such as [Matcha K75 with tactile switches](https://takt-k65.shivam-3127.chatgpt.site/keyboards/k75/?finish=sage&switch=tactile) encodes the selection. The model path selects the physical layout and the query selects the finish and switch. Collection filters also live in the URL.

## Layers

The domain owns the catalog, layout coordinates and pricing rules. The application layer uses those rules to match available builds, filter models and manage the bag. Both layers can run in Node without a browser.

The presentation layer connects UI events to application functions. The bag panel passes a storage adapter to `createBag`. The infrastructure layer implements that adapter using local storage. It reads older K65 entries in their original finish and switch order, then the domain merges quantities by SKU. Unknown and retired products are excluded. Two sold-out options remain in the catalog for availability testing.

**Buy now** reviews one selected build. A separate bag review uses every saved line and blocks confirmation when a selection is unavailable. Only a confirmed bag demo clears the bag.

## 3D rendering

The collection uses compressed WebP renders. Product details import the preview only when a visitor requests 3D. A separate entry point drives the scrolling story. The WebGL and Canvas renderers share key and case geometry. Closing the preview releases its animation callbacks, observer, textures, geometry and renderer.

Use `npm run profile` to start the local measurement server. Open the [K75 benchmark](http://127.0.0.1:5197/keyboards/k75/experience/?motion=smooth&software&benchmark). Remove `software` to use normal renderer selection or remove `benchmark` to test manual scrolling. The readout records submitted poses and frame intervals. Actual display timing depends on the device.

## Build and release

Edit files under `src/` and `public/`. The build copies public assets and resolves local module imports to a flat set of browser URLs. JavaScript and CSS filenames must be unique across source folders. Content hashes propagate to dependent modules, including lazy imports. The page generator reads both templates and the catalog to produce each route. Every build replaces `dist/`.

The GitHub workflow runs with read-only repository permissions. Only a passing push to `main` uploads a static build. A hosting example lives in [.openai/hosting.example.json](../.openai/hosting.example.json). Keep the real project ID, credentials and any future database or customer exports out of Git.
