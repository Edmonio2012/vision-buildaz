# Contact page screenshot forensics

## Sources and coordinate system

- Supplied screenshots:
  - `/home/edmon/Pictures/Screenshots/Screenshot from 2026-09-27 18-01-49.png`
  - `/home/edmon/Pictures/Screenshots/Screenshot from 2026-09-27 18-01-50.png`
- Both PNGs are `1920 x 1080`.
- The browser page viewport begins at screen `(66, 119)`. The browser inner width is `1854px`, comprising `1839px` of drawable page and a `15px` scrollbar at screen `x=1905..1919`.
- Coordinates below are CSS page coordinates unless explicitly marked `screen`.
- Screenshot 1 is at `scrollY=324`; screenshot 2 is at `scrollY=1042`. Their exact delta is `718px`. Screenshot 2 is one pixel above the maximum scroll (`2003 - 960 = 1043`).

Conversion for these images: `screenX = pageX + 66`; `screenY = pageY - scrollY + 119`.

## What is and is not page UI

- App/site-owned: the gold brand strip, city hero, WD Brown portrait and headings, navy Contact section, form, two resource buttons, copyright line, and five social links.
- Browser/OS only: the Ubuntu dock at `x=0..65`, system top bar, Chrome tabs/address bar through `y=118`, scrollbar, and the screenshot-captured notification centered near the top of screenshot 2.
- The white chat prompt and blue chat bubble at bottom right are a third-party Wix chat overlay. They are not part of document flow and must not affect layout measurements. Adding it would add new functionality, so it should remain excluded unless separately requested.

## Page stack and screenshot alignment

| Region | Page y | Height | Supplied screenshot evidence |
|---|---:|---:|---|
| Full header | `0..454` | `454` | Most of it has already scrolled out of screenshot 1. |
| Gold strip | `320..454` | `134` | Visible at screen `y=119..247`; the hero overlaps at page `y=453`. |
| Hero strip | `453..944` | `491` | Screen `y=248..738` in screenshot 1. |
| Contact navy section | `944..1867.59` | `923.59` | Begins at screen `y=739` in screenshot 1. |
| Footer | `1867.59..2002.59` | `135` | Same navy, so its boundary is intentionally seamless. |
| Document | `0..2003` | `2003` | Exact live layout height at this viewport. |

Primary palette: navy `#1B244F` (`rgb(27,36,79)`), gold `#E6C214` (`rgb(230,194,20)`), white `#FFFFFF`, dark text `#414141`, hover blue `#689ADE` (`rgb(104,154,222)`).

## Hero

- Background: page `(0,453)`, `1839 x 491`, centered `object-fit: cover`, over a `#1B244F` underlay. The live visual treatment is the city image at about `11%` opacity over navy.
- Reusable local source is byte-identical to the captured live reference: `frontend/public/images/assets/about-architecture-reference.jpg` (`1440 x 491`). It should be centered and covered at wider widths.
- Portrait: page `(913.5,532)`, `523 x 408`; screen `(979.5,327)` in screenshot 1. Exact reusable local source: `frontend/public/images/assets/about-wd-brown-reference.png`, also byte-identical to the captured reference.
- `TAILORED MENTORSHIP`: wrapper `(449.5,634) 600 x 89.41`; visible text span `(449.5,650) 405.97 x 61`; Avenida regular `61px / 85.4px`, white.
- `& COACHING`: wrapper `(449.5,709.41) 600 x 81.2`; visible text span `(449.5,715.41) 344.64 x 68`; Roboto Bold `58px / 81.2px`, white.

## Contact navy section

The section is page `(0,944) 1839 x 923.59`, solid `#1B244F`.

- Heading `LET'S STAY IN TOUCH`: `(451.5,969) 980 x 87`, i.e. section-relative `top:25px`; Trirong bold `50px`, normal line-height, centered white.
- Intro paragraph: `(515.5,1080) 807 x 156`, section-relative `top:136px`; Raleway regular `25px / 35px`, centered white.
- Exact copy: `Are you ready to take the next step toward achieving your goals? Contact Vision Buildaz today to schedule a consultation. Whether you’re interested in one-on-one coaching, workshops, or financial mentorship, we’re here to help. You Ready? Let’s Grow!®`
- Form wrapper: `(670.5,1244) 472 x 507.59`, section-relative `top:300px`.
- Form prompt: `(710.5,1291) 401 x 30`, section-relative `top:347px`; Avenir Light `20px / 28px`, centered white.

### Form geometry

| Control | Page box | Section-relative top | Supplied screenshot 2 box |
|---|---|---:|---|
| Email label | `(701.5,1349) 410 x 13` | `405` | visible text around `y=428..436` |
| Email input | `(701.5,1370) 410 x 55` | `426` | `x=768..1177`, `y=447..501` |
| Subject label | `(701.5,1444) 410 x 13` | `500` | visible text around `y=523..532` |
| Subject input | `(701.5,1465) 410 x 55` | `521` | `x=768..1177`, `y=542..596` |
| Message label | `(701.5,1540) 410 x 13` | `596` | visible text around `y=619..629` |
| Textarea | `(701.5,1561) 410 x 108` | `617` | `x=768..1177`, `y=638..745` |
| Submit | `(834.5,1643) 144 x 50` | `699` | `x=901..1044`, `y=720..769` |

- The submit button intentionally overlaps the bottom `26px` of the textarea (`textarea bottom=1669`, submit top=`1643`).
- Labels: Avenir Light family, bold `13px / 13px`, centered white; email includes the required asterisk.
- Inputs: gold `#E6C214`, `12px` radius, transparent 1px border, Avenir Light `15px / 21px`, centered black text, `3px` padding.
- Textarea uses `11.25px 16px 3px` padding and centered placeholder `Enter text here`.
- Submit: black, `144 x 50`, `10px` radius; Avenir Heavy `16px / 22.4px`, white.

## Resource buttons

- Container: `(524.5,1745.59) 780 x 76`, section-relative `top:801.59px`.
- Button 1: `(524.5,1745.59) 326 x 76`; supplied screenshot 2 rounds to screen `x=591..916`, `y=823..898`.
- Button 2: `(978.5,1745.59) 326 x 76`; supplied screenshot 2 rounds to screen `x=1045..1370`, `y=823..898`.
- Horizontal gap: `128px`; radius: `60px`; no border or shadow.
- Normal: `#E6C214` with `#414141` text. Hover is per-button only: `#689ADE` with white text, `0.2s` transition.
- Labels: Playfair Display bold `16px`, `0.8px` letter spacing.
- Exact links:
  - `Download WD Brown's Speaker Sheet` -> `https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf`
  - `Visit WD Brown's LinkTree` -> `https://linktr.ee/visionbuildaz`
  - Both open in a new tab.

## Footer

- Footer: `(0,1867.59) 1839 x 135`, solid `#1B244F` and visually continuous with the Contact section.
- Copyright wrapper: `(429.5,1886.59) 980 x 33`; text is Trirong bold `19px`, white: `Copyright Vision Buildaz, LLC 2026 | Miami, Florida`.
- Social bar: `(834.5,1938.59) 169 x 25`; five `25 x 25` round white icons with `11px` gaps, ordered TikTok, Instagram, YouTube, Facebook, LinkedIn.
- Local `SocialMediaLinks variant="footer"` already preserves the admin-driven visibility/URLs and matches the `25px` geometry; keep that behavior.

## Exact reusable assets and fonts

- Images:
  - `frontend/public/images/assets/about-architecture-reference.jpg`
  - `frontend/public/images/assets/about-wd-brown-reference.png`
- Fonts already registered locally:
  - `avenida-regular.woff2` for the first hero line
  - `roboto-bold.woff2` for `& COACHING`
  - `trirong-bold.woff2` for section/footer headings
  - `raleway-variable.woff2` for the intro paragraph
  - `avenir-light.woff2` and `avenir-heavy.woff2` for form UI
  - `playfair-display-bold.woff2` for resource buttons
- Existing `BrandHeader`, `SocialMediaLinks`, contact persistence/validation, and external-link behavior should be retained; this is a visual recomposition, not a functionality rewrite.
