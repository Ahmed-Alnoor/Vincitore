# AURORA by Vincitore: 3D walkthrough

An interactive 3D model of the AURORA residences that runs in the browser and is built mobile-first. The building is a U-shaped G+9 Italian palazzo with a resort pool courtyard and a rooftop sky club. Visitors can:

- switch between **Day** and **Night** with one click,
- highlight every **Studio**, **1 Bed** or **2 Bed** home,
- tap any apartment to see its **floor plan**, its areas and a **payment plan**,
- explore the **amenities**.

**`index.html` is the whole thing.** It is one self-contained file of about 920 KB. three.js, every texture, the nine floor-plan images and the UI are all inside it. The only external request is the Montserrat font from Google Fonts. If that request is blocked, the page uses a system font and still works.

![Pool courtyard at night](previews/04-pool-courtyard-night.jpg)

| | |
|---|---|
| ![Aerial, day](previews/01-aerial-day.jpg) | ![Aerial, night](previews/02-aerial-night.jpg) |
| ![Pool courtyard, day](previews/03-pool-courtyard-day.jpg) | ![Poolside at night](previews/05-poolside-night.jpg) |
| ![All 2-bedroom homes highlighted](previews/06-highlight-2bed.jpg) | ![Residence card with payment plan](previews/07-residence-payment-plan.jpg) |
| ![Amenity pins](previews/08-amenities.jpg) | ![Floor plan on a phone](previews/09-mobile-plan.jpg) |
| ![A residence on a phone: the sheet rests low](previews/10-mobile-unit.jpg) | ![Coconut palms by the pool](previews/11-palms-day.jpg) |

## Controls

- **Drag** with one finger or the mouse to orbit. **Pinch** or scroll to zoom. **Two fingers** or right-drag to pan.
- **Day / Night** switch (top right). The sun sets or rises over about two seconds. Day is a warm, saturated late-afternoon light that reaches down into the courtyard. Night is a deep-blue dusk with lit windows, an uplit pool, uplit palms and garden lights.
- **Residences** bar: Studio, 1 Bed, 2 Bed or All. Each choice highlights every matching home on the facades in its own colour. Tap the active chip again to clear the highlight.
- **Homes:**
  - On a computer, hovering over a home outlines it and shows its number, type and size.
  - A click opens the residence card, a cream panel on the right, which has three tabs.
  - On a phone, a tap opens a small cream sheet at the bottom that shows only the residence number, type, level and size, so the building stays in view. Swipe it up (or tap **Details**) for the full card; swipe down to shrink it again, and swipe down once more to close it. The full card has three tabs:
    - **Overview**: description, interior and balcony or terrace areas in m² and sq ft, and room sizes.
    - **Floor plan**: tap the plan to enlarge it.
    - **Payment plan**: the price, the payment milestones and a progress bar.
  - **View outside** flies the camera to the outside of that home.
- **Amenities**: numbered pins mark the pool, palm garden, colonnade lounges, formal garden, cabanas and dining, Sky Club restaurant, glass gym, pergola lounges, sky deck, private lobby, boulevard cafés and secure parking. Tap a pin to fly there and read a short description.
- **View chips**: Tour (an automatic flight that any touch stops), Aerial, Boulevard, Pool Courtyard, Sky Club, Arrival and Site Plan.
- **Traffic** (car icon) turns on moving cars. It is off by default, and there are no people in the scene.

## How the homes are distributed

The 180 homes are spread over 9 floors with 20 homes on each floor, as in the concept package. Every floor stacks the same way: 6 studios, 8 one-bedroom and 6 two-bedroom homes, so the building has 54 studios, 72 one-bedroom and 54 two-bedroom homes. The plans come from *Italian Courtyard Residences*:

| Type | Option | Plan | Total m² | Where it sits |
|---|---|---|---|---|
| Studio | A | Open plan | 48.10 | Single bay on the side avenues |
| Studio | B | Sleeping alcove | 51.39 | Single bay on the side avenues |
| Studio | C | Corner studio | 61.79 | Inner courtyard corners |
| 1 Bed | A | Private balcony | 74.26 | Side avenues and the rear block |
| 1 Bed | B | Dressing suite | 89.46 | Courtyard side of each wing |
| 1 Bed | C | Private study | 97.20 | Boulevard corners, with terrace |
| 2 Bed | A | Split bedrooms | 108.78 | Double bay on the side avenues |
| 2 Bed | B | Shared balcony | 137.86 | Boulevard and courtyard corner, long balcony |
| 2 Bed | C | Corner terrace | 166.08 | Rear corners, wrap-around terrace |

Corner plans sit on the building corners, and the two-bedroom homes take the widest frontages. The bays beside the rear atrium are lift lobbies and stair cores. Homes are numbered by floor and position, so 503 is Level 5, home 03. The layout is set in `src/data.js` (`LAYOUT_EAST`, mirrored for the west half) and is easy to change.

## Prices and payment plan

No prices were supplied, so the card shows **"Price on request"**. The payment plan is a clearly labelled **sample**: 10% booking, 10% at the sales agreement, four 10% construction milestones and 40% at handover. Replace the sample in either of two ways:

1. Edit `CONFIG` in `src/data.js` and rebuild.
2. Without rebuilding, send the real numbers from the host page. Prices can be set by residence number (`'503'`) or by type key (`SA SB SC OA OB OC TA TB TC`):
```js
iframe.contentWindow.postMessage({
  type: 'aurora:config',
  currency: 'AED',
  prices: { TB: 2450000, '905': 2900000 },
  paymentPlan: [
    { pct: 20, label: 'Booking', when: 'On reservation' },
    { pct: 40, label: 'During construction', when: '8 quarterly instalments' },
    { pct: 40, label: 'Handover', when: 'Q4 2028' },
  ],
  enquireUrl: 'https://example.com/enquire?unit={unit}', // optional: adds an Enquire button
}, '*');
```

## Putting it on the website

### Option A: upload the file
Upload `index.html` to any web host and link to it. You can rename it first, for example to `aurora-3d.html`. Nothing else needs uploading.

### Option B: embed it in a page (iframe)
```html
<div style="position:relative;width:100%;aspect-ratio:16/9;min-height:560px;border-radius:12px;overflow:hidden">
  <iframe src="/aurora-3d.html?view=aerial&mode=day"
          title="AURORA 3D walkthrough"
          style="position:absolute;inset:0;width:100%;height:100%;border:0"
          allow="fullscreen" allowfullscreen loading="lazy"></iframe>
</div>
```
On phones a taller box works better, for example `aspect-ratio: 4/5`. The scene pauses itself when it is scrolled out of view or the tab is hidden, so it does not drain battery in the background.

### URL options
| Parameter | Values | Default |
|---|---|---|
| `mode` | `day`, `night` | `day` |
| `view` | `aerial`, `boulevard`, `courtyard`, `rooftop`, `arrival`, `plan` | `aerial` |
| `filter` | `studio`, `one`, `two`, `all` | none |
| `unit` | a residence number such as `503`: opens its card and flies to it | none |
| `life` | `1` turns traffic on | off |
| `tour` | `1` starts the automatic tour after loading | off |
| `quality` | `low`, `medium`, `high` | `high` on desktop, `medium` on phones and tablets |
| `ui` | `0` hides the controls (for a clean background or hero video) | shown |

Example: `aurora-3d.html?view=courtyard&mode=night&filter=two`

### Talking to the host page
```js
const f = document.querySelector('iframe').contentWindow;
f.postMessage({ type: 'aurora:mode', value: 'night' }, '*');   // 'day' | 'night'
f.postMessage({ type: 'aurora:view', value: 'rooftop' }, '*');
f.postMessage({ type: 'aurora:filter', value: 'studio' }, '*'); // 'studio' | 'one' | 'two' | 'all'
f.postMessage({ type: 'aurora:unit', value: '503' }, '*');      // open a residence
f.postMessage({ type: 'aurora:life', value: true }, '*');

// events sent back to the page:
addEventListener('message', (e) => {
  if (e.data?.type === 'aurora:unit') console.log('viewing', e.data.unit);     // { no, floor, type, title, total_m2 }
  if (e.data?.type === 'aurora:enquire') console.log('enquire', e.data.unit);  // from the card's Enquire button
});
```

## Performance notes
- On phones a frame takes about 110 draw calls and roughly 530k triangles. All 180 apartment highlights are a single instanced draw call. Shadows are rendered once and only re-rendered when the sun moves.
- Apartment picking tests a ray against simple boxes and hides homes on the far side of the building, so it costs almost nothing on a phone.
- On phones the scene renders at a capped pixel ratio without post-processing, and resolution drops automatically if frames get slow. On desktop it adds anti-aliasing, ambient occlusion and bloom.
- The colour grade (ACES with a saturation lift) runs inside the tone mapper, so phones and desktops get the same rich colour at no extra cost.
- If the browser drops the WebGL context, which can happen on a phone low on memory, the page shows a "tap to reload" message instead of a blank frame.

## Editing / rebuilding
The source is in `src/`:
- `data.js`: residence types, layout, payment plan and amenities. Most edits happen here.
- `units.js`: apartment highlight and picking.
- `building.js`: the palazzo, courtyard and sky club.
- `site.js`: roads and landscape.
- `life.js`: traffic.
- `materials.js`, `textures.js`, `props.js` and `main.js`: materials, textures, furniture and trees, and the app itself.
- `plans/`: the nine plan images (WebP, cropped from the PDF).
```bash
cd 3d-walkthrough
npm install
npm run build   # writes index.html
```

> This is a concept visualisation. Massing follows the conceptual floor-plan package. Details, materials, landscaping, the placement of homes and the payment plan are illustrative.
