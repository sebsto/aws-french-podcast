# Compute 7-day and 30-day stats cards from the daily series

The change makes the "last 7 days" and "last 30 days" cards on the stats page compute both their headline number and their sparkline from `dailyDownloads` in `analytics.json`. Before, both sparklines were fed the same full 31-day array, so the 7-day graph looked identical to the 30-day one. The coder traced the page to `stats.js`, which fetches `analytics.json` written daily by the analytics Lambda. The numbers were dynamic, not hardcoded. The fix is client-side only, with no deploy and no commit.

Watch for: the window ends at the latest date in the data, which is likely the partial current day (confirmed from results.md: `generatedAt` 04:01Z and the series ends the same date). Headline numbers now differ from the Lambda's `summary.totalDownloads7d/30d` (261 vs 279, 883 vs 898). The change was not rendered in a browser.

**Verdict**: APPROVED

## High-level view

The root cause is a presentation bug. Both sparklines received the same unsliced 31-day array, and the headline values came from server windows of 8 and 31 calendar days. The coder ruled out hardcoded values and stale data by checking the live file.

The fix adds `lastNDays` and `sumDownloads` to `src/js/stats.js` and uses them for the number and the chart of each card. The template copy of `stats.js` is the regenerated build output. The client now defines the windows, so the cards no longer match the Lambda summary. The Lambda's early exit when there are no new logs, and the ~10k vs ~3k monthly discrepancy against `scripts/podcast-stats`, are left alone and reported.

<details>
<summary>Issues (4)</summary>

1. **Partial current day in window (likely)** — the series ends at the latest data date, which is generated at 04:00 UTC and so covers only a few hours. The 7-day figure is understated by most of a day. Consider ending at the last complete day, or labelling it.
2. **Stale data is silent (likely)** — the window is anchored to the latest data date, not today. If the Lambda skips a run (early exit on no new logs), the card shows an old window under "as of <generatedAt>". Consider anchoring to `generatedAt`.
3. **Client and server totals diverge (confirmed)** — the displayed 7d/30d no longer equals `summary.totalDownloads7d/30d`. The Lambda summary is now unused for these cards, so the two definitions should be aligned or the summary fields removed.
4. **No render verification (confirmed)** — only a Node check against the live JSON was done. Open the page once to confirm the two sparklines differ.

</details>

<details>
<summary>Details</summary>

## Window anchoring in lastNDays

`lastNDays` takes the maximum date in `dailyDownloads` as the end and zero-fills missing days. That gives exactly 7 and 30 points, which fixes the identical-graph symptom. Anchoring to the data rather than to the clock has two consequences. The last point is the partial day of generation (04:01Z), so the most recent bar and the sum are low. If the Lambda skips a day, the window silently slides back while the label still says "as of" the generation date. Zero-filling is also ambiguous: a gap caused by a missing log looks the same as a day with no downloads.

## Divergence from the server summary

The results record 261 vs 279 for 7 days and 883 vs 898 for 30 days. The new values are the ones that match the plotted bars, so the card is now internally consistent. The cost is that the server's `summary.totalDownloads7d/30d` is used only as a fallback when the series is empty.

## Scope and bundled files

The two changed files are the source and its build copy. Both diffs match. An untracked `iam-identity-center-multiple-idps.png` sits in the repo root, unrelated to this task, and should not be included in any commit. Out-of-scope pipeline findings (Lambda early exit, monthly total mismatch) were reported, not changed, which matches the task.

</details>

<details>
<summary>File map</summary>

- `src/js/stats.js`: new window helpers, cards 1 and 2 use them
- `toucan/templates/aws_podcasts/assets/js/stats.js`: regenerated copy of the build output

Full diff: `git -C /Users/sst/code/aws/podcast/aws-french-podcast diff`

</details>
