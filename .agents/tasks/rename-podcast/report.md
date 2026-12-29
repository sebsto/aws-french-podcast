# Report: rename to "Le cloud en français" (nothing committed)

## Changed files
- toucan/site.yml: name, description, podcast_description.text reworded (no AWS identity); `copyright_year` replaced by `copyright_legacy` and `copyright_current`. Listing URLs (lines 24-25) untouched.
- toucan/contents/rss.xml/index.yml: title, description.
- toucan/contents/[home]/index.md: title, body ("cloud" instead of "cloud AWS").
- toucan/templates/aws_podcasts/views/rss.mustache: channel `<copyright>`, itunes:subtitle ("explorent le cloud."). itunes:summary already neutral.
- toucan/templates/aws_podcasts/views/partials/footer.mustache: copyright uses the two site vars.
- .kiro/steering/episode-structure.md, .kiro/steering/social-media-preparation.md (alt text, opening line `🎙 Le cloud en français`, link-block line). These are the only copies of the rules in the repo.
- .kiro/agents/social-media.json: name in the prompt only. (git showed no prior uncommitted edit in this file.)
- scripts/podcast-stats/podcast-stats.sh (comment + banner).
- scripts/cdk-processing/prompt.txt, lib/podcast-processor-workflow-stack.ts, test/document-processor.unit.test.ts (fixture text).
- README.md: stale name/URL lines (podcast.stormacq.net/awsfr/index.html).
No file under toucan/contents/episodes changed (git status shows only the pre-existing untracked 383/). .kiro/specs, src/, build/ and `AWS French Podcast` internal labels (CDK display names, MCP server docs) not touched.

## Copyright approach
- Site footer: "© 2019-2026 Amazon Web Services, Inc. or its affiliates. All rights reserved. © 2027 Stormacq Consulting. All rights reserved." from site.yml vars.
- feed.xml: same two-period text in the channel `<copyright>`.
- No per-item notice: RSS 2.0 allows `<copyright>` only on the channel, so none was added. Static text; no year computation.

## Verification
- `make prod`: site generated (a first "No default content type" toucan message appears before the successful `--target prod` run).
- `xmllint --noout dist/feed.xml`: OK.
- Feed vs live feed (curl): only title, description, copyright, itunes:subtitle differ. guid, enclosure, link, atom:link, itunes:author lines identical; same item count.
- dist/index.html and dist/episodes/383/index.html: `<title>`, og:site_name, new name present; footer shows both copyright periods.
- Repo grep (excluding node_modules, dist, cdk.out, .git, episodes, specs, .agents, src, build, *.bak): only the two allowed listing URLs remain. dist leftovers: old episode descriptions only (74 episode pages and feed items).
- scripts/cdk-processing `npm ci && npm test`: 164 pass, 14 fail in eventbridge-integration, migration-script, podcast-knowledge-base-stack. Same 14 fail with my cdk-processing changes stashed, so they predate this work.

## Deploy (not run)
```
cd /Users/sst/code/aws/podcast/aws-french-podcast/scripts/cdk-processing
npx cdk diff --profile podcast --region eu-central-1
npx cdk deploy --all --profile podcast --region eu-central-1
```
(Use `npx cdk list` to pick the processor stack if `--all` is too broad.) Site: `git push` triggers the pipeline, or the manual `make prod` + `aws s3 sync dist/ s3://podcast-stormacq-net/awsfr/site/ --profile podcast --region eu-central-1 --delete` + CloudFront invalidation from the steering doc.
