# daily-episode-downloads: coder notes

## Generator
`scripts/cdk-build/pipeline/lambda/analytics/handler.py` (Lambda `podcast-analytics-processor`, Python 3.12, defined in `scripts/cdk-build/pipeline/lib/cdk-stack.ts`, run daily by EventBridge rule `podcast-analytics-daily`). Nothing in /Users/sst/code/aws/podcast/metrics was involved.

## Change (handler.py, `compute_analytics_json`)
Added `dailyEpisodeDownloads: [{date, episodes: {"<ep>": n}}]`. It is built from the same `all_daily` list and the same `date >= thirty_days_ago` filter as `dailyDownloads`. The daily aggregates already store per-episode counts (`episodes`), written after the same IAB filtering and dedup, so the per-episode values sum exactly to `downloads` for each date. No other field changed. No backfill needed: history is already in `analytics-state/daily/`.

New test: `lambda/analytics/tests/test_daily_episode_downloads.py` (fake S3, 40 days of data; asserts the dates match and per-episode sums equal dailyDownloads).

## Run
`cd scripts/cdk-build/pipeline/lambda/analytics && /tmp/pv/bin/python -m pytest -q -s tests` -> 1 passed.
Sample output: `{"date":"2026-11-18","episodes":{"380":5,"379":2}}`.

## Retention and size
Same window as dailyDownloads: last 30 days by `>=` cutoff (31 calendar dates at most). Sample with 3 episodes: about 2 KB. Real data with about 40 active episodes per day: roughly 15-20 KB (estimate), small against the existing file (indent=2, 50 episodes, 24 months).

## Deploy
Deployed via CDK; the Lambda code is bundled with Docker (pip install), so Docker must be running.
```
cd /Users/sst/code/aws/podcast/aws-french-podcast/scripts/cdk-build/pipeline
aws sso login --profile podcast
npx cdk diff --profile podcast --region eu-central-1
npx cdk deploy --all --profile podcast --region eu-central-1
```
(`make deploy` in that directory runs `cdk deploy --all --profile podcast --region eu-central-1`.)

Caveat: `main()` returns early with "No new logs" and does not rewrite analytics.json in that case. The field appears at the next scheduled run that finds new logs. To get it immediately (a write, so you run it):
```
aws lambda invoke --function-name podcast-analytics-processor --profile podcast --region eu-central-1 /tmp/out.json
aws s3 cp s3://podcast-stormacq-net/awsfr/site/data/analytics.json - --profile podcast --region eu-central-1 | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['dailyEpisodeDownloads'][-1])"
```
If it still says "No new logs", the watermark has to be moved back or you wait for new CloudFront logs.
