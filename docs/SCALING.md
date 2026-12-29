# TAKT keyboard store

The catalog contains six concept keyboards, each in four finishes with three switch options. The 72 combinations have stable SKUs. The store displays sample prices and availability. The bag is local, the audio is synthesized and there is no live payment processing.

| Model | Layout | Keys | Distinguishing feature |
| --- | --- | --- | --- |
| K60 | 60% | 61 | Compact width |
| K65 | 65% | 67 | Arrow keys and a rotary dial |
| K75 | 75% | 83 | Function row and dial |
| K80 | 80% | 87 | Separate navigation cluster |
| K96 | 96% | 96 | Number pad and dial |
| K100 | 100% | 104 | Full-size navigation and number pad |

## 1 · Adding keyboards

Define each model in `src/domain/catalog.js` and its geometry in `src/domain/layouts.js`. Add four WebP gallery angles per finish under `public/media` and define unavailable SKUs explicitly. Regenerate the pages and verify the board geometry, switch choices and shared links before release.

## 2 · Shopping and navigation

| Page | Shopper action |
| --- | --- |
| `/` | Explore the original 3D K65. |
| `/keyboards/` | Filter and sort the collection, compare any two models and add a keyboard directly. |
| `/keyboards/{model}/` | Inspect photos, choose the finish and switch, try 3D, and add to the bag or review a single build. |
| `/bag/` | Review exact models, finishes and switch choices. Change quantities or resume browsing. |

Keep the collection and product pages usable without WebGL. Load the 3D preview only on request and release it when the dialog closes.

## 3 · Protect smooth movement as the catalog grows

Use the same scroll test on a midrange phone and a laptop before each release. Record how long frames take, including the slowest 5%. Aim for 60 frames per second and allow up to 33 ms per frame for 95% of frames on the reference phone. For a full Overview to Inside transition with motion enabled, aim for at least 24 distinct poses over roughly 0.9 seconds.

Test slow scrolling, Page Down, a fast reversal and stopping on each caption. Exactly one layer should stay open when paused. Check the motion switch, the system reduced-motion setting, the lightweight renderer and direct section links. Keep the previous published version available for rollback.

## 4 · Turn the demo bag into real orders

Confirm real hardware, prices, shipping terms and stock before accepting payment. Replace simulated audio with recordings of each actual build. Extend the static site with a server API and a database for variants, stock, reservations and orders. Start with a hosted checkout in test mode.

Recalculate totals on the server. Reserve inventory atomically, expire abandoned reservations, and verify signed payment notifications. Process repeated notifications only once. Add an order status page and a staff view for fulfillment, refunds and returns.

**Ready when** two shoppers competing for the last unit cannot both buy it, retries create only one order, and a failed payment releases stock. Test a full refund and inventory reconciliation before switching on live payments.
