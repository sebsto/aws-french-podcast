# Plan: rename the podcast to "Le cloud en français" (read-only investigation)

## Summary

The visible name lives in **three places in `toucan/`**, so the rename is a small change:

1. `toucan/site.yml:3` `name:` drives the website header, the HTML `<title>`, `og:site_name` and the episode breadcrumb.
2. `toucan/contents/rss.xml/index.yml:2` `title:` becomes the RSS `<channel><title>`. The feed template does not read `site.name`.
3. `toucan/contents/[home]/index.md:3` `title:` is the home page title.

Two more strings carry the name:
- `site.yml:27` `podcast_description.text` says "Le podcast 🎙 AWS ☁ en 🇫🇷".
- The `sources.*` listing URLs (`site.yml:20-22`) contain the old slug `le-podcast-aws-en-français`. They are technical identifiers and must not change.

**Copyright today:**
- The website footer shows `© {{site.copyright_year}}, Amazon Web Services, Inc. or its affiliates. All rights reserved.`, with `copyright_year: "2019-2026"` (`site.yml:11`, `footer.mustache:73`).
- The RSS feed has a fixed `<copyright>Tous droits réservés</copyright>` (`rss.mustache:9`), with no year or owner.
- "Stormacq Consulting" appears nowhere in the repo.
- `grep` found no other copyright notice in the site, apart from vendor headers in `css/main.css`, `js/main.js` and the `cdk.out` LICENSE files, which are not to be touched.

The user wants "© 2027 Stormacq Consulting" for episodes from 2027 onward. That needs a design decision (see open questions). Toucan Mustache cannot compute a year across the whole site without help.

Old episodes can stay as is. 56 files under `toucan/contents/episodes/**` mention the old name or "AWS en français" (description text, `social_media.md`). Leave them.

## Evidence

### Toucan structure
- `Makefile:25-30`: `make prod` runs `toucan generate --target prod`. `make dev` runs `toucan generate --target dev` and also fetches `analytics.json` from S3.
- Output goes to `dist/`. `dist/feed.xml` is the feed, produced by `toucan/pipelines/rss.yml` (`output: file: feed, ext: xml`) and `toucan/templates/aws_podcasts/views/rss.mustache`.
- The pipeline limits the feed to 100 items, filtered `publication <= now`.
- `src/`, `build/` and `index.html` at the repo root are old Tailwind design mockups. They contain "AWS Developer Podcast" and `© Copyright all rights…` (`src/index.html:467`, `src/detail.html:373`). They are not part of the generated site. `README.md:32` says changes to `index.html` must be ported by hand to the mustache files. Leave them.

### A. Visible, must change (all in `toucan/`)

| File:line | Today | Action |
|---|---|---|
| `site.yml:3` `name` | "Le podcast 🎙 AWS ☁ en 🇫🇷" | New name. Used by `head.mustache:3` (`<title>` on every page, because `page.title` is not used there), `head.mustache:12` (`og:site_name`), `header.mustache:15` (header text) and `detail/breadcrump.mustache:7`. |
| `site.yml:4` `description` | AWS-centric text | Review. It is only in `site.yml` and is not used in `head.mustache`. |
| `site.yml:27` `podcast_description.text` | "Le podcast 🎙 AWS ☁ en 🇫🇷 est votre source…" | Reword with the new name. It is the home page "C'est quoi ?" text. |
| `contents/rss.xml/index.yml:2` `title` | old name | New name. Becomes `<channel><title>` in `rss.mustache:8`. |
| `contents/rss.xml/index.yml:3` `description` | "…insights AWS pour les développeurs…" | Review. Becomes `<channel><description>`. |
| `contents/[home]/index.md:3` `title`, and the body line | old name; the body is "…nouveautés du cloud AWS…" | New name. Review the body. |
| `rss.mustache:17-18` | `itunes:subtitle` "…explorent le cloud AWS." and `itunes:summary` | Review wording. The name is not in them, but the AWS focus may no longer fit. |
| `rss.mustache:9` `<copyright>` | "Tous droits réservés" | See the copyright options below. |
| `footer.mustache:73` and `site.yml:11` | "© 2019-2026, Amazon Web Services, Inc. or its affiliates. All rights reserved." | See the copyright options below. |

The channel `itunes:image` uses `site.rss.artwork` (`podcast-artwork-white.png`, `site.yml:~58`). If the artwork shows the old name, a new image file is needed in `img/`. Ask the user.

Visible AWS branding that the user may want to change as well. The brief does not name these:
- `header.mustache:10-11` and `footer.mustache:8-10` use `aws-logo.svg`.
- `footer.mustache:14` has "Listen to the AWS Developers Podcast" (an `AWS Developers Podcast` link, `site.developers_podcast_url`).
- The home page "Builder ID" block (`site.yml` `builder_id`).

### B. Leave as is (historical)
- `toucan/contents/episodes/*/index.md` and `social_media.md`. 56 files mention the old name; transcripts are in S3.
- `.kiro/specs/**`, `.agents/tasks/stats-graphs/*`. These are historical docs.
- `scripts/cdk-processing/test/document-processor.unit.test.ts:31` is a test fixture with the sentence "…épisode du podcast AWS en français".

### C. Update later, not visible to listeners (suggest a second pass; confirm with the user)
These say "podcast AWS en français" and shape future content, so they should follow the new name.
- `.kiro/steering/episode-structure.md:5,9`. This is a duplicate of the workspace rule, so update both.
- `.kiro/steering/social-media-preparation.md:52,76`: alt text "Épisode {N} du podcast AWS en français" and the post template.
  - Social posts must start with `le podcast 🎙 AWS ☁️ en 🇫🇷` (rule in `social-media-preparation.md`, and `.kiro/agents/social-media.json:4`).
  - Both need a new opening line.
  - Old `social_media.md` files stay unchanged.
- `.kiro/agents/social-media.json:4` (prompt text). `social-media.json.bak` is untracked; leave it.
- `scripts/cdk-processing/prompt.txt:3` and `scripts/cdk-processing/lib/podcast-processor-workflow-stack.ts:128`. The prompt for the description generator says "producteur du podcast AWS en français". Changing the stack file needs `cdk deploy` of the processor stack and may break tests that match the prompt. Only change if the user wants it.
- `scripts/podcast-stats/podcast-stats.sh:3,255`: title banner text only.
- `.kiro/specs/analytics-dashboard/audience-measurement-methodology.md:5`. Optional.
- `README.md:2,3,60`: refers to "the Frenchs Podcast" and the old `francais.podcast.go-aws.com` URL. It is already stale. Optional.

### D. Technical identifiers: do NOT change
- S3 bucket `podcast-stormacq-net`, prefix `awsfr/`, CloudFront `EO6GCHTJJJV6D`, the domain `podcast.stormacq.net/awsfr`, CDK stack names, repo name.
- The `aws:` XML namespace `http://podcast.stormacq.net/awsfr/` (`rss.mustache:4`).
- Item `<guid isPermaLink="false">{{ file }}</guid>` (`rss.mustache:36`). It is the MP3 file name, so it is stable.
- `<link>` and `atom:link rel="self"` use `baseUrl/feed.xml`, so the feed URL does not change.
- Media link `op3.dev/e,pg=…` (`site.yml:medialink`).
- Listing URLs in `site.yml:20-22` (Amazon Music and Apple Podcasts slugs contain the old name). They are IDs and links on the platforms; the platform pages keep their old slug until the platform re-reads the feed.
- The Lambda analytics handler and its tests, `cloudfront-functions/`, and the upload scripts. None contain the name.

## Risks
1. **Platform re-validation.** Apple Podcasts, Spotify, Amazon Music and others re-read the feed and update the show title, usually within hours or days. Apple may re-review a title change. Keep the feed URL, GUIDs and `itunes:author` unchanged to avoid duplicating the show. A change of `itunes:image` can be slow to propagate.
2. **Old episodes inside the new feed.** Items are not changed, so old episode descriptions still say "podcast AWS en français" (consistent with the user's wish).
3. **Emoji in the title.** The old name has emoji (🎙 ☁ 🇫🇷). Decide whether the new title keeps them. Some directories dislike emoji in `<title>`.
4. **Date semantics.** The pipeline filters `publication <= {{date.now}}`; this decides which items exist when the feed is built (relevant to the 2027 copyright).
5. **Pipeline.** `git push` triggers CodePipeline (`buildspec.yaml`). The feed changes only after deployment and CloudFront invalidation, so check `https://podcast.stormacq.net/awsfr/feed.xml`.
6. **Tests.** `scripts/cdk-build/pipeline/test/cdk.test.ts` and `scripts/cdk-processing/test/*` do not check the site name, with one exception: the unit test fixture at `document-processor.unit.test.ts:31`, which is only sample text. No test covers the Toucan templates.

## Copyright: options (no recommendation)
Today: footer text is fixed in `site.yml`; the RSS copyright has no year or owner. The user wants "© 2027 Stormacq Consulting" for episodes published from 2027.
- **Option 1: Fixed text.** Change `copyright_year` and the footer owner by hand each year and at the 2027 switch (for example, a `site.yml` value `copyright: "© 2019-2026 Amazon Web Services… / © 2027 Stormacq Consulting"`). Simple, but it is manual and affects the whole site, not only new episodes.
- **Option 2: Per-episode in the feed.** Add `<copyright>` to each `<item>`. RSS 2.0 allows `<copyright>` only on the channel, so item-level copyright is non-standard (podcast tools may ignore it). Alternative: put the notice in the item description or in `content:encoded`.
- **Option 3: Per-episode frontmatter field.** Add `copyright: "© 2027 Stormacq Consulting"` to each new episode `index.md` and show it on the episode page (`detail` partials). Old episodes need no change. Requires a `types` update (`toucan/types`) if the field must be declared; I did not read that file.
- **Option 4: Computed from the publication year.** In the Mustache templates, derive the year from `publication` formats. Toucan exposes `publication.formats.rss` (used in `rss.mustache`); a year format would have to be defined in `toucan/config.yml` date formats (I did not read it). The owner would need a rule keyed on year (before 2027 vs. from 2027).
- **Option 5: Channel `<copyright>` computed at build time.** Feed-level notice such as "© 2019-2026 Amazon Web Services… ; © 2027 Stormacq Consulting" using a build-time date (`date.now`). It changes with the build date, not with episodes.
- Sub-questions: does the footer keep "Amazon Web Services, Inc." for old content? Is the site-wide footer the new owner from 2027-01-01 or only on pages for episodes published in 2027+? Range ("2019-2027") or single year?

## Ordered plan
1. **`toucan/site.yml`**
   - Line 3: set `name` to the new name.
   - Line 4: update `description` if the AWS focus changes.
   - Line 27: update `podcast_description.text` (the name appears at the start).
   - Lines 11 and 12: copyright, per the chosen option.
   - Do not change lines 20-22 (listing URLs) or `medialink`/`imagelink`.
2. **`toucan/contents/rss.xml/index.yml`**: lines 2-3, title and description.
3. **`toucan/contents/[home]/index.md`**: line 3 title, and body text if the AWS focus changes.
4. **`toucan/templates/aws_podcasts/views/rss.mustache`**
   - Lines 17-18: `itunes:subtitle` and `itunes:summary`.
   - Line 9: `<copyright>`, per the chosen option.
5. **`toucan/templates/aws_podcasts/views/partials/footer.mustache`**: line 73 copyright text (and line 14 link text, if wanted).
6. **Header and head partials.** No edit needed: `header.mustache:15`, `head.mustache:3,12` and `breadcrump.mustache:7` read `site.name`. If the user wants the page `<title>` to include the page title, that is a separate change.
7. **Assets (only if confirmed):** new `podcast-artwork-white.png` (`site.rss.artwork`) uploaded to `s3://podcast-stormacq-net/awsfr/img/` with `--profile podcast --region eu-central-1`. Header/footer logo `images/aws-logo.svg`.
8. **Second pass (docs and tooling)**, section C above: `.kiro/steering/*.md` and the matching workspace rule files, `.kiro/agents/social-media.json`, `scripts/podcast-stats/podcast-stats.sh`, and `README.md` if wanted. Skip the processor Lambda prompt unless requested (needs `cdk deploy`).
9. **Do not change** sections B and D.

## Verification
1. `make prod` (or `make dev`; `dev` needs the `podcast` SSO profile for the analytics copy, and tolerates failure).
2. `dist/feed.xml`: check `<channel><title>`, `<description>`, `<copyright>`, `itunes:subtitle`, `itunes:summary`. Confirm unchanged: `atom:link`, `<link>`, `itunes:author`, every `<guid>` and enclosure URL. Run `git diff --stat` on a saved copy of the old feed (`curl https://podcast.stormacq.net/awsfr/feed.xml`) to confirm only the channel header differs, and run an XML parse check, e.g. `xmllint --noout dist/feed.xml`.
3. `dist/index.html` and one `dist/episodes/<N>/index.html`: confirm `<title>`, `og:site_name`, header text, breadcrumb and footer show the new name and copyright.
4. `grep -rn "AWS ☁" dist --include=*.html --include=*.xml` should show nothing visible, apart from old episode descriptions.
5. Preview the site: `make serve` (see the Makefile) and view the home page.
6. After deployment: fetch the live feed and validate it with an RSS validator (castfeedvalidator.com or the Apple Podcasts Connect feed check). Watch Apple, Spotify and Amazon for the new title.
7. For the Lambda/CDK, no run is needed unless step 8's processor prompt is changed (then run its `npm test` in `scripts/cdk-processing`).

## Open questions for the user
1. Exact new title: "Le cloud en français" with or without emoji? Accent on "français" (feed and site) or not?
2. Should the description, `itunes:subtitle`, `itunes:summary` and the home page body text drop the AWS focus, or only the title change?
3. Does the artwork (`podcast-artwork-white.png`) or the AWS logo need replacing?
4. Copyright: which of the options above? Should the footer still say Amazon Web Services for the site before 2027? Single year or range? RSS copyright per channel or per item?
5. Should the "Listen to the AWS Developers Podcast" footer link and the "Builder ID" block stay?
6. Should the social media rules, the Social Media agent prompt, and the processor prompt (needs a CDK deploy) be updated in the same change?
7. Timing: deploy now, or on 2027-01-01 together with the copyright change?
