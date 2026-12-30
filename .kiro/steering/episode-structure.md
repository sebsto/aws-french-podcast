---
inclusion: always
---

# Le cloud en français - Guide de Production

## Overview

Ce document décrit l'ensemble du workflow de production du podcast « Le cloud en français » : structure des fichiers, métadonnées, et publication sur les réseaux sociaux.

## Episode Structure

Each podcast episode consists of multiple files stored in S3 and a local markdown file with frontmatter metadata. All files use the episode number as the primary identifier.

## S3 Bucket Structure

**Bucket**: `s3://podcast-stormacq-net/`

### Directory Layout

```
podcast-stormacq-net/
└── awsfr/
    ├── media/         # MP3 audio files
    ├── img/           # Episode images (PNG, WebP)
    ├── text/          # Transcription JSON files
    ├── site/          # Website HTML (deployed by pipeline)
    └── kb-documents/  # Knowledge base documents
```

## File Naming Convention

All files for an episode use the episode number in their filename. For example, episode 378:

### Audio File (1 per episode)
- **Location**: `s3://podcast-stormacq-net/awsfr/media/`
- **Format**: `{episode_number}.mp3`
- **Example**: `378.mp3`

### Image Files (3 per episode, in PNG + WebP)
- **Location**: `s3://podcast-stormacq-net/awsfr/img/`
- **Formats**: PNG and WebP
- **Files**:
  1. `{episode_number}.png` / `{episode_number}.webp` - Social media square image
  2. `{episode_number}-bannerh.png` / `{episode_number}-bannerh.webp` - Horizontal banner
  3. `{episode_number}-bannerv.png` / `{episode_number}-bannerv.webp` - Vertical banner
- **Examples**:
  - `378.png`, `378.webp`
  - `378-bannerh.png`, `378-bannerh.webp`
  - `378-bannerv.png`, `378-bannerv.webp`

### Transcription File (1 per episode)
- **Location**: `s3://podcast-stormacq-net/awsfr/text/`
- **Format**: `{episode_number}-transcribe.json`
  - Episodes 1-99: Zero-padded (e.g., `001-transcribe.json`, `099-transcribe.json`)
  - Episodes 100+: No padding (e.g., `100-transcribe.json`, `378-transcribe.json`)
- **Content**: JSON output from Amazon Transcribe service

## Local Episode Metadata

### Location
- **Path**: `toucan/contents/episodes/{episode_number}/index.md`
- **Example**: `toucan/contents/episodes/378/index.md`

### Markdown Frontmatter Structure

Each episode has a markdown file with YAML frontmatter containing metadata:

```yaml
---
title: "Episode Title"
description: "Episode description text"
episode: 378
duration: "HH:MM:SS"
size: 12345678  # File size in bytes
file: "378.mp3"
social-background: "378.png"
category: "podcasts"
publication: "YYYY-MM-DD HH:MM:SS +0100"
author: "Sébastien Stormacq"
guests:
- name: "Guest Name"
  link: https://linkedin.com/in/guest
  title: "Guest Title/Role"
links:
- text: "Link description"
  link: https://example.com
---
```

### Frontmatter Fields

- **title**: Episode title
- **description**: Full episode description (narrative format)
- **episode**: Episode number (integer)
- **duration**: Audio duration in HH:MM:SS format
- **size**: MP3 file size in bytes
- **file**: MP3 filename (always `{episode}.mp3`)
- **social-background**: Social media image filename (always `{episode}.png`)
- **category**: Always "podcasts"
- **publication**: Publication date and time with timezone
- **author**: Podcast host name
- **guests**: Array of guest objects with name, LinkedIn link, and title. Empty array `[]` for solo episodes.
- **links**: Array of related links with text and URL

## Working with Episodes

### Finding Episode Files

```bash
# List all files for episode 378
aws s3 ls s3://podcast-stormacq-net/awsfr/media/378.mp3 --profile podcast --region eu-central-1
aws s3 ls s3://podcast-stormacq-net/awsfr/img/ --profile podcast --region eu-central-1 | grep "378"
aws s3 ls s3://podcast-stormacq-net/awsfr/text/378-transcribe.json --profile podcast --region eu-central-1
```

### Downloading Episode Files

```bash
# Download audio
aws s3 cp s3://podcast-stormacq-net/awsfr/media/378.mp3 . --profile podcast --region eu-central-1

# Download images
aws s3 cp s3://podcast-stormacq-net/awsfr/img/378.png . --profile podcast --region eu-central-1
aws s3 cp s3://podcast-stormacq-net/awsfr/img/378-bannerh.png . --profile podcast --region eu-central-1
aws s3 cp s3://podcast-stormacq-net/awsfr/img/378-bannerv.png . --profile podcast --region eu-central-1

# Download transcription
aws s3 cp s3://podcast-stormacq-net/awsfr/text/378-transcribe.json . --profile podcast --region eu-central-1
```

### Uploading Episode Files

Use the upload script (add `--dryrun` to preview):

```bash
scripts/upload_episode.sh 378
```

This uploads the MP3 and all image variants (PNG + WebP) for the episode.

Or manually:

```bash
# Upload audio
aws s3 cp 378.mp3 s3://podcast-stormacq-net/awsfr/media/ --profile podcast --region eu-central-1

# Upload images
aws s3 cp 378.png s3://podcast-stormacq-net/awsfr/img/ --profile podcast --region eu-central-1
aws s3 cp 378.webp s3://podcast-stormacq-net/awsfr/img/ --content-type "image/webp" --profile podcast --region eu-central-1
aws s3 cp 378-bannerh.png s3://podcast-stormacq-net/awsfr/img/ --profile podcast --region eu-central-1
aws s3 cp 378-bannerv.png s3://podcast-stormacq-net/awsfr/img/ --profile podcast --region eu-central-1
```

## Publishing Media Files for Episode N (S3)

When the user says "publish the media files for episode N to S3" (or similar), do this with no further questions. Use the AWS CLI with `--profile podcast --region eu-central-1` (never the MCP AWS server). If the CLI reports expired credentials, run `aws sso login --profile podcast` and retry.

### Local source folder

- **Root**: `/Users/sst/kDrive/work/podcast/` (the old `~/kDrive/work/AWS/Podcast` path is obsolete)
- **Episode folder**: a subfolder whose name starts with the episode number. It is either just `{N}` (e.g. `384/`) or `{N} - <title>` (e.g. `380 - ete 2026 - 6/`). Find it with `ls /Users/sst/kDrive/work/podcast/ | grep "^{N}"`.
- The folder also holds working files that must NOT be uploaded: `.pxd`, `.logicx`, `.wav`, `.txt`, stray renamed PNGs. Upload only the files listed below.

### Files to upload

| Local file | S3 key | Content type |
|------------|--------|--------------|
| `{N}.mp3` | `awsfr/media/{N}.mp3` | audio/mpeg |
| `{N}.png`, `{N}-bannerh.png`, `{N}-bannerv.png` | `awsfr/img/<same name>` | image/png (default) |
| `{N}.webp`, `{N}-bannerh.webp`, `{N}-bannerv.webp` | `awsfr/img/<same name>` | `image/webp` (must be set explicitly) |

### Steps

1. Run `scripts/upload_episode.sh {N} --dryrun` and check the listed uploads (it locates the folder, finds the files with `find -maxdepth 2`, and aborts before uploading anything if any of the 7 files is missing).
2. Run `scripts/upload_episode.sh {N}`. If any file (MP3, or PNG/WebP of the square image, bannerv, bannerh) is missing, the script lists them and exits with nothing uploaded.
3. Verify:
   ```bash
   aws s3 ls s3://podcast-stormacq-net/awsfr/media/{N}.mp3 --profile podcast --region eu-central-1
   aws s3 ls s3://podcast-stormacq-net/awsfr/img/ --profile podcast --region eu-central-1 | grep " {N}"
   ```
   Expected: 1 MP3 and up to 6 image files (3 PNG + 3 WebP). Report any variant that was missing locally.
4. No CloudFront invalidation is needed for new media files. Do not invalidate or deploy the site unless asked.

Manual equivalent (per file):

```bash
aws s3 cp "{folder}/{N}.mp3" s3://podcast-stormacq-net/awsfr/media/ --content-type audio/mpeg --profile podcast --region eu-central-1
aws s3 cp "{folder}/{N}.webp" s3://podcast-stormacq-net/awsfr/img/ --content-type image/webp --profile podcast --region eu-central-1
```

### Frontmatter values computed from the MP3

If `toucan/contents/episodes/{N}/index.md` has `size: 0` or `duration: "00:00:00"`, fill them from the local MP3:

```bash
stat -f%z "{folder}/{N}.mp3"                                   # size, in bytes
ffprobe -v error -show_entries format=duration -of csv=p=0 "{folder}/{N}.mp3"   # seconds, convert to HH:MM:SS
```

(Alternatively, `aws s3 ls` shows the size of the uploaded file.)

### Scheduled (future-dated) episodes

An episode whose `publication` date is in the future can be pushed to `main` and deployed ahead of time. This is expected and intended:

- The episode is **not** listed on the home page / episode list (`index.html`) and **not** in `feed.xml` until its publication date.
- Its page (`/awsfr/episodes/{N}/`) and its media (`/awsfr/media/{N}.mp3`, `/awsfr/img/{N}*.png|webp`) are reachable by anyone who knows the URL. This is accepted: do NOT remove the page or the S3 files, and do NOT warn the user about it as a problem.
- Never announce the episode (social media posts, newsletter) before its publication date.
- Podcast apps only see the episode once it appears in `feed.xml`, which requires a site rebuild after the publication date. The pipeline is rebuilt automatically every Friday at 05:00 UTC (06:00 CET) by the EventBridge schedule `french-podcast-friday-pipeline`. Episodes are published on Fridays at 04:00 +0100 (03:00 UTC), so the Friday rebuild publishes them. There is no Wednesday rebuild anymore.

### Pre-publication verification checklist (episode N)

Run this when asked "check that episode N is ready" (all read-only; always write `--profile podcast --region eu-central-1` literally on every aws command, do not put them in a zsh variable, it will not word-split):

1. **Frontmatter** in `toucan/contents/episodes/{N}/index.md`: title, description, `episode`, `duration`, `size`, `file: "{N}.mp3"`, `social-background: "{N}.png"`, `category: "podcasts"`, `publication` (future date, Friday 04:00 +0100), `author`, guests, links.
2. **Size and duration match the real MP3**: `size` equals the S3 object's `ContentLength` and the local file size (`aws s3api head-object --bucket podcast-stormacq-net --key awsfr/media/{N}.mp3 ...`); `duration` equals `afinfo <mp3> | grep "estimated duration"` (seconds, rounded to HH:MM:SS).
3. **S3 objects exist** under `awsfr/`: `media/{N}.mp3` (ContentType `audio/mpeg`) and in `img/`: `{N}`, `{N}-bannerv`, `{N}-bannerh`, each in `.png` (`image/png`) and `.webp` (`image/webp`). That is 7 objects. (`aws s3 ls s3://podcast-stormacq-net/awsfr/img/ ... | grep " {N}[.-]"`.)
4. **Site deployed**: latest `FrenchPodcastPipeline` execution Succeeded and its source commit contains the episode (`aws codepipeline get-pipeline-state --name FrenchPodcastPipeline ...`); `https://podcast.stormacq.net/awsfr/episodes/{N}/` returns 200.
5. **Still hidden if future-dated**: `feed.xml` and `/awsfr/episodes/` do not contain `episodes/{N}`.
6. **Direct media reachable**: `curl -sI https://podcast.stormacq.net/awsfr/media/{N}.mp3` returns 200, `audio/mpeg`, same content-length.
7. **Rebuild will happen**: Scheduler `french-podcast-friday-pipeline` is ENABLED with `cron(0 5 ? * FRI *)` (`aws scheduler get-schedule --name french-podcast-friday-pipeline ...`), and the publication date is a Friday before 05:00 UTC.
8. **Social media content**: `toucan/contents/episodes/{N}/social_media.md` exists (see social-media-preparation). Not needed for the site, needed before announcing.
9. **Transcript** (`text/{N}-transcribe.json`) is not required for publication: automatic transcription is not deployed and recent episodes (382, 383, 384) have none.

Report each item as OK / missing / mismatch.

## Episode Publishing Workflow

1. **Upload MP3 and images**: Run `scripts/upload_episode.sh {episode}` (uploads from `/Users/sst/kDrive/work/podcast/`, see "Publishing Media Files" above)
2. **Create Metadata**: Create `toucan/contents/episodes/{episode}/index.md` with frontmatter
3. **Push to GitHub**: `git push` triggers the CodePipeline which builds and deploys the site
4. **Verify**: Check `https://podcast.stormacq.net/awsfr/episodes/{episode}/` and the RSS feed

### Manual site deploy (if pipeline not yet triggered)

```bash
make prod
aws s3 sync dist/ s3://podcast-stormacq-net/awsfr/site/ --profile podcast --region eu-central-1 --delete
aws cloudfront create-invalidation --distribution-id EO6GCHTJJJV6D --paths "/*" --profile podcast --region us-east-1
```

## URLs

| Resource | URL |
|----------|-----|
| Website | `https://podcast.stormacq.net/awsfr/` |
| Episode page | `https://podcast.stormacq.net/awsfr/episodes/{N}/` |
| RSS feed | `https://podcast.stormacq.net/awsfr/feed.xml` |
| Media (via op3+podtrac) | `https://op3.dev/e,pg=d8347e02-cf46-566b-924b-468b4d848aee/dts.podtrac.com/redirect.mp3/podcast.stormacq.net/awsfr/media/{N}.mp3` |
| Direct media | `https://podcast.stormacq.net/awsfr/media/{N}.mp3` |
| Images | `https://podcast.stormacq.net/awsfr/img/{N}.png` |

## Episode Number Extraction

When working with files, extract the episode number from the filename:

- From MP3: `378.mp3` → `378`
- From transcription: 
  - `001-transcribe.json` → `1` (episodes 1-99 use zero-padding)
  - `378-transcribe.json` → `378` (episodes 100+ use no padding)
- From images: `378.png`, `378-bannerh.png`, `378-bannerv.png` → `378`

## Important Notes

- **Episode numbers are integers, but transcription filenames for episodes 1-99 use zero-padding (001, 002, etc.)**
- **Episodes 100+ use regular numbers in all filenames (no leading zeros)**
- **All files for an episode must use the same episode number**
- **Transcription files always end with `-transcribe.json`**
- **Image files use `.png` and `.webp` formats**
- **Audio files always use `.mp3` format**
- **Local metadata is stored in `toucan/contents/episodes/{episode}/index.md`**
- **S3 paths always include the `awsfr/` prefix**
- **Automatic transcription/content generation is NOT deployed (deferred)**

## Social Media Posting

### Social Media Content File

Each episode has a social media content file at `toucan/contents/episodes/{episode_number}/social_media.md` containing pre-written posts for LinkedIn, Mastodon, and Bluesky.

### How to Post

Use the Kiro CLI Social Media agent to publish posts. The command is:

```bash
kiro-cli-chat --agent "Social Media"
```

Then provide a prompt like:

```
Poste le message LinkedIn et Mastodon de l'épisode {episode_number}. L'image est {episode_number}.webp
```

The agent reads the social media content from `toucan/contents/episodes/{episode_number}/social_media.md` and posts to the configured platforms.

### Social Media Image

- The social media image for posting is `{episode_number}.webp` (WebP format, not PNG)
- This is different from the S3 images which include both PNG and WebP
- The `.webp` image is used specifically for social media posts via the Social Media agent

### Platforms

- **LinkedIn**: Full-length post with hashtags
- **Mastodon**: Full-length post (same as LinkedIn or adapted)
- **Bluesky**: Short version, 300 caractères max (limite Bluesky), avec lien vers l'épisode

### Social Media Content Guidelines

When writing social media posts for an episode:

- **LinkedIn**: Include an emoji hook (🎙), a summary of the episode topic, key figures/stats from the conversation, guest name and title, hashtags (#AWS #Cloud #Podcast, etc.), and end with "🎧 Lien dans les commentaires"
- **Mastodon**: Same content as LinkedIn, or slightly adapted. Hashtags are important for discoverability on Mastodon.
- **Bluesky**: 300 caractères max. Résumé concis du sujet, mention du guest, lien vers l'épisode. Pas de hashtags (peu utilisés sur Bluesky), privilégier un ton conversationnel.
