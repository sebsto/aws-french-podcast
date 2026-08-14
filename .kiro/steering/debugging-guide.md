---
inclusion: manual
---

# Podcast Publishing Debugging Guide

This guide documents common issues when podcast episodes don't appear on the website or RSS feed, based on lessons learned from debugging episode 379.

## Quick Diagnosis Checklist

When an episode isn't appearing, verify each step in order:

### 1. Episode Metadata Exists
```bash
cat toucan/contents/episodes/{N}/index.md
```
- Check `publication` date is in the past
- Verify all required frontmatter fields are present

### 2. Media Files Are Uploaded
```bash
aws s3 ls s3://podcast-stormacq-net/awsfr/media/{N}.mp3 --profile podcast --region eu-central-1
aws s3 ls s3://podcast-stormacq-net/awsfr/img/ --profile podcast --region eu-central-1 | grep {N}
```

### 3. HTML Page Is Deployed
```bash
aws s3 ls s3://podcast-stormacq-net/awsfr/site/episodes/{N}/ --profile podcast --region eu-central-1
```

### 4. RSS Feed Contains Episode
```bash
curl -s https://podcast.stormacq.net/awsfr/feed.xml | grep -o "<title>.*{N}.*</title>"
```

### 5. Feed Last Update Time
```bash
aws s3 ls s3://podcast-stormacq-net/awsfr/site/feed.xml --profile podcast --region eu-central-1
```
Compare the timestamp with the episode's publication date.

### 6. Pipeline Execution History
```bash
aws codepipeline list-pipeline-executions --pipeline-name FrenchPodcastPipeline --profile podcast --region eu-central-1 --max-items 5
```
Check if the pipeline ran after the episode's publication date.

### 7. Scheduled Triggers Exist
```bash
aws scheduler list-schedules --profile podcast --region eu-central-1
```
Should show `paef-pipeline-wed` and `paef-pipeline-fri` schedules.

## Common Root Causes

### Episode in Site but Not in RSS Feed

**Symptom**: HTML page exists at `/episodes/{N}/`, but episode is missing from `feed.xml`.

**Cause**: The static site generator (Toucan) was built before the publication date passed. Toucan only includes episodes with `publication` date in the past at build time.

**Fix**: Trigger a new pipeline execution:
```bash
aws codepipeline start-pipeline-execution --name FrenchPodcastPipeline --profile podcast --region eu-central-1
```

### Pipeline Not Running on Schedule

**Symptom**: Last pipeline execution is older than expected (should run Wed/Fri at 5am UTC).

**Cause**: EventBridge Scheduler rules may be missing or disabled.

**Investigation**:
```bash
# Check schedules exist
aws scheduler list-schedules --profile podcast --region eu-central-1

# Check schedule details
aws scheduler get-schedule --name paef-pipeline-wed --profile podcast --region eu-central-1
aws scheduler get-schedule --name paef-pipeline-fri --profile podcast --region eu-central-1
```

**Fix**: Redeploy the CDK stack:
```bash
cd scripts/cdk-build/pipeline
npx cdk deploy --profile podcast
```

### CloudFront Serving Stale Content

**Symptom**: S3 has updated files but website shows old content.

**Fix**: Invalidate CloudFront cache:
```bash
aws cloudfront create-invalidation --distribution-id EO6GCHTJJJV6D --paths "/*" --profile podcast --region us-east-1
```

### Publication Date in the Future

**Symptom**: Episode metadata exists, all files uploaded, but not appearing anywhere.

**Cause**: Toucan filters out episodes with future publication dates.

**Fix**: Wait for the date to pass, then trigger pipeline. Or adjust the publication date if it was set incorrectly.

## Key Investigation Commands

All commands use `--profile podcast --region eu-central-1` unless noted.

### S3 Operations
```bash
# List episode media
aws s3 ls s3://podcast-stormacq-net/awsfr/media/{N}.mp3

# List episode images
aws s3 ls s3://podcast-stormacq-net/awsfr/img/ | grep {N}

# Check deployed site
aws s3 ls s3://podcast-stormacq-net/awsfr/site/episodes/{N}/

# Check feed timestamp
aws s3 ls s3://podcast-stormacq-net/awsfr/site/feed.xml
```

### Pipeline Operations
```bash
# Recent executions
aws codepipeline list-pipeline-executions --pipeline-name FrenchPodcastPipeline --max-items 10

# Trigger manual run
aws codepipeline start-pipeline-execution --name FrenchPodcastPipeline

# Check pipeline state
aws codepipeline get-pipeline-state --name FrenchPodcastPipeline
```

### Scheduler Operations
```bash
# List all schedules
aws scheduler list-schedules

# Get schedule details
aws scheduler get-schedule --name paef-pipeline-wed
aws scheduler get-schedule --name paef-pipeline-fri
```

### CloudFront Operations (use us-east-1)
```bash
# Invalidate cache
aws cloudfront create-invalidation --distribution-id EO6GCHTJJJV6D --paths "/*" --region us-east-1

# Check invalidation status
aws cloudfront list-invalidations --distribution-id EO6GCHTJJJV6D --region us-east-1
```

## Debugging Decision Tree

```
Episode not appearing?
│
├─ Does toucan/contents/episodes/{N}/index.md exist?
│  └─ No → Create the episode metadata file
│
├─ Is publication date in the past?
│  └─ No → Wait or fix the date
│
├─ Is the HTML page deployed to S3?
│  └─ No → Check pipeline ran after episode was created
│
├─ Is the episode in the RSS feed?
│  └─ No → Check feed.xml timestamp vs publication date
│      └─ Feed older than publication → Trigger pipeline
│
├─ Is CloudFront serving the updated feed?
│  └─ No → Invalidate CloudFront cache
│
└─ Are scheduled triggers working?
   └─ No → Check EventBridge Scheduler rules, redeploy CDK if missing
```

## Lessons Learned

1. **Always check the feed timestamp** - The HTML page can exist without the episode being in the RSS feed if the build happened before the publication date.

2. **Scheduled triggers are critical** - The podcast relies on Wed/Fri scheduled builds to include newly-published episodes. If these are missing, episodes won't appear even after their publication date passes.

3. **CDK deployments can remove resources** - When refactoring CDK stacks, verify that scheduled triggers and other "background" resources aren't accidentally removed.

4. **Git pushes trigger builds, but aren't the only trigger** - Don't assume a git push is needed. Scheduled triggers exist specifically to pick up episodes whose publication date has just passed.
