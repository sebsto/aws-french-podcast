# Per-episode daily downloads in analytics.json

The analytics Lambda (`handler.py`, `compute_analytics_json`) now emits `dailyEpisodeDownloads: [{date, episodes: {"<ep>": n}}]` next to `dailyDownloads`. The uncommitted "Top épisodes des 30 derniers jours" stats page section is kept and consumes the new field. No AWS writes, commits or deploys were done (the metrics directory is not a git repo and was untouched).

Watch for: the field only appears after the Lambda is deployed and a run finds new logs (confirmed, `main()` returns early on "No new logs"). The page handles the absent field with an explanatory message.

**Verdict**: APPROVED

## High-level view

The new list is built from the same `all_daily` records and the same `date >= thirty_days_ago` filter as `dailyDownloads`. Those daily aggregates are written by `aggregate_daily` after `apply_iab_filtering` and `deduplicate`, and both `downloads` and `episodes` are incremented in the same loop. Per-episode values therefore sum exactly to the daily total for each date (confirmed by reading the code). Existing fields are unchanged and the addition is backward compatible. Retention matches `dailyDownloads` (30 days).

The front end computes the 30-day top list from the new field over the same window as the 30-day KPI, and hides the chart with a message when the field is missing. The compiled `toucan/.../assets/js/stats.js` bundle is tracked and was regenerated from `src/js/stats.js`; it differs only by build formatting plus the new code.

<details>
<summary>Issues (2)</summary>

1. **Field not live until next run with new logs** (confirmed) — after `cdk deploy`, invoke the Lambda (commands in coder-notes.md); if it says "No new logs", the field waits for the next scheduled run with new logs.
2. **Unrelated untracked file** (confirmed) — `iam-identity-center-multiple-idps.png` at the repo root is not part of this change; do not include it in a commit.

</details>

<details>
<summary>Details</summary>

### Same-source counting guarantees the sum invariant

No second counting path exists, so IAB filtering, 960 KB threshold, bot and range-probe removal, and the IP+UA+episode+UTC-day dedup all apply identically. Episode keys are stringified for JSON. The test (`test_daily_episode_downloads.py`) checks date alignment and sums against fake S3 data; per the coder's notes it passed (not re-run here). It does not cover days where the stored `episodes` map is missing (older daily files would yield `{}` and a sum of 0 against a nonzero total, possible but not evidenced; history is stated to contain `episodes`).

### Front end

`computeTopEpisodes30d` restricts to dates in the `lastNDays(dailyDownloads, 30)` window, which pads to exactly 30 days, so the page total matches the 30-day KPI. Titles come from `episodeDownloads` (top 50 only), so episodes outside it show without title. Minor.

</details>

<details>
<summary>File map</summary>

- `scripts/cdk-build/pipeline/lambda/analytics/handler.py`: emits `dailyEpisodeDownloads`
- `scripts/cdk-build/pipeline/lambda/analytics/tests/test_daily_episode_downloads.py`: new sum-invariant test
- `src/js/stats.js`, `toucan/templates/aws_podcasts/assets/js/stats.js`: 30-day top episodes chart (source and bundle)
- `toucan/templates/aws_podcasts/views/pages/stats.mustache`: new chart card
- Full diff: `git diff` in aws-french-podcast

</details>
