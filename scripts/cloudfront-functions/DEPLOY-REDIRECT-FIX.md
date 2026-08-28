# Deploy updated redirect-to-new-domain CloudFront Function

## Problem

The short link `sebs.to/paef` redirects to `francais.podcast.go-aws.com/web/podcasts/index.html`.
The CloudFront Function on the old account rewrites `/web/*` to `/awsfr/*`, producing `podcast.stormacq.net/awsfr/podcasts/index.html` — a path that does not exist (404).

The old `/web/podcasts/index.html` was the episode listing page. On the new site, that content lives at the homepage `/awsfr/`.

## What changed

The file `redirect-to-new-domain.js` (in this directory) now has a specific rule so that `/web/podcasts/index.html`, `/web/podcasts/`, and `/web/podcasts` all redirect to `/awsfr/` instead of the non-existent `/awsfr/podcasts/...`.

## Target environment

- **AWS Account**: 533267385481
- **AWS CLI profile**: `podcast-old`
- **Region**: `us-east-1` (CloudFront Functions are always managed from us-east-1)
- **CloudFront Function name**: `redirect-to-new-domain`
- **Distribution ID**: E1ISBCP7FGZK4S
- **Distribution domain**: francais.podcast.go-aws.com

## Steps to deploy

Run from the repo root.

### 1. Authenticate

```bash
aws sso login --profile podcast-old
```

### 2. Get the current ETag

```bash
ETAG=$(aws cloudfront describe-function \
  --name redirect-to-new-domain \
  --stage LIVE \
  --profile podcast-old --region us-east-1 \
  --query 'ETag' --output text)
echo "Current ETag: $ETAG"
```

### 3. Push updated code to DEVELOPMENT stage

```bash
UPDATE_ETAG=$(aws cloudfront update-function \
  --name redirect-to-new-domain \
  --if-match "$ETAG" \
  --function-config '{"Comment":"301 redirect francais.podcast.go-aws.com to podcast.stormacq.net","Runtime":"cloudfront-js-1.0"}' \
  --function-code fileb://scripts/cloudfront-functions/redirect-to-new-domain.js \
  --profile podcast-old --region us-east-1 \
  --query 'ETag' --output text)
echo "Update ETag: $UPDATE_ETAG"
```

### 4. Publish to LIVE

```bash
aws cloudfront publish-function \
  --name redirect-to-new-domain \
  --if-match "$UPDATE_ETAG" \
  --profile podcast-old --region us-east-1
```

No distribution redeployment or cache invalidation is needed — the function is already associated with the distribution. Changes propagate in ~15 seconds.

### 5. Validate

```bash
sleep 15
scripts/cloudfront-functions/validate-redirect.sh
```

Expected output — all checks should pass, including three new ones:

```
OK    /
OK    /web/episodes/377/index.html
OK    /web/podcasts/feed.xml
OK    /web/podcasts/index.html        ← NEW: should redirect to /awsfr/
OK    /web/podcasts/                  ← NEW: should redirect to /awsfr/
OK    /web/podcasts                   ← NEW: should redirect to /awsfr/
OK    /media/378.mp3
OK    /img/378.png

All redirect checks passed.
```

## Quick manual check

```bash
curl -I https://francais.podcast.go-aws.com/web/podcasts/index.html
# Expected: 301 -> https://podcast.stormacq.net/awsfr/
```
