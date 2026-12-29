# Branding cleanup: Stormacq monogram, AWS-focused copy, title emojis, Builder ID and AWS Developers Podcast removal

The working-tree change replaces the AWS logo in header and footer with the Stormacq Consulting monogram, rewrites the home description to say the podcast is mainly about AWS, adds 🎙 ☁️ 🇫🇷 to the home `<title>` only, removes the Builder ID block and the AWS Developers Podcast footer button, and enlarges the "Où écouter" tiles. All five requested changes are present and match the spec. Nothing under `toucan/contents/episodes/**` is modified.

Watch for: line endings in three SCSS files were converted, so their diffs show whole-file rewrites (confirmed, cosmetic). Dark-mode monogram inversion and the mobile layout were not visually verified by the coder (confirmed from report). The mobile screenshot looks clipped on the right (possible, probably a headless viewport artifact).

**Verdict**: APPROVED

## High-level view

The monogram is copied byte-identical to `src/img` and the theme `assets/images`. Header and footer use it as an `<img alt="Stormacq Consulting">`. `aws-logo.svg` stays in both locations and no theme view references it any more. A dark-theme `filter: invert(1)` keeps the black SVG visible.

The title is handled by moving `<title>` out of the shared head partial into `html.mustache` as an overridable `htmltitle` block. Only `pages/home.mustache` overrides it. The generated `dist/index.html` has the emojis once, in `<title>`, with variation selectors present in the source (U+FE0F after 🎙 and ☁). `og:title`, `og:site_name`, the header name and other pages stay "Le cloud en français".

The home description and the hero line now say "AWS" prominently, while `site.name` is unchanged. The Builder ID template block and the `builder_id` and `developers_podcast_url` keys in `site.yml` are gone, as is the footer button. A grep of the theme views, SCSS and compiled CSS finds no leftover references. The "Où écouter" tiles are now bordered cards with 5rem icons, `fs-5` labels, and a 1-column mobile / 2x2 layout from the `sm` breakpoint.

<details>
<summary>Issues (3)</summary>

1. **SCSS line-ending churn** (confirmed) — `_header.scss`, `_footer.scss` and `_section-text.scss` show every line changed because of EOL conversion. Restore the original line endings to keep the diff reviewable. Not blocking.
2. **Dark mode and mobile unverified** (confirmed) — The coder did not screenshot dark mode, so the `invert(1)` on the monogram is untested. The mobile screenshot appears cut off at the right edge. Do a quick manual check in a real browser. Possible issue, not blocking.
3. **Leftover "Builder ID" text in unused mockups and the eyebrow "POUR LES BUILDERS"** (likely) — `src/index.html`, `src/detail.html`, `build/index.html` and `assets/_index.html` still mention Builder ID or the AWS logo. They are not rendered site pages. The hero eyebrow "Pour les builders" is not the Builder ID program. Optional cleanup only.

</details>

<details>
<summary>Details</summary>

### Title override mechanism

The `<title>` was moved from `partials/head.mustache` into `html.mustache` as `{{$htmltitle}}{{site.name}}{{/htmltitle}}`. Every page using `html` keeps the plain site name by default, and the generated `dist/episodes/001/index.html` confirms this. The only consumer of `partials.head` is `html.mustache`, so no page lost its title.

### Dark mode monogram

The SVG is black text on no background (`fill="black"`). It is visible on the light header and footer. In dark theme it relies on `[data-bs-theme='dark'] & { filter: invert(1) }`. The selector looks correct but was never rendered in dark mode by the coder.

### Où écouter layout

The Builder ID block was removed from the same column, so the sources grid is the last element. The tiles gained padding, border, radius and hover background using Bootstrap CSS variables, which adapt to both themes. The mobile screenshot shows four full-width stacked cards. The right edge of the page is clipped in the screenshot, which looks like the headless window being wider than 390px rather than a CSS overflow. It was not confirmed.

</details>

<details>
<summary>File map</summary>

Full diff: `git diff HEAD` plus new `src/img/stormacq-monogram.svg` and `toucan/templates/aws_podcasts/assets/images/stormacq-monogram.svg`.

- `src/sass/custom/_header.scss`, `_footer.scss`: 2.5rem square logo, dark invert (plus EOL change)
- `src/sass/custom/_section-text.scss`: bigger icons, bordered cards
- `toucan/templates/aws_podcasts/assets/css/main.css`: rebuilt output
- `views/html.mustache`, `partials/head.mustache`, `pages/home.mustache`: overridable title with emojis on home
- `views/partials/header.mustache`, `footer.mustache`: monogram image, footer button removed
- `views/partials/home/text.mustache`: Builder ID removed, larger tiles
- `toucan/site.yml`: removed `developers_podcast_url` and `builder_id`, AWS-focused description
- `toucan/contents/[home]/index.md`: hero line mentions AWS

</details>
