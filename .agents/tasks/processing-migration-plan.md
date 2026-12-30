# Migration plan: cdk-processing and knowledge base to account 226945380156

Read-only investigation. No code, no AWS write calls, no deploys. All AWS calls used `--profile podcast --region eu-central-1`. The SSO session was valid (account 226945380156). Old account 533267385481 was not accessed.

Paths are relative to `/Users/sst/code/aws/podcast/aws-french-podcast` unless noted. `CDK/` means `scripts/cdk-processing/`.

## 1. Summary

1. **The transcripts were kept.** `s3://podcast-stormacq-net/awsfr/text/` holds 381 `*-transcribe.json` files, so a full re-ingest is possible. Of the 383 episodes in `toucan/contents/episodes/`, 380 have a usable transcript under the standard name. Episode 65 is stored as `_065-transcribe.json`. Only episode 382 (mp3 present, never transcribed) and episode 383 (placeholder, no mp3) have no transcript.
2. **Two other blockers matter more than the bucket rename.**
   - **A Service Control Policy denies Bedrock in the new account.** `bedrock:ListKnowledgeBases`, `bedrock:ListFoundationModels`, `bedrock:ListInferenceProfiles`, `bedrock:ListCustomModels` and `bedrock-agent:ListAgents` returned `AccessDeniedException ... explicit deny in a service control policy ... p-nva6yzyo` (org `o-lzfhtgvhr7`). The knowledge base, Titan embeddings and the Opus content generator cannot work until the SCP is lifted or scoped. Only calls from this account were tested. Whether the deny is regional (for example eu-central-1 only) is unknown. I did not test other regions with write or invoke calls.
   - **The document-processor Lambda cannot be deployed as is.** `CDK/lambda/document-processor/` contains only `index.ts`, `package.json` and `package-lock.json`. `*.js` is gitignored, and `lambda.Code.fromAsset` (`CDK/lib/podcast-knowledge-base-stack.ts:209-218`) zips the directory unbuilt. A fresh checkout therefore ships a Lambda with no `index.js`. The old deploy relied on a manual local `tsc`.
3. **The code is hard-wired to the old bucket layout in 13 places** (section 3). The bucket name, the `media/`, `text/` and `kb-documents/` prefixes (they must become `awsfr/...`), and Step Functions string-split indexes all change.
4. **PR #5 is only partial.** It changes the account in `bin/cdk-infrastructure.ts:12`, a comment in the KB stack, docs and test fixtures. It changes no bucket name, prefix, IAM resource or event pattern. If deployed, the stacks would target the old bucket name in the new account. `main` still has the old account (the PR is not merged).
5. **Existing `kb-documents/` are low quality and should be regenerated, not reused.** All 375 documents have the placeholder header `Title: Episode N`, none has a `Description:` section, and 340 contain old `francais.podcast.go-aws.com` links. The cause is that the RSS parser regex expects `<title><![CDATA[...]]>`, which no longer matches the feed. Regenerate them from `awsfr/text/` transcripts plus the repo front-matter (`toucan/contents/episodes/*/index.md`, 383 files). Do not use the RSS feed: it lists only about 100 items.
6. **Cost is negligible.** Embedding all transcripts is about 2.16M words (about 3.5-4M tokens), roughly $0.1 with Titan Text Embeddings v2 (price from memory, verify). Transcribing episode 382 with Amazon Transcribe is about 40 min, roughly $1.

## 2. Evidence: new-account bucket inspection (`s3://podcast-stormacq-net/awsfr/`)

| Prefix | Objects | Size | Notes |
|---|---|---|---|
| `media/` | 385 | 18.89 GB | 381 episode mp3 (`001.mp3`..`099.mp3` zero-padded, then `100`..`382`), plus `_065.mp3`, `short-aws-podcast-fr-281-v3.mp4`, `test-episode-123.mp3` (32 B), `test-episode-456.mp3` (53 B). Episode 65 is only `_065.mp3`. Bulk copy dated 2026-07-30. `382.mp3` was uploaded 2026-08-25. |
| `text/` | 382 | 350 MB | 380 files `NNN-transcribe.json` (1..99 zero-padded, `100`..`381` plain), plus `_065-transcribe.json` and a 0-byte `.write_access_check_file.temp`. Copied 2026-07-30. Content type is application/json. |
| `kb-documents/` | 375 | 12.3 MB | Files `{N}.txt` with no padding (`1.txt`..`381.txt`), copied 2026-07-30. Total 2.16M words. Largest is `232.txt` (70 KB). |
| `img/` | 826 | 748 MB | Not relevant to processing. |
| `site/` | 461 | 14.5 MB | Pipeline-deployed website. |

Gap analysis against the 383 episode directories in `toucan/contents/episodes/`. Directories are zero-padded for 1..99; numbers below are normalized.

- Episodes without an mp3: **65** (stored as `_065.mp3`) and **383** (placeholder front-matter: `size: 0`, `duration: 00:00:00`, publication 2027-01-01).
- Episodes without a transcript: **65** (stored as `_065-transcribe.json`), **382**, **383**.
- mp3 without a transcript: **382** only, plus the two `test-episode-*` files.
- Transcript without an mp3, or without an episode: none (apart from the `_065` alias).
- Transcript without a kb-document: **342, 343, 344, 345, 346**. The old migration covered episodes 1-341, and 347-381 were later added by the Lambda. 342-346 were probably never ingested or were deleted.
- kb-document without a transcript: none.
- Episodes with no kb-document: 342-346, 382, 383 and 65. Old docs for 65 and 213 were excluded by the first migration (`bulk-knowledge-base-ingestion/MIGRATION_SCRIPT_README.md`: "339 docs, excluding 65 and 213"). 213 now has both a transcript and a kb-document.
- Old-account fingerprints are still inside the copied data. For example `381-transcribe.json` has `"accountId":"533267385481"`. This is harmless.
- Quality check on `kb-documents/381.txt` and `100.txt`: transcript text first, then `---`, `Episode: 100`, `Title: Episode 100` (default), `Date: 2022-03-25...`, `Author: ...`, `Related Links: - Episode Page: https://francais.podcast.go-aws.com/web/episodes/100/index.html`. All 375 documents have the default title and no `Description:` section. 340 contain `go-aws`.

Bucket configuration (read-only `get-*`):

- **EventBridge notifications are already enabled** (`get-bucket-notification-configuration` returns `{"EventBridgeConfiguration": {}}`). The bucket is owned by `PAEFPipelineStack` (`scripts/cdk-build/pipeline/lib/cdk-stack.ts:51-56`: `bucketName: 'podcast-stormacq-net'`, `eventBridgeEnabled: true`, `RETAIN`).
- Versioning: not enabled (empty response).
- Encryption: SSE-S3 (AES256), SSE-C blocked.
- Lifecycle: none (`NoSuchLifecycleConfiguration`).
- Policy status: not public. Ownership: BucketOwnerEnforced.

Other account state:

- CloudFormation: only `PAEFPipelineStack` and `CDKToolkit`.
- EventBridge rules: only `PAEFPipelineStack-PipelineFailureRule...` and `podcast-analytics-daily`.
- `s3vectors list-vector-buckets`: none. No Step Functions state machines. No Transcribe jobs. No SES identities.
- SNS: only `aws-french-podcast-build-failures`, subscribed to seb@stormacq.net.
- The SCP blocks Bedrock reads (section 1, point 2).

## 3. Evidence: the cdk-processing architecture

### Flow (as coded)

Entry point is `CDK/bin/cdk-infrastructure.ts`. It instantiates four stacks with `env = { account: '533267385481', region: 'eu-central-1' }` (lines 10-14). Dependency order is Iam → Workflow → KnowledgeBase → Event.

1. **Event stack** (`lib/podcast-processor-event-stack.ts`):
   - `AwsCustomResource EnableS3EventBridge` calls `putBucketNotificationConfiguration` with `EventBridgeConfiguration: {}` on the bucket (lines 25-58).
   - Rule `PodcastUploadRule` matches `aws.s3` `Object Created`/`Object Put`, bucket `aws-french-podcast-media`, key prefix `media/` (lines 63-79). Target is the transcription state machine, with input `$.detail`.
   - Rule `TranscriptionCompletionRule` matches the same detail types and bucket, key suffix `-transcribe.json` (lines 83-99). Targets are the content-generation state machine and the document-processor Lambda.
2. **Transcription workflow** (Express Step Functions, `lib/podcast-processor-workflow-stack.ts:326-390`):
   - `ExtractBasicInfo` takes `filename` as `States.ArrayGetItem(States.StringSplit(key,'/'),1)` (line 336). `ExtractEpisodeNumber` splits on `.` and takes index 0 (line 348).
   - `StartTranscriptionJob` uses `fr-FR`, mp3, and `OutputKey = text/{episodeNumber}-transcribe.json` into the same bucket (lines 354-376). Its `DataAccessRoleArn` is the Transcribe role.
   - `NotifyTranscriptionStarted` publishes to SNS.
3. **Content-generation workflow** (Express, lines 393-470):
   - Parses the episode number from `object.key` split on `/` at index 1 (line 414). Builds `originalMp3Key = media/{N}.mp3` (line 415).
   - Invokes Lambda `podcast-content-generator` (inline Node 18 code, lines 49-190). That Lambda reads the transcript, rejects keys not starting with `text/` (line 83), and calls Bedrock `global.anthropic.claude-opus-4-5-20251101-v1:0` (line 148) with a French prompt. The prompt is inline and not read from `prompt.txt`; `prompt.txt` is the original design brief. The output is JSON with titles, description and social posts.
   - `SendFinalNotification` emails the result through SNS.
4. **Knowledge base stack** (`lib/podcast-knowledge-base-stack.ts`):
   - `mediaBucket = Bucket.fromBucketName('aws-french-podcast-media')` (lines 30-34).
   - A KB service role can read `bucket` and `bucket/kb-documents/*` (lines 78-82). It can use s3vectors on `french-podcast-kb-vectors-${account}` and invoke Titan embed v2.
   - `CfnKnowledgeBase podcast-transcription-kb` uses type VECTOR, Titan v2 with 1024 dimensions, and S3_VECTORS storage with the vector bucket ARN and index `podcast-kb-vector-index` (lines 99-130).
   - **The vector bucket, the vector index and the data source are created by hand, outside CloudFormation** (lines 36-57, 142-199). The data source ID is hard-coded as `CVHXBD68AY` (line 181) and passed to the Lambda as `DATA_SOURCE_ID` (line 217). KB ID `OT4JU2FZZF` appears only in a comment (line 154) and in docs and scripts.
   - Lambda `podcast-kb-document-processor` (Node 18, 512 MB, 5 min; lines 207-219). It has `grantRead(text/*)`, `grantWrite(kb-documents/*)` (lines 222-227), `bedrock:StartIngestionJob` and `GetIngestionJob` on the KB ARN (lines 231-243), and alarms to the alert topic.
5. **Document processor Lambda** (`lambda/document-processor/index.ts`). It runs once per transcript event:
   - Default bucket `aws-french-podcast-media` (line 65). It rejects keys that do not start with `text/` (line 86). It takes the episode number as `parseInt` of the filename up to the first `-` (lines 150-159), so `_065` gives NaN and fails.
   - It fetches `https://francais.podcast.go-aws.com/web/feed.xml` (lines 260-272) and parses it by regex with a CDATA title (lines 303-308).
   - It writes `kb-documents/${episodeNumber}.txt` (line 484), puts the transcript first and metadata after (the S3 Vectors 2048-byte filterable-metadata limit is the reason), starts one ingestion job per file (lines 520-585), and polls up to 5 minutes (lines 590-700).
6. **IAM stack** (`lib/podcast-processor-iam-stack.ts`):
   - Step Functions role: `s3:GetObject/PutObject` on `aws-french-podcast-media/text/*` (line 68).
   - Transcribe role: `GetObject` on `.../media/*` (line 131) and `PutObject` on `.../text/*` (line 141).
   - The workflow-stack Lambda role has `GetObject` on `.../text/*` (`lib/podcast-processor-workflow-stack.ts:194`) and `bedrock:InvokeModel` on `*`.
7. **Notifications:** two SNS email subscriptions to `stormacq@amazon.com` (`lib/podcast-processor-workflow-stack.ts:35,45`). The user no longer works at Amazon, so this address is probably wrong.

### Everything that must change for the new bucket (`podcast-stormacq-net`, prefix `awsfr/`)

| # | File:line | Current | Change |
|---|---|---|---|
| 1 | `CDK/bin/cdk-infrastructure.ts:10-14` | account 533267385481 | 226945380156 (PR #5 does this) |
| 2 | `CDK/lib/podcast-processor-event-stack.ts:25-58` | Custom resource puts the notification config on `aws-french-podcast-media` | **Delete it.** The bucket is owned by `PAEFPipelineStack` with `eventBridgeEnabled: true`, and EventBridge is already on. A second `PutBucketNotificationConfiguration` would overwrite or fight that configuration. |
| 3 | `.../event-stack.ts:70` and `:90` | bucket name | `podcast-stormacq-net` |
| 4 | `.../event-stack.ts:74` | prefix `media/` | `awsfr/media/`. Also consider restricting to the `.mp3` suffix. The rule cannot combine prefix and suffix, but a Step Functions Choice state or Lambda can check the suffix. Otherwise `awsfr/media/short-...mp4` and `test-episode-*.mp3` would start Transcribe jobs. |
| 5 | `.../event-stack.ts:94` | suffix `-transcribe.json` (any prefix) | Add `awsfr/text/` prefix handling (see item 4: prefix and suffix cannot be combined). Use a prefix `awsfr/text/` and check the suffix in the workflow and Lambda, which already do. |
| 6 | `.../workflow-stack.ts:336` | filename = split index 1 | index 2 (`awsfr/media/382.mp3` → `382.mp3`) |
| 7 | `.../workflow-stack.ts:348-349` | `text/{}-transcribe.json` (line 360 area) | `awsfr/text/{}-transcribe.json` |
| 8 | `.../workflow-stack.ts:414-415` | split index 1; `media/{}.mp3` | index 2; `awsfr/media/{}.mp3` |
| 9 | `.../workflow-stack.ts:83` (inline Lambda) | `startsWith('text/')` | `startsWith('awsfr/text/')` |
| 10 | `.../workflow-stack.ts:194` | `aws-french-podcast-media/text/*` | `podcast-stormacq-net/awsfr/text/*` |
| 11 | `.../iam-stack.ts:68, 131, 141` | `aws-french-podcast-media/{text,media}/*` | `podcast-stormacq-net/awsfr/{text,media}/*` |
| 12 | `.../knowledge-base-stack.ts:33, 80-81, 222-227` | bucket name, `kb-documents/*` | bucket `podcast-stormacq-net`; `awsfr/kb-documents/*` in the KB role policy and in `grantRead('awsfr/text/*')` / `grantWrite('awsfr/kb-documents/*')` |
| 13 | `.../lambda/document-processor/index.ts:65, 86, 484` | default bucket; `text/` guard; `kb-documents/${n}.txt` | `podcast-stormacq-net`; `awsfr/text/`; `awsfr/kb-documents/${n}.txt` |

Further code and config issues:

- **Data source.** `dataSourceId = 'CVHXBD68AY'` (`knowledge-base-stack.ts:181`) is an old-account ID. In the new account the KB gets a new ID. The data source must be created after the KB, with `bucketArn arn:aws:s3:::podcast-stormacq-net` and `inclusionPrefixes ["awsfr/kb-documents/"]`. Then `DATA_SOURCE_ID` must be injected. Decision: read the ID from a CDK context value or an SSM parameter, or manage the data source in CloudFormation. The comment says it is manual because of metadata and recreation issues.
- **Lambda build.** Make the asset build-safe, for example `NodejsFunction` (esbuild) or a `tsc` step before `cdk deploy`. Without it the Lambda has no handler.
- **Runtime.** `NODEJS_18_X` appears in `knowledge-base-stack.ts:211` and `workflow-stack.ts:51`. Node 18 is end-of-life. Move to `NODEJS_22_X` (verify what the account allows). The code uses global `fetch`, which works on 20 and later.
- **RSS source** (`index.ts:260-272`, `bulk-knowledge-base-ingestion/migrate-historical-episodes.ts:32`). Use front-matter, or fix the feed URL and parser. The feed now lives at `https://podcast.stormacq.net/awsfr/feed.xml`. It has about 100 items, unescaped titles (no CDATA) and uses `<itunes:episode>`.
- **Episode number parsing.** `parseInt('_065')` is NaN. The bulk script must map `_065` to 65, or the objects must be renamed after a decision.
- **Per-event ingestion jobs.** Each transcript event starts a full-sync job and polls it. With many events (a bulk upload into `awsfr/text/`) jobs collide. Bedrock allows one running ingestion job per data source, so a `ConflictException` is likely. The Lambda's retry is only 1/2/4 s (lines 520-585). Never trigger the event path in bulk (see the staging plan).
- **Emails.** `stormacq@amazon.com` (`workflow-stack.ts:35,45`) should be an address you control. SNS email subscriptions need a manual confirmation click.
- **Docs and scripts with old IDs** (not functional, but to update): `CDK/README.md:16-19,53,165-168`, `BEDROCK_KB_SETUP.md` (vector bucket and ARNs, lines 12-140), `DEPLOYMENT_SUMMARY.md`, `architecture-diagram.md:18,107,118,168-170`, `lambda/document-processor/README.md:25,66`, `scripts/bulk-knowledge-base-ingestion/{migrate-historical-episodes.ts:14,28,32,616-617,675-676, .js, create-index-request.json:2, package.json:9}`, `scripts/bulk-transcribe/bulk-transcribe.py:27`, `scripts/podcast-search-mcp-server/` (default `RSS_FEED_URL`, `BEDROCK_KB_ID=OT4JU2FZZF` in README, `QUICK_START.md` and `UV_INTEGRATION.md`). The MCP search server reads the KB, so its KB ID must be updated after the new KB exists.

## 4. Why 14 tests fail on main (none because of the account)

Run: `cd scripts/cdk-processing && npx jest`. Result: 4 suites failed, 11 passed; 15 tests failed, 163 passed. The brief's "14" is the 6 + 8 below. The fifteenth was a flaky property test that passed on re-run.

| Suite | Failing | Cause | Related to account/bucket? |
|---|---|---|---|
| `test/eventbridge-integration.test.ts` | 6 | It is a **live** integration test (header says it needs credentials and deployed infrastructure). It puts `text/999-transcribe.json` into the hard-coded old bucket (`:20`), uses `new S3Client({region})`, and fails inside the SDK with `A dynamic import callback was invoked without --experimental-vm-modules`. | No. It would fail the same way on the right account. It is also wrong for the new layout (bucket and prefix). Treat it as a manual smoke test and exclude it from the default `jest` run. |
| `test/podcast-knowledge-base-stack.test.ts` | 8 | Stale. Tests expect `AWS::Bedrock::DataSource` ×1 (lines 193-230), `DATA_SOURCE_ID` as `Fn::GetAtt` on `PodcastDataSource` (lines 278-293), output description `ID of the S3 data source` and `bedrock-agent:StartIngestionJob` actions (lines 323-337). The stack deliberately has no data source (commented out, `knowledge-base-stack.ts:181-199`), has a hard-coded ID with description "(managed manually)", and uses the correct IAM prefix `bedrock:`. | No. Introduced when the data source was moved out of CloudFormation. Update the tests to the new reality. |
| `test/migration-script.unit.test.ts` | whole suite fails to load | Imports `../../bulk-knowledge-base-ingestion/migrate-historical-episodes`, which needs `@aws-sdk/client-s3`, but `scripts/bulk-knowledge-base-ingestion/` has no `node_modules`. | No. Fix with `npm ci` in that directory (or move the shared functions). |
| `test/document-processor-structure.property.test.ts` | 1 (flaky) | Property test with random input; passed on re-run. | No. Possible seed-dependent edge case. Note it and re-run with the failing seed if it recurs. |

PR #5 only edits fixture strings in these files, so it does not change any of these outcomes. Note that `test/cdk-infrastructure.test.ts` and the other property tests pass, and they pin `aws-french-podcast-media` or old paths in places. Section 3's changes will require updating assertions there too (run `npx jest` after each change).

## 5. Migration plan

### Phase 0: decisions and unblocking (no code)

- Resolve the Bedrock SCP (section 6, question 1). Without it, nothing in the KB or content-generation path can run. Test with `aws bedrock-agent list-knowledge-bases --profile podcast --region eu-central-1` until it stops returning `AccessDenied`.
- Confirm Titan Text Embeddings v2 (`amazon.titan-embed-text-v2:0`) and the Claude model are allowed in eu-central-1 for the account.
- Check the old account (you run these, using the old-account profile): `aws s3 ls s3://aws-french-podcast-media/ --recursive --summarize`, `aws s3 ls s3://aws-french-podcast-media/text/ --summarize`, `aws s3 ls s3://aws-french-podcast-media/kb-documents/ --summarize`. Compare counts with section 2 (381 mp3, 382 text, 375 docs here). Also `aws s3 sync --dryrun` from old to new for `text/` and `media/` to see if anything is missing. Expect only differences from 2026-07-30 onward.

### Phase 1: code changes (one PR, on top of PR #5 or a follow-up)

Order by dependency; each step should leave `npx jest` green for its scope:

1. Apply items 1-13 of the table in section 3, keeping `awsfr/` and the bucket name in **one shared constant** (for example `lib/config.ts` exporting `MEDIA_BUCKET = 'podcast-stormacq-net'` and `PREFIX = 'awsfr/'`) instead of 13 string literals. Delete the `EnableS3EventBridge` custom resource.
2. Fix the Lambda packaging (`NodejsFunction`, or a documented `npm ci && npx tsc` step in the `Makefile`) and the runtime (Node 22).
3. Replace RSS metadata with episode front-matter. Because a Lambda cannot read the git repo, there are two options: (a) the bulk script reads `toucan/contents/episodes/*/index.md` locally for historical episodes, and the Lambda keeps a fixed RSS fallback at `https://podcast.stormacq.net/awsfr/feed.xml` with a parser that handles non-CDATA titles; or (b) the site build publishes a small `awsfr/site/episodes.json` that the Lambda fetches. I recommend (a) now because it is the smaller change.
4. Parse the episode number so `_065` maps to 65 (or rename the objects).
5. Update SNS email recipients (`workflow-stack.ts:35,45`).
6. Update stale tests (section 4): KB stack tests to the manual-data-source design, move `eventbridge-integration` out of the default run (for example `testPathIgnorePatterns` plus an `npm run test:integration` script), `npm ci` in `bulk-knowledge-base-ingestion`. Update docs listed in section 3.
7. Update `scripts/bulk-knowledge-base-ingestion/migrate-historical-episodes.ts` (and the compiled `.js`, which is committed there; regenerate with `tsc`): `S3_BUCKET = 'podcast-stormacq-net'`, `TEXT_PREFIX = 'awsfr/text/'`, `KB_DOCUMENTS_PREFIX = 'awsfr/kb-documents/'`, no default KB or data source IDs (fail if env is unset), and the metadata change from step 3. The script already does batches of 10, listing, per-episode build, one full ingestion job at the end, and polling for up to 10 minutes (lines 177-300, 615-720).

### Phase 2: staged deployment (you run these; every command needs `--profile podcast --region eu-central-1`)

Stack order matters, and the event stack comes last so that nothing fires on the bulk-copied objects. Existing objects in `awsfr/text/` will not fire anything, because EventBridge emits events only for new writes.

```bash
cd /Users/sst/code/aws/podcast/aws-french-podcast/scripts/cdk-processing
npm ci && npm run build && npx jest          # expect all unit tests green

# Stage A: IAM only, no cost, no events
npx cdk diff   PodcastProcessorIamStack --profile podcast --region eu-central-1
npx cdk deploy PodcastProcessorIamStack --profile podcast --region eu-central-1

# Stage B: workflow stack (state machines, SNS, content-generator Lambda). Confirm SNS emails afterwards.
npx cdk diff   PodcastProcessorWorkflowStack --profile podcast --region eu-central-1
npx cdk deploy PodcastProcessorWorkflowStack --profile podcast --region eu-central-1

# Stage C (manual prerequisites, once the Bedrock SCP allows it; see BEDROCK_KB_SETUP.md steps 1-2 and create-index-request.json)
aws s3vectors create-vector-bucket --vector-bucket-name french-podcast-kb-vectors-226945380156 --profile podcast --region eu-central-1
aws s3vectors create-index --cli-input-json file://../bulk-knowledge-base-ingestion/create-index-request.json --profile podcast --region eu-central-1
#   (edit the bucket name in create-index-request.json first: line 2 still has 533267385481)

# Stage D: knowledge base stack, then create the data source and capture its ID
npx cdk diff   PodcastKnowledgeBaseStack --profile podcast --region eu-central-1
npx cdk deploy PodcastKnowledgeBaseStack --profile podcast --region eu-central-1
KB_ID=$(aws cloudformation describe-stacks --stack-name PodcastKnowledgeBaseStack --profile podcast --region eu-central-1 --query "Stacks[0].Outputs[?OutputKey=='KnowledgeBaseId'].OutputValue" --output text)
aws bedrock-agent create-data-source --knowledge-base-id "$KB_ID" --name podcast-transcriptions \
  --data-source-configuration '{"type":"S3","s3Configuration":{"bucketArn":"arn:aws:s3:::podcast-stormacq-net","inclusionPrefixes":["awsfr/kb-documents/"]}}' \
  --vector-ingestion-configuration '{"chunkingConfiguration":{"chunkingStrategy":"FIXED_SIZE","fixedSizeChunkingConfiguration":{"maxTokens":512,"overlapPercentage":10}}}' \
  --profile podcast --region eu-central-1
#   put the returned dataSourceId into the stack (replace the hard-coded value) and redeploy the KB stack so the Lambda gets it

# Stage E: re-ingest (section 5, Phase 3). Do this BEFORE the event stack.

# Stage F: event stack last
npx cdk diff   PodcastProcessorEventStack --profile podcast --region eu-central-1
npx cdk deploy PodcastProcessorEventStack --profile podcast --region eu-central-1
```

Why this order: the KB must exist before the Lambda, the Lambda before the event rule, and the data source ID is only known after the KB. Because the data source is created by hand, a stack redeploy after Stage D is needed to inject its ID. To avoid the hand-off, put the ID in an SSM parameter and read it in the stack.

### Phase 3: re-ingest the transcripts

What exists and is usable: 380 standard-name transcripts, plus `_065-transcribe.json` (map to episode 65), ready to use. Exclude `.write_access_check_file.temp`. Episodes 382 (needs transcription) and 383 (no audio yet) are not ingestible. Spot-check that transcripts parse: each has `results.transcripts[0].transcript` (the shape the Lambda validates, `index.ts:177-215`); `381-transcribe.json` was read and conforms.

Can the kb-documents be regenerated from `awsfr/text/`? Yes. Document = transcript text, then `---`, then a metadata block. The existing script does exactly that.

Procedure (a modified `migrate-historical-episodes.ts`, run locally with `AWS_PROFILE=podcast`):

1. List `awsfr/text/`, keep keys matching `^awsfr/text/(_?\d+)-transcribe\.json$`, convert to an integer episode number (so `001` → 1 and `_065` → 65).
2. Load front-matter for each episode from `toucan/contents/episodes/NNN/index.md` (title, description, publication, guests, links) and emit the metadata block after the transcript. Keep the transcript first to stay under the 2048-byte filterable-metadata limit.
3. Write `awsfr/kb-documents/{N}.txt` in batches of 10 (the script's `BATCH_SIZE`). Because the key is deterministic, rerunning overwrites and is idempotent. Reruns re-embed only changed files, because ingestion is incremental per object.
4. Start **one** ingestion job after all writes: `KNOWLEDGE_BASE_ID` and `DATA_SOURCE_ID` from stack outputs and Stage D. Poll `get-ingestion-job` until `COMPLETE` (script allows 120 polls of 5 s, which may be short for 381 documents. Raise it or loop.) Do not start a second job while one is running.
5. Do not touch `awsfr/text/` (no copies, no re-uploads), so no events fire even if the event stack is deployed.

Monitoring and verification:

```bash
aws bedrock-agent list-ingestion-jobs --knowledge-base-id "$KB_ID" --data-source-id "$DS_ID" --profile podcast --region eu-central-1
aws bedrock-agent get-ingestion-job   --knowledge-base-id "$KB_ID" --data-source-id "$DS_ID" --ingestion-job-id "$JOB" --profile podcast --region eu-central-1   # statistics: numberOfDocumentsScanned / Indexed / Failed
aws s3 ls s3://podcast-stormacq-net/awsfr/kb-documents/ --profile podcast --region eu-central-1 | wc -l                  # expect 381 (+ episodes added later)
aws s3vectors list-vectors --vector-bucket-name french-podcast-kb-vectors-226945380156 --index-name podcast-kb-vector-index --max-results 5 --profile podcast --region eu-central-1
aws bedrock-agent-runtime retrieve --knowledge-base-id "$KB_ID" --retrieval-query text="Mach XNU Darwin NeXT" --profile podcast --region eu-central-1
```

Expected counts: documents scanned and indexed 381, failed 0. Sample queries: a topic from a historical episode (for example "AWS Billing Conductor", episode 100) should return episode 100; "Graviton" should return several episodes. Check that the returned metadata shows the real title, not `Episode N`.

Cost and quota notes (verify prices and quotas for eu-central-1 before running):

- Embeddings: 2.16M words, about 3.5-4M tokens, order of $0.1. S3 Vectors storage is negligible (381 documents split at 512 tokens gives about 8-10k vectors).
- Ingestion runs per data source one at a time. Start one job and poll. Bedrock ingestion has per-job data size limits that this corpus (about 12 MB) is far below.
- The SDK call `StartIngestionJob` is idempotent from your side because it syncs the data source with S3.

### Phase 4: episodes without transcripts

- **Episode 382** (mp3 present, 55 MB, about 40 min): after Stage F, there is no event for the already-present `awsfr/media/382.mp3`. Start it by hand with Step Functions or by re-copying the object to itself (`aws s3 cp` onto the same key creates a new event). The Transcribe job takes the mp3, writes `awsfr/text/382-transcribe.json`, and then the event path generates content, writes `awsfr/kb-documents/382.txt` and ingests it. Transcribe cost is about $1 at $0.024 per minute (verify).
- **Episode 383**: nothing to do until the mp3 exists (placeholder dated 2027-01-01).
- **Episode 65**: do not re-transcribe; use `_065-transcribe.json`. Optionally rename `_065.*` objects to `065.*` if you want a consistent layout. That is a write, and a rename of `_065-transcribe.json` under `awsfr/text/` after Stage F would trigger the event path, so do it before Stage F or leave it.
- No other episode needs Transcribe. The old `bulk-transcribe/bulk-transcribe.py` (`BUCKET_NAME` line 27) is not needed unless you want to re-transcribe for quality; if so, 381 episodes of audio are 18.9 GB, roughly 380 × 30-60 min × $0.024, order of $300-500 (rough estimate; check real total duration).

### Rollback

- Stages A, B, D and F are CloudFormation: `npx cdk destroy <Stack> --profile podcast --region eu-central-1`. Destroy in reverse order (Event, KnowledgeBase, Workflow, Iam). Log groups use DESTROY. The bucket is RETAIN and is not part of these stacks, so no data is deleted.
- Manual resources (vector bucket, index, data source) must be deleted with `aws s3vectors delete-index`, `delete-vector-bucket` and `aws bedrock-agent delete-data-source`.
- If the re-ingest is wrong: delete the `awsfr/kb-documents/` objects you wrote (keep a listing first) and re-run. With bucket versioning off, overwritten documents cannot be recovered, so back them up first: `aws s3 sync s3://podcast-stormacq-net/awsfr/kb-documents/ ./kb-documents-backup/ --profile podcast --region eu-central-1` (about 12 MB).
- To stop automatic processing quickly without destroying anything: `aws events disable-rule --name <rule> --profile podcast --region eu-central-1` for the two rules.

## 6. Open questions for the user

1. **Bedrock SCP.** Who owns org `o-lzfhtgvhr7`, policy `p-nva6yzyo`? Is Bedrock intentionally blocked, or blocked outside certain regions? Without this, the whole knowledge base plan stalls. Decide: lift it, scope it to eu-central-1/needed actions, or host the KB in another account/region.
2. **Keep S3 Vectors** (current design, cheap and serverless) **or** switch to OpenSearch Serverless? I recommend keeping S3 Vectors: about 10k vectors, no idle cost. Confirm the service is available in eu-central-1 (the account listed vector buckets without error, which suggests yes).
3. **Region.** Keep eu-central-1 for everything (matches the bucket and the pipeline)? Opus is called through the `global.` inference profile, so the region is mostly about Bedrock KB and embeddings.
4. **Do you still want the automatic pipeline** (mp3 upload triggers Transcribe, then Opus generates titles, descriptions and social posts, then an email)? The social-media content is now written by the Kiro agent. A smaller scope would be KB-only (transcript to document to ingestion) and would drop the Step Functions workflows and Opus Lambda.
5. **Email recipient** for notifications: `seb@stormacq.net` like the pipeline topic?
6. **Metadata source:** front-matter via the bulk script now (recommended), RSS with a repaired parser, or a published `episodes.json`?
7. **Episode 65 naming:** keep `_065`, or rename the objects (mp3, transcript, and the stale `short-aws-podcast-fr-281-v3.mp4`, `test-episode-*` files could be deleted)? Cleaning test files is a write you need to approve.
8. **Old account:** does `aws-french-podcast-media` still hold anything not in the new bucket (Section 5, Phase 0 commands)? The old KB `OT4JU2FZZF` and data source `CVHXBD68AY` can be deleted only after the new KB is validated. The MCP search server also still points to `OT4JU2FZZF`.
9. **Data source in CloudFormation or manual?** The comment says it was moved out to avoid data loss on recreation. In a new account there is no data to lose, so managing it in CloudFormation would remove the two-step deploy.
10. **Re-transcribe everything?** Existing transcripts came from the old pipeline and look fine (381 sampled). I suggest no.
