# AWS Context "Access denied" on PodcastAgentContext: investigation

## Summary

- **No IAM, S3, KMS or cross-account denial exists in CloudTrail for the failing retrievals.** In 401955065246 (eu-west-1) and 226945380156 (eu-central-1 and eu-west-1), the only AccessDenied events since 2026-12-28T08:00Z are four unrelated `sts:AssumeRole` denials (CDK roles in account 533267385481, 2026-12-29T08:31Z).
- **The context has no data to read.** The only data source is a Bedrock managed knowledge base (KB) `TUB8ZRYWI3` that crawls the RSS feed. Its single ingestion job indexed 0 documents. The KB therefore returns 0 passages (confirmed with `aws bedrock-agent-runtime retrieve`, which returned `retrievalResults: []`).
- **The context itself was never ingested.** CloudTrail has no `IngestAgentContext` event and no `AssumeRole` on the context ingestion role `AWSContextIngestion-PodcastCloudEnFrancais-rn5v8`. This is the most likely reason for "Access denied." on the context ARN source, but I could not prove it (see Uncertain).
- **The cross-account angle does not apply.** The context reads no S3, Glue or Athena data in 226945380156. The crawler fetches `https://podcast.stormacq.net/awsfr/feed.xml` over public HTTPS (HTTP 200, 456 KB, 100 `<item>`). The bucket policy in 226945380156 only allows CloudFront OAC, which is irrelevant here.

## Evidence

### Context and connection (401955065246, eu-west-1)

- `aws context get-agent-context`: `ac-331d1d0a6e694c2b9fe5672c6115b34a`, status ACTIVE, created 2026-12-29T08:23:44Z. It has one connection mapping: `conn-921c4b2b751b4ecfb0329e6f65df8bc7`, type `BEDROCK_KNOWLEDGE_BASE`, extractionDepth STANDARD, ontology `arn:aws:context:eu-west-1::ontology/enterprise`. Encryption is AWS_OWNED (no KMS).
- The custom ontology `Podcast` (`ont-facc7a3d32864a92a0ece99e882c74a3`, PUBLISHED, created 08:32Z) is **not mapped** to the context. The mapping uses the built-in `enterprise` ontology. The local source is `ontology/aws-context.ttl`.
- `aws context get-connection`: data source is `arn:aws:bedrock:eu-west-1:401955065246:knowledge-base/TUB8ZRYWI3`. Ingestion role is `arn:aws:iam::401955065246:role/service-role/AWSContextIngestion-PodcastCloudEnFrancais-rn5v8`.
- That role's trust policy allows only `bedrock.amazonaws.com`, conditioned on `aws:SourceAccount=401955065246` and `aws:SourceArn=...knowledge-base/TUB8ZRYWI3`. Its attached policy allows `context:IngestAgentContext` (condition `context:SourceArn` = the KB) and `bedrock:SendKnowledgeBaseEntities` on the KB. Both are correct for the stated purpose.
- The curation policy `system-default-curation-policy` is ACTIVE.

### Knowledge base TUB8ZRYWI3

- It is type MANAGED, status ACTIVE. Its execution role `AmazonBedrockExecutionRoleForKnowledgeBase_90d46` trusts `bedrock.amazonaws.com` for KBs in the account. It has only a CloudWatch policy, which is fine for a managed KB.
- The data source `1ZXOJWGBAP` (web-data-source) is a `MANAGED_KNOWLEDGE_BASE_CONNECTOR`, `type: WEB`, with `syncScope: PATH_SPECIFIC`, `crawlDepth: 1`, seed URL `https://podcast.stormacq.net/awsfr/feed.xml`, and a weekly sync on Friday.
- Ingestion job `O1CRMEXYNJ` is COMPLETE (07:48:28Z to 07:49:29Z). Its statistics are `numberOfDocumentsScanned: 1`, `numberOfDocumentsSkipped: 1`, `numberOfNewDocumentsIndexed: 0`, `numberOfDocumentsFailed: 0`. The crawler fetched the feed XML as the one seed page and skipped it, so nothing was indexed. The likely cause is that the web connector does not parse an RSS/XML page and does not follow its links. This is uncertain, because the job gives no skip reason.
- Retrieval at 08:36Z shows `AssumeRole` of the KB execution role by `bedrock.amazonaws.com` with session names `BKB-Retrieve-TUB8ZRYWI3-...` at 08:36:09, 08:36:11 and 08:36:12Z. None has an errorCode. This matches the console trace, where the TUB8ZRYWI3 retrievals succeed with no passages.

### CloudTrail

- Account 401955065246, eu-west-1, lookup since 2026-12-28:
  - `context.amazonaws.com` events: only Get/List/CreateOntology/DeleteOntology/ListOntologyInductions/GetConnection/GetCurationPolicy. The one error is `GetSampleAgentContextJob` with `ResourceNotFoundException` (08:30:22Z), which is harmless.
  - No `IngestAgentContext`, `AgenticRetrieveStream` or `Retrieve` management events appear. The `lookup-events` API shows only management events, so these may be data events that are not recorded here.
  - Zero events with an errorCode in the 08:36:00 to 08:36:30Z window.
  - The `AssumeRole` calls in that window are the KB execution role (above) and unrelated Alexa Lambda roles.
- Account 226945380156: the four AccessDenied events are listed under "CloudTrail" in Summary, so they are unrelated (a CDK deploy against the legacy account 533267385481). eu-west-1 has 0 events.
- The caller (`AWSReservedSSO_AdministratorAccess_32516bc000d8c2a0/sst`) has no permissions boundary. A call-time failure shown as "Access denied." with no CloudTrail trace points to a service-side authorization or state check. The IAM evidence does not point to a missing permission.

## Conclusions

1. **The KB returns no passages** because the web crawl indexed nothing. This is a data problem, not a permission problem.
2. **"Access denied." on the context source** is most likely caused by the context never completing ingestion. Its ingestion role was never assumed and `IngestAgentContext` was never called. This is a hypothesis. I found no explicit denial.
3. **Cross-account access is not involved.** No permissions in 226945380156 need to change.

## Recommendations (nothing was changed)

All commands use the account that owns the resource. Run the ones for the KB in 401955065246 with the default profile and `--region eu-west-1`.

1. **Make the KB contain real content.** Choose one:
   - **(Preferred) Point the crawler at HTML episode pages.** Seed `https://podcast.stormacq.net/awsfr/episodes/` pages, or set `crawlDepth` above 1 on an HTML index page. Then run a sync:
     ```bash
     aws bedrock-agent start-ingestion-job --knowledge-base-id TUB8ZRYWI3 --data-source-id 1ZXOJWGBAP --region eu-west-1
     aws bedrock-agent get-ingestion-job --knowledge-base-id TUB8ZRYWI3 --data-source-id 1ZXOJWGBAP --ingestion-job-id <id> --region eu-west-1 --query ingestionJob.statistics
     ```
     Expect `numberOfNewDocumentsIndexed` greater than 0. Edit the seed URL in the console (Data source, Edit), because the connector parameters are an opaque JSON string.
   - **Use S3 documents.** Copy episode markdown, or `awsfr/text/*-transcribe.json`, into a bucket in 401955065246 and use an S3 data source. If the bucket stays in 226945380156, it needs a bucket policy allowing the KB service role. The existing policy there only has the CloudFront statement. Prefer a same-account copy to avoid cross-account policy and KMS work.
2. **Retest.** Check that the KB returns passages:
   ```bash
   aws bedrock-agent-runtime retrieve --knowledge-base-id TUB8ZRYWI3 --retrieval-query text="podcast episodes" --region eu-west-1
   ```
   Then re-run the console "Test context" chat. If "Access denied." persists once the KB has content, re-check CloudTrail and open an AWS Support case. The service-side check does not surface in CloudTrail.
3. **Optional.** Map the custom `Podcast` ontology (`ont-facc7a3d32864a92a0ece99e882c74a3`) to the connection in the context instead of `enterprise`. Do this in the console, because I did not find a CLI command to update the mapping.

## Uncertain

- The exact cause of the "Access denied." on the context-ARN source is unproven. No log names a denied action or principal. The hypothesis is an empty or never-ingested context.
- I could not call `AgenticRetrieveStream` from the CLI. `aws context help` crashes with "list index out of range" in CLI 2.44.8, and I found no runtime command.
- The "skipped" reason for the feed document is inferred, not logged.
