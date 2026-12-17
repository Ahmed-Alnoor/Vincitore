# AURORA by Vincitore: 3D walkthrough

An interactive 3D model of the AURORA residences (U-shaped G+9 Italian palazzo, raised pool courtyard, rooftop sky club) that runs in the browser. It is built mobile-first and has a day/night slider.

**`index.html` is the whole thing.** It is one self-contained file of about 650 KB: three.js, every texture and the UI are inside it, with no images or scripts to load. The only external request is the Montserrat font from Google Fonts. If that is blocked, the page falls back to a system font and still works.

![Aerial at night](previews/02-aerial-night.jpg)

| | |
|---|---|
| ![Aerial, golden hour](previews/01-aerial-golden-hour.jpg) | ![Pool courtyard](previews/03-pool-courtyard.jpg) |
| ![Colonnade walk at night](previews/04-colonnade-walk-night.jpg) | ![Sky club at night](previews/05-sky-club-night.jpg) |
| ![Boulevard, golden hour](previews/06-boulevard-golden-hour.jpg) | ![Arrival at night](previews/07-arrival-night.jpg) |

## Controls

- **Drag** with one finger or the mouse to orbit. **Pinch** or scroll to zoom. **Two fingers** or right-drag to pan.
- **Time slider** (bottom right): drag from night (left) to midday (right). The sun position, sky, shadows, window lights, street lamps and facade lighting all follow it.
- **View chips**: Tour (an automatic flight that any touch stops), Aerial, Boulevard, Pool Courtyard, Sky Club, Arrival (rear entrance and parking ramps) and Site Plan.
- **Traffic** button (top right, car icon): turns on moving cars on the surrounding roads. It is **off by default**. There are no people in the scene.
- **Fullscreen** button: shown only where the browser allows fullscreen.

## Putting it on the website

### Option A: upload the file
Upload `index.html` (rename it if you like, for example `aurora-3d.html`) to any web host and link to it. Nothing else needs uploading.

### Option B: embed it in a page (iframe)
```html
<div style="position:relative;width:100%;aspect-ratio:16/9;min-height:520px;border-radius:12px;overflow:hidden">
  <iframe src="/aurora-3d.html?view=aerial&time=0.42"
          title="AURORA 3D walkthrough"
          style="position:absolute;inset:0;width:100%;height:100%;border:0"
          allow="fullscreen" allowfullscreen loading="lazy"></iframe>
</div>
```
On phones a taller box works better, for example `aspect-ratio: 4/5`. The scene pauses itself when it is scrolled out of view or the tab is hidden, so it does not drain battery in the background.

### URL options
| Parameter | Values | Default |
|---|---|---|
| `time` | `0` (night) to `1` (midday) | `0.42` (golden hour) |
| `view` | `aerial`, `boulevard`, `courtyard`, `rooftop`, `arrival`, `plan` | `aerial` |
| `life` | `1` turns traffic on | off |
| `tour` | `1` starts the automatic tour after loading | off |
| `quality` | `low`, `medium`, `high` | `high` on desktop, `medium` on phones and tablets |
| `ui` | `0` hides the controls (for a clean background or hero video) | shown |

Example: `aurora-3d.html?view=courtyard&time=0.1&ui=0`

### Controlling it from the host page
```js
const f = document.querySelector('iframe').contentWindow;
f.postMessage({ type: 'aurora:setTime', value: 0.15 }, '*'); // 0..1
f.postMessage({ type: 'aurora:view', value: 'rooftop' }, '*');
f.postMessage({ type: 'aurora:life', value: true }, '*');
```

## Performance notes
- About 100 draw calls and roughly 450k triangles on phones. Shadows are rendered once and only re-rendered when the sun moves.
- On phones it renders at a capped pixel ratio without post-processing, drops the smallest ornaments, and lowers resolution automatically if frames get slow.
- On desktop it adds anti-aliasing, ambient occlusion (soft contact shadows) and bloom.
- If the browser drops the WebGL context (this can happen on phones low on memory), it shows a "tap to reload" message instead of a blank frame.

## Editing / rebuilding
The source is in `src/`: `building.js` for the palazzo, courtyard and sky club, `site.js` for roads and landscape, `life.js` for traffic, `materials.js`, `textures.js`, `props.js` and `main.js`.
```bash
cd 3d-walkthrough
npm install
npm run build   # writes index.html
```

> This is a concept visualisation. Massing follows the conceptual floor-plan package, but details, materials and landscaping are illustrative.
