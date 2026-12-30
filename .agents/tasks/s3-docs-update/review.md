# Review: s3-docs-update (commit ed8b624)

Verdict: APPROVED. No blockers.

- Steering (`episode-structure.md`, `aws-cli-usage.md`, `social-media-preparation.md`) now covers the "publish media for episode N" flow. It names the local root `/Users/sst/kDrive/work/podcast/` and both folder forms (`{N}`, `{N} - title`). It lists the mp3 and the 6 png/webp variants with S3 keys under `awsfr/`, sets `image/webp` explicitly, shows the `aws s3 ls` verification and the size/duration frontmatter commands, and says not to invalidate or deploy.
- `scripts/upload_episode.sh`: bucket `podcast-stormacq-net`, prefixes `awsfr/media` and `awsfr/img`, profile `podcast`, region `eu-central-1`, path `~/kDrive/work/podcast`, `--dryrun` support, and webp content type. `bash -n` passes (recorded in the commit message, and a re-check returned ok).
- `delete_episode.sh` and `convert-images-to-webp.sh` were also moved to the new bucket and prefix. This is the same stale-reference class and the changes are small.
- The recorded verification is a `bash -n` run and a `--dryrun` for 384. No real uploads, deploys or invalidations were done.
- Remaining old-bucket and old-domain strings sit in episode content, the legacy section and negative example of `aws-cli-usage.md`, historical `.agents/tasks` plans, and the unused KB ingestion scripts. These are not agent-facing instructions for this workflow. The old `mwinit` check in `delete_episode.sh` was already there and is out of scope.
