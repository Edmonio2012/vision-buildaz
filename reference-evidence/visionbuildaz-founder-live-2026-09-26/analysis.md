# Vision Buildaz founder reference analysis

Captured from `https://www.visionbuildaz.com/wdbrown` on 2026-09-26.

## Evidence

- Desktop viewport: `desktop-1440x900-viewport-top.png` (1440 x 900)
- Desktop full page: `desktop-1440x900-full-page.png` (1440 x 5019)
- Mobile viewport: `mobile-390x844-viewport-top.png` (390 x 844 image; Wix CSS viewport reports 320 x 693)
- Mobile full page: `mobile-390x844-full-page.png` (390 x 4319)
- Desktop and mobile DOM/style inventories: `desktop-1440x900-inventory.json`, `mobile-390x844-inventory.json`
- Rendered DOM snapshots: `desktop-1440x900-rendered.html`, `mobile-390x844-rendered.html`
- CTA screenshots: `desktop-cta-normal.png`, `desktop-cta-hover-1.png`, `desktop-cta-hover-2.png`
- Exact CTA style snapshots: `desktop-cta-states.json`
- Downloaded source assets and fonts: `assets/`, indexed by `resource-manifest.json`

## Desktop geometry (1440 CSS px)

| Region | Document bounds |
| --- | --- |
| Header + slogan strip | x 0, y 0, w 1440, h 454 |
| Main | x 0, y 454, w 1440, h 4430 |
| Founder section | x 0, y 454, w 1440, h 3134 |
| Hero | x 0, y 454, w 1440, h 639 |
| White biography region | y 1093 through 3588 |
| CTA region | x 0, y 3588, w 1440, h 164 |
| Contact region | x 0, y 3752, w 1440, h 1132 |
| Footer | x 0, y 4884, w 1440, h 135 |

The hero uses `assets/03-813b164e6ecd49b0b09f5f9913d34577-dee98507.jpg` at exactly 1440 x 639. The transparent standing portrait is `assets/04-WDB-Standing_edited-c60be1e9.png`, rendered at x 663, y 446, 504 x 628. It intentionally begins 8 px above the hero and finishes 19 px before its bottom.

The role heading wrapper is x 389, y 510, 450 x 521. Its visible text starts at y 530. Each word is its own line: `Author`, `Mentor`, `Speaker`, `Coach`. It is Avenida bold, 71 px / 99.4 px, white (`#fff`).

The five 42 x 42 social icons run from x 572 to 862 at y 1113. The biography is x 267, y 1205, w 899, h 2380. It uses Proxima Nova (`proxima-n-w01-reg`), 25 px / 35 px, weight 400, `#414141`, left aligned.

## Mobile geometry

Wix reports a 320 x 693 CSS viewport inside the 390 x 844 screenshot.

| Region | Document bounds (CSS px) |
| --- | --- |
| Header + strip | x 0, y 0, w 320, h 293 |
| Hero | x 0, y 293, w 320, h 345 |
| Biography section | y 293 through 3312 |
| CTA region | x 0, y 3312, w 320, h 154 |
| Contact region | x 0, y 3466, w 320, h 741 |
| Footer | x 0, y 4207, w 320, h 112 |

The mobile hero uses `assets/17-813b164e6ecd49b0b09f5f9913d34577-9449585a.jpg` at 320 x 345. The portrait uses `assets/18-WDB-Standing_edited-02e40ecf.png` at x 81, y 313, 210 x 308. The role heading is x 20 and uses Avenida bold 31 px / 43.4 px. Social icons are 28 x 28 at y 650, with 20 px gaps. The biography is x 20, y 690, w 280, h 2594 and uses Proxima Nova 17 px / 23.8 px, centered.

## CTA buttons

Both links open in a new tab.

- Speaker sheet: `https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf`
- LinkTree: `https://linktr.ee/visionbuildaz`

Desktop normal state:

- First: x 334, y 3637, 326 x 76
- Second: x 788, y 3637, 326 x 76
- Fill `#E6C214`; radius 60 px; no visible border or shadow
- Label: Playfair Display, 16 px, 700, 0.8 px tracking, `#414141`

Hovering either button changes only that button to fill `#689ADE` (`rgb(104,154,222)`) and its label to white. Exact source states are in `desktop-cta-states.json` and the two hover screenshots.

Mobile normal state:

- First: x 20, y 3332, 280 x 42
- Second: x 40, y 3384, 240 x 42
- Same color, typography, and 60 px pill radius as desktop

## Contact and footer

Contact and footer use navy `#1B244F`. The contact title is `CONTACT US`, Trirong bold 50 px on desktop and 23 px on mobile, white. The contact intro is Raleway 25 px / 35 px desktop and 19 px / 26.6 px mobile, centered and white:

> Are you ready to take the next step toward achieving your goals? Interested in having WD Brown speak at your event? Contact the Vision Buildaz team today. We’re here to help. “You Ready? Let’s Grow!”®

Desktop form bounds are x 466, y 3996, w 472, h 856. It contains:

- `Please Complete Form Details` — Avenir Light 20 px / 28 px
- EMAIL input — x 497, y 4122, 410 x 55
- SUBJECT input — x 497, y 4217, 410 x 55
- `Choose an option` select — x 488, y 4316, 410 x 55; options: Speaking Inquiry, Coaching Session(s), Book Tours, General Inquiry
- ADD MESSAGE textarea — x 488, y 4422, 410 x 108
- Required `I accept terms & conditions` checkbox and reCAPTCHA
- SUBMIT button — x 630, y 4647, 144 x 50; black with 10 px radius and white Avenir Heavy 16 px label

All fields are gold `#E6C214` with 12 px radius. The mobile controls are 260 x 42, textarea 260 x 66, and submit 120 x 42. The live Wix mobile form extends into the footer region; this is a source-layout artifact visible in the full screenshot.

The footer is 135 px desktop / 112 px mobile. Copyright is centered, Trirong bold, white, 19 px desktop / 17 px mobile:

`Copyright Vision Buildaz, LLC 2026 | Miami, Florida`

Five 25 x 25 social icons are centered below it.

## Exact biography copy

WD Brown is the voice behind a simple but powerful question:

“You Ready? Let’s Grow!”®

In his experience, most people don’t always need more money first, they need clarity, focus, and wholeness.

Raised in the inner city of New York, WD’s journey has been anything but linear. He has faced failure, started over, and learned firsthand what it takes to rebuild not just financially, but mentally, emotionally, and spiritually. He dropped out of high school, passed his GED on his third attempt, and had to develop discipline and perspective long before he ever saw results.

That journey shaped his core message:

Before the millions… you have to become whole.

As the founder of Vision Buildaz – “You Ready? Let’s Grow!”®, WD teaches what he calls a Focus Filter: a practical way to cut through distractions, align your life, and build with intention instead of pressure.

For over 30 years, he has mentored and walked alongside people at every stage, trying to find direction, those rebuilding after setbacks, and even those who have success but still feel out of alignment. His approach is not about hype; it’s about becoming grounded enough to sustain what you build.

His book series, You Ready? Let’s Grow®, begins with Mindset Before Millions, a powerful introduction to the belief that true prosperity starts within. It challenges the idea that wealth is only measured by money, instead defining success through balance, legacy, and wholeness. Rather than chasing financial gain at the expense of health, relationships, and purpose, this message emphasizes building a life that can sustain and truly enjoy the wealth it creates.

What sets WD apart is not just what he teaches, but how he connects.
He is deeply thesis-oriented, with a unique ability to listen intently, discern what’s really being said beneath the surface, and respond in a way that brings clarity in real time. People often say he has a way of speaking directly to the heart, even in a room full of strangers.

As one audience member put it:

“He knows how to find the heart of a person and answer in a way that makes you see.”

That’s exactly how WD teaches.

He often says:

“We’re going to get you to the millions, but first, let’s get your mind right.
Let’s make sure your heart is right.

Let’s make sure you’re mentally and emotionally whole because if that’s not in place, the millions won’t matter.”

Through weekly live sessions, real conversations, and consistent teaching, WD challenges people to stop chasing everything and start focusing on what actually matters.

He often reminds his community:

“I’m not an expert. I’m a practitioner. I’m growing with you.”

WD Brown doesn’t just teach people how to make money; he teaches them how to become whole.

Wherever he goes, the message stays the same:

You Ready? Let’s Grow!®
