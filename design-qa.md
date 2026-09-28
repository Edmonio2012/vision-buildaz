# Design QA — Vision Buildaz redesign

Date: 2026-09-26  
Last verified: 2026-09-27

References: https://www.visionbuildaz.com/, the supplied About and Contact screenshots, and the live Founder page at https://www.visionbuildaz.com/wdbrown.

## Scope

The local site follows the single Vision Buildaz visual reference while retaining its existing routes, forms, storage, classroom, booking, announcement, and admin behavior. The completed passes make `/youreadyletsgrowdigital` the classroom itself, rebuild `/about` and `/contact` against the supplied references, and rebuild `/wdbrown` against the captured live Founder page without changing the pre-existing contact-submission contract.

## Visual evidence

- `reference-evidence/design-qa/about-comparison-desktop-top.jpg`
- `reference-evidence/design-qa/about-comparison-desktop-full.jpg`
- `reference-evidence/design-qa/about-comparison-mobile-top.jpg`
- `reference-evidence/design-qa/about-comparison-mobile-full.jpg`
- About implementation captures and metadata in `reference-evidence/design-qa/`
- Exact live About source captures and assets in `reference-evidence/visionbuildaz-about-live-2026-09-26/`
- Existing homepage comparisons and individual route captures in `reference-evidence/design-qa/`
- Founder live/source analysis, viewport and full-page captures, DOM/style inventories, CTA states, and downloaded assets in `reference-evidence/visionbuildaz-founder-live-2026-09-26/`
- `reference-evidence/design-qa/founder-comparison-desktop-top.jpg`
- `reference-evidence/design-qa/founder-comparison-desktop-full.jpg`
- `reference-evidence/design-qa/founder-comparison-mobile-top.jpg`
- `reference-evidence/design-qa/founder-comparison-mobile-full.jpg`
- `reference-evidence/design-qa/founder-comparison-desktop-cta-normal.jpg`
- `reference-evidence/design-qa/founder-comparison-desktop-cta-hover-1.jpg`
- `reference-evidence/design-qa/founder-comparison-desktop-cta-hover-2.jpg`
- Founder implementation capture metadata and computed styles in `reference-evidence/design-qa/founder-capture-results.json` and `reference-evidence/design-qa/founder-cta-states.json`
- Supplied Contact screenshot analysis in `reference-evidence/visionbuildaz-contact-supplied-2026-09-27/analysis.md`
- `reference-evidence/design-qa/contact-comparison-desktop-top.jpg`
- `reference-evidence/design-qa/contact-comparison-desktop-bottom.jpg`
- `reference-evidence/design-qa/contact-comparison-desktop-top-focus.jpg`
- `reference-evidence/design-qa/contact-comparison-desktop-bottom-focus.jpg`
- Contact implementation captures at 1839 × 961, 800 × 900, and 390 × 844 in `reference-evidence/design-qa/`
- Contact geometry, responsive measurements, and computed styles in `reference-evidence/design-qa/contact-capture-results.json`
- Contact interaction and clean-runtime evidence in `reference-evidence/design-qa/contact-interaction-results.json` and `reference-evidence/design-qa/contact-interaction-runtime-events.json`

## Iterations completed

1. Replaced the previous beige/card-heavy presentation with the reference's white, navy, gold, and architectural editorial system.
2. Restored the reference homepage composition, local fonts, logo treatment, gold slogan band, hero overlay, image-led content, contact area, and footer styling.
3. Made Let’s Grow open the Digital Classroom directly. Removed the separate classroom navigation entry, moved all canonical course links under `/youreadyletsgrowdigital`, and retained `/digital-classroom` URLs as compatibility aliases.
4. Rebuilt About with the exact architectural hero and WD Brown cutout, reference typography and spacing, exact copy and service list, reference contact composition, and preserved form validation/local storage.
5. Compared the supplied/live source and implementation side by side at desktop and mobile sizes. Desktop full-page height is 3203px versus the reference’s 3206px, with matching section boundaries and composition.
6. Rebuilt Founder with the live hero and portrait assets, stacked Author/Mentor/Speaker/Coach heading, fixed-order social strip, exact biography copy, CTA region, Founder contact treatment, and Founder footer treatment.
7. Matched the live desktop Founder document at exactly 1440 × 5019px, including the 639px hero, CTA region at y=3588–3752, 1132px contact region, and 135px footer.
8. Preserved admin-controlled Founder social links: visibility and URLs still update from admin data, ordering follows the selected icon rather than an editable label, renamed links continue to render, and non-standard entries receive a Globe fallback.
9. Preserved the contact-submission contract. Founder still validates the original email, subject, and message fields and stores the same record shape; the reference inquiry selector and terms control remain optional presentation fields and are intentionally not added to stored records.
10. Normalized trailing slashes before announcement routing so both `/wdbrown` and `/wdbrown/` render without the announcement while other public routes retain their existing behavior.
11. Rebuilt Contact from the two supplied scroll-state screenshots using the exact gold brand strip, 491px architectural hero, WD Brown portrait, tailored-mentorship typography, 924px navy contact region, three-control form, shared resource CTAs, and compact social footer.
12. Recovered the screenshot coordinate system and full page stack before implementation: the source browser crop is `(66,119)–(1905,1080)`, the screenshots are 718px apart, and the implementation finishes at 2004px versus the reference’s approximately 2003px.
13. Preserved Contact functionality exactly: required email/subject/message validation, invalid-email handling, non-overlapping live feedback, newest-first local submission storage, record keys, admin-driven footer social links, external destinations, and safe new-tab attributes all remain intact.

## Founder reference alignment

At 1440px, both the live source and implementation are exactly 5019px tall with no horizontal overflow. The implementation CTA buttons also match the live x/y positions and 326 × 76px desktop geometry.

| CTA | Destination | Normal state | Hover/focus state |
| --- | --- | --- | --- |
| Download WD Brown’s Speaker Sheet | `https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf` | `#E6C214` fill, `#414141` label | `#689ADE` fill, white label |
| Visit WD Brown’s LinkTree | `https://linktr.ee/visionbuildaz` | `#E6C214` fill, `#414141` label | `#689ADE` fill, white label |

Both links use `target="_blank"` with `rel="noopener noreferrer"`. Hovering or focusing one CTA changes only that CTA. The shared visual treatment is a 60px pill radius with Playfair Display 16px/700 and 0.8px letter spacing. Exact normal and independent hover snapshots are recorded in `reference-evidence/design-qa/founder-cta-states.json`.

Post-fix responsive checks cover 320, 390, 768, 800, 979, and 1024px widths:

| Width | Result |
| --- | --- |
| 320px | No horizontal overflow; CTAs are 280 × 42px and 240 × 42px. The long speaker-sheet label remains inside the first pill and ellipsizes. |
| 390px | `scrollWidth` equals `clientWidth` at 390px; true responsive layout and stacked mobile CTAs. |
| 768px, 800px, 979px | No horizontal overflow; the CTA group stays stacked below the desktop threshold, avoiding the former 980px fixed-row overflow. |
| 1024px | No horizontal overflow; the exact desktop CTA row treatment is active. |

## Contact reference alignment

The supplied screenshots are two states of one page rather than separate variants. At the recovered 1839 × 961 drawable viewport, the first is aligned around `scrollY=324` and the second around `scrollY=1042`; the local evidence uses `scrollY=320` for the gold-strip state and the exact local maximum `scrollY=1043` for the bottom state. Browser chrome, the operating-system dock, the screenshot notification, and the third-party Wix chat overlay are excluded from the implementation.

The local desktop page is 1839 × 2004px with no horizontal overflow. Its reference-critical geometry is:

| Element | Verified geometry |
| --- | --- |
| Architectural hero | 491px high |
| Contact navy region | 924px high |
| Contact heading | Trirong 50px/700 in an 87px row |
| Form wrapper | 472 × 508px |
| Email and subject fields | 410 × 55px each |
| Message field | 410 × 108px |
| Submit button | 144 × 50px |
| Resource CTAs | 326 × 76px each with a 128px desktop gap |
| Footer social icons | Five 25 × 25px controls in the canonical order |

The two resource CTAs retain the same destinations, normal gold/dark treatment, independent blue/white hover and focus treatment, and safe new-tab attributes already verified on Founder. The Contact form intentionally retains only its original three fields and unchanged storage contract.

## Functional verification

| Check | Result |
| --- | --- |
| Production build (`npm run build`) | Passed |
| Announcement open, Escape dismissal, and scroll unlock | Passed |
| Mobile menu excludes a separate classroom item | Passed |
| Let’s Grow opens the classroom planner and course library directly | Passed |
| Default contact validation and local submission storage | Passed |
| About contact variant validation and local submission storage | Passed |
| Founder interaction verifier (all six checks) | Passed |
| Founder CTA destinations, new-tab attributes, and independent hover states | Passed |
| Founder validation and unchanged local submission record shape | Passed |
| Founder `/wdbrown/` announcement suppression | Passed |
| Founder admin social visibility, renaming, icon ordering, and fallback | Passed |
| Founder responsive overflow checks at 320–1024px | Passed |
| Contact visual comparison at both supplied desktop scroll states | Passed |
| Contact form blank/invalid-email validation, non-overlapping feedback at 390/800/1839px, and successful reset | Passed |
| Contact unchanged local submission record shape and newest-first storage | Passed |
| Contact links, independent hover states, five footer socials, and 390/800/1839px overflow checks | Passed |
| Booking details, form, confirmation, and storage | Passed |
| Mindset expandable content | Passed |
| Classroom planner and filter persistence | Passed |
| Course progress persistence | Passed |
| Admin login controls | Passed |
| Browser runtime errors | None |

Machine-readable results are stored in `reference-evidence/design-qa/interaction-results.json`, `runtime-events.json`, `about-runtime-events.json`, `about-capture-results.json`, `founder-capture-results.json`, `founder-cta-states.json`, `founder-interaction-results.json`, `founder-runtime-events.json`, `founder-interaction-runtime-events.json`, `contact-capture-results.json`, `contact-runtime-events.json`, `contact-interaction-results.json`, and `contact-interaction-runtime-events.json`.

## Responsive and scope notes

- The live Wix mobile page forces a 320px layout canvas and scales it into a 390px screenshot. The local implementation intentionally keeps a true responsive 390px viewport instead of copying that fixed-width platform artifact.
- The same Wix behavior applies to the Founder reference: its nominal 390 × 844 screenshot reports a 320 × 693 CSS viewport. Founder QA therefore checks the exact source geometry at 320px and the intended fluid behavior at a real 390px viewport.
- The live Wix Founder form extends into the footer on mobile. The implementation intentionally allows the form to occupy the space it needs and keeps its controls clear of the footer rather than reproducing that platform overlap; this accounts for the small 320px full-page height difference and is not a regression.
- The supplied About screenshots do not contain the live site’s newer post-hero social strip, so the supplied screenshots take precedence and that strip is omitted.
- Contact is fluid at 390px and 800px: the form narrows without overflow and the resource CTAs stack. This preserves the desktop reference exactly while avoiding the live Wix page’s fixed-width mobile artifact.
- The Wix chat overlay was not added because it is a third-party feature that did not exist in the local application.
- The existing footer social links remain available.
- The backend is ignored at the repository root and is not tracked by this website repository.

## Severity review

| Severity | Remaining issues |
| --- | --- |
| P0 | None |
| P1 | None |
| P2 | None |

Vite reports a non-blocking large-chunk advisory; the production build succeeds.

final result: passed
