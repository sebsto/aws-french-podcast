# Rename podcast to "Le cloud en français"

The change swaps the visible name, descriptions, footer and feed copyright to the new brand across site.yml, the RSS channel, the home page, the steering copies, the social-media agent, podcast-stats.sh, README and the Lambda prompt. Technical identifiers (listing URLs, GUIDs, bucket, `awsfr/` prefix) and everything under `toucan/contents/episodes` are untouched (only the pre-existing untracked `383/` appears). Nothing is committed or deployed.

Watch for: the copyright text in `rss.mustache` is hard-coded rather than read from `site.yml` (confirmed, minor); the report's claim that `.kiro/agents/social-media.json` had no prior edit conflicts with the task brief, so that file's diff may mix pre-existing and new changes (possible).

**Verdict**: APPROVED

## High-level view

Visible branding is consistently changed. The emoji title and the AWS-focused copy are gone from the site name, description, home page, RSS title/description and itunes:subtitle. The home body and podcast_description text now talk about "le cloud".

The footer and the feed channel `<copyright>` both show "© 2019-2026 Amazon Web Services, Inc. or its affiliates" followed by "© 2027 Stormacq Consulting". The site footer reads the two strings from `site.yml`, while the feed has them inline in the template. Feed verification against the live feed shows only title, description, copyright and subtitle differ.

Steering, agent prompt, stats script, README and the Lambda prompt (workflow stack, prompt.txt, test fixture) are updated. The Lambda change needs a `cdk deploy`, which the user approved and which has not been run.

<details>
<summary>Issues (3)</summary>

1. **Duplicated copyright string** (confirmed) — the feed copyright is inline in `rss.mustache` while the footer uses `site.copyright_legacy`/`copyright_current`. Optional: reuse the site vars so they cannot drift.
2. **social-media.json provenance** (possible) — the brief lists a pre-existing edit in this file, the report says none existed. Check `git diff` for this file before committing so the unrelated edit is not bundled by mistake.
3. **Leftover "AWS" labels** (confirmed, informational) — `toucan/templates/aws_podcasts/template.yml` ("AWS French Podcast"), the pipeline Makefile comment and CDK display names still use the old label. They are internal, not visible, and consistent with the stated scope. Leave unless wanted.

</details>

<details>
<summary>Details</summary>

## Copyright handling in footer and feed

The footer paragraph now renders both notices from site vars. The feed carries the same text on the channel only, which is the only place RSS 2.0 allows it. Since the 2027 notice is shown from now on, the feed claims a 2027 Stormacq copyright before any 2027 episode exists, which matches the user's stated intent. The inline duplication in `rss.mustache` is the only maintainability gap.

## Lambda prompt and tests

The prompt string in `podcast-processor-workflow-stack.ts` and the unit-test fixture were changed together. The reported 14 failing cdk-processing tests fail identically without the change, so they are not caused by it. The Lambda only picks up the new prompt after deploy.

## Scope

No episode files changed. `.kiro/specs`, `src/` and `build/` are untouched, as scoped. The untracked `ontology/` directory is not part of this change and should not be committed with it.

</details>

<details>
<summary>File map</summary>

site.yml, rss.xml/index.yml, [home]/index.md, rss.mustache, footer.mustache: visible branding and copyright. .kiro/steering/*, .kiro/agents/social-media.json: name. podcast-stats.sh: header and banner. README.md: name and URLs. scripts/cdk-processing prompt.txt, workflow stack, unit test: prompt wording. Full diff: `git diff`.

</details>
