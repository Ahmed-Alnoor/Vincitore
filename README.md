# Aurora Residences: landing page and lead capture

Candidate assessment for Vincitore Realty, Marketing Technology and Digital Growth Lead.
Aurora Residences is a fictional project.

## How it works

```
Meta / Google ad
   │  link carries ?utm_source=…&utm_medium=…&utm_campaign=…&utm_content=…
   ▼
Landing page (index.html on GitHub Pages)
   │  JavaScript copies the UTM values into hidden form fields
   │  Buyer fills name, phone, email, unit interest, ticks consent
   ▼
Webhook: Google Apps Script web app (apps-script/Code.gs)
   │  checks the fields, adds a Dubai timestamp
   ▼
Google Sheet "Leads" tab = the CRM (one row per lead, status "New")
```

Files:

- `index.html` is the whole page: styles, content, forms and script in one file, with comments for each part.
- `assets/js/` holds the motion libraries the page loads: GSAP 3.15 with ScrollTrigger (GSAP Standard License, free for commercial use) and Lenis 1.3 smooth scrolling (MIT).
- `assets/travertine.webp` is the seamless travertine stone texture used for the "palazzo walls".
- `apps-script/Code.gs` is the webhook that writes each lead into the Sheet.

## The page, top to bottom

The design is an Italian palazzo on an ivory travertine page, in the brand colours and Montserrat. Every section has a Roman numeral and an Italian name.

1. **Benvenuti (intro).** A gold arch draws itself on a travertine wall and the AURORA by Vincitore logo rises letter by letter inside it. Then dawn opens the arch (Aurora is Italian for dawn), the courtyard render appears with soft aurora light over it, and *Quiet light, above the city.* sits on either side. Scrolling walks you through the arch until the courtyard fills the screen. A tap or key press speeds up the intro.
2. **La Residenza.** Starting price, payment plan, handover, freehold, a statement that lights up word by word, key numbers that count up, and the first form.
3. **Il Palazzo.** A colonnade of arched pictures that slides sideways as you scroll.
4. **La Vita.** Eight amenities. The arch on the left changes picture as each one reaches the middle of the screen.
5. **Le Case.** Studio, 1 and 2 bedroom tabs, each with options A to C: floor plan (tap to enlarge), price, size, rooms and a *Request this floor plan* button.
6. **Il Piano.** The 20/40/40 payment plan on a gold line that draws itself, with a dawn glow rising behind it.
7. **La Passeggiata.** The place kept for the 3D walkthrough (see below).
8. **Il Quartiere.** Drive times as a list and as a compass around AURORA.
9. **Contatti.** Sales gallery, hours, phone, email and the last form. The footer draws a gold arcade.

Phones get a Call + Enquire bar after the intro. Visitors whose device asks for reduced motion get a still version with no intro.

## The 3D walkthrough

The walkthrough is on the branch `claude/charming-dijkstra-9kw873` (folder `3d-walkthrough`) and is not on the live page yet. Its place is section VII, which shows *Coming soon* and a *Notify me when it opens* button that collects leads.

When you are ready: merge that branch into main, then in `index.html` set `walkthroughUrl` in `CONFIG` to `"3d-walkthrough/index.html"`. The button changes to *Open the 3D walkthrough* and opens the model full screen.

## Contact details

The phone (+971 4 555 0123), email (sales@aurorabyvincitore.ae) and sales gallery address are placeholders. Change the phone and email in `CONFIG` at the top of the script; the address and opening hours are in the Contatti section of the HTML.

## Setup on an iPad (about 15 minutes)

### 1. Make the Google Sheet and the webhook

1. In Safari, open sheets.google.com, tap **aA** in the address bar and choose **Request Desktop Website**. Create a blank sheet and name it `Aurora Residences – Leads`.
2. Open **Extensions > Apps Script**. Delete the sample code, paste all of `apps-script/Code.gs`, and tap the save icon.
3. Tap **Deploy > New deployment**. Choose the type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Tap **Deploy**, allow the permissions Google asks for (it is your own script writing to your own sheet), and copy the **Web app URL** that ends in `/exec`.
5. Optional check: open that URL in a new tab. It should say `Aurora lead webhook is running`.

### 2. Connect the page to the webhook

1. In the GitHub repo, open `index.html` and tap the pencil (edit) icon.
2. Find `SHEET_WEBHOOK_URL` in the script near the bottom (Step 1) and paste the `/exec` URL between the quotes. All three forms (price list, final form and the Enquire pop-up) use it.
3. Tap **Commit changes**.

### 3. Put the page live (GitHub Pages, free)

1. In the repo, open **Settings > Pages**.
2. Under **Build and deployment**, set Source to **Deploy from a branch**, Branch **main**, folder **/ (root)**, then **Save**.
3. After a minute the page is live at `https://ahmed-alnoor.github.io/Vincitore/`.

GitHub Pages is free for public repositories.

### 4. Test end to end

Open:

```
https://ahmed-alnoor.github.io/Vincitore/?utm_source=meta&utm_medium=paid&utm_campaign=aurora_launch&utm_content=video01
```

Submit a test enquiry. A new row appears in the **Leads** tab with the timestamp and `meta / paid / aurora_launch / video01`.

### 5. Share the Sheet with Vincitore

In the Sheet tap **Share**, add their email as **Viewer** (or set the link to "Anyone with the link: Viewer").

## Making a live change

- **Text or headline:** edit the words inside `index.html` and commit. The page updates in about a minute.
- **Colours:** change the variables at the top of the styles (`--ivory`, `--gold`, `--navy`).
- **Prices, sizes, layouts:** the `HOMES` list in the script. Drive times: the `PLACES` list.
- **New form field:** add an `<input name="…">` in the form template (`<template id="leadTpl">`, near the bottom), add the same name to `COLUMNS` in `Code.gs`, then in Apps Script use **Deploy > Manage deployments > Edit > New version** so the URL stays the same. Each lead also sends `form_location` (which form it came from); add it to `COLUMNS` if you want it in the Sheet.

If you edit `Code.gs` later, always redeploy as a new version of the same deployment. A brand new deployment gives a new URL.

## What I would add with full access

- **Salesforce:** send each lead to Salesforce through the REST API or Web-to-Lead, with UTM values mapped to Campaign and Lead Source fields, and the Sheet kept as a backup log.
- **Instant WhatsApp reply:** WhatsApp Business API message within a minute of submission, triggered by an n8n workflow from the same webhook.
- **Conversion tracking:** Google Tag Manager with GA4, Meta Pixel and the Meta Conversions API, using the `lead_submitted` event the page already sends.
- **Attribution:** keep first-touch UTM values in the browser so a buyer who comes back later is still credited to the first ad.
- **Lead quality:** duplicate check on phone and email, phone number formatting by country, and a spam check such as Cloudflare Turnstile.

## Brand

The `images/plans` folder holds the nine floor plans (studio, 1 bedroom and 2 bedroom, options A to C) in black and white, as lossless WebP.

The `images` folder holds the project renders as WebP, each in full size (up to 1920 px wide) and a 900 px version for phones.

The `brand` folder holds the text-only logo, AURORA by Vincitore (horizontal and stacked, dark and light, SVG and PNG), and the one-page brand board (PNG, PDF, SVG). `make_logo.py` and `make_board.py` rebuild them from the Montserrat font files. Arabic text uses Tajawal.
