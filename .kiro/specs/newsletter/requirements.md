# Requirements Document

## Introduction

This spec adds a weekly newsletter to the French AWS podcast. The newsletter covers the "what's new on AWS" episodes only. An issue is created for each news episode and never for an episode with guests that talks about a customer use case. Each issue contains the news episode, news links that the Operator curates by hand in the repository, and a short description with a link for each of the three most recent guest episodes. The Operator can also feature special episodes, such as the summer series on the history of Linux, in an issue. The platform runs on AWS serverless services (Lambda, S3, SES, DynamoDB, Bedrock, CloudFront, EventBridge) and is defined entirely in code and API calls.

The podcast restarts in January 2027 under a slightly changed name and identity. The likely new name is "Le Cloud en français", which is not final. The podcast name, the sending domain and every value derived from them are therefore configuration values and are never hardcoded in code, templates or infrastructure definitions.

Targets: 1,000 subscribers within one year, at most one send per week (about 4,300 emails per month), and a total cost under 2 USD per month.

The workflow has two flows that ship separately. The signup flow (Requirements 3 to 9) comes first. The issue generation flow (Requirements 10 to 15) comes second. The dashboard (Requirement 18) comes last, because it depends on sent issues.

### Verified facts that shape these requirements

The following points were checked against current AWS and mailbox-provider documentation. Each one drives at least one requirement.

- SES allows one contact list per AWS account (per Region) and at most 20 topics per list. The list name is therefore generic and the topic carries the podcast name.
- SES adds the managed unsubscribe link and the List-Unsubscribe headers only when an email goes to a single recipient. The SendBulkEmail operation takes up to 50 destinations per call and has no ListManagementOptions parameter. The platform therefore sends one SendEmail request per subscriber.
- In the SES sandbox, an account can send only to verified addresses, at most 200 messages per 24 hours and 1 message per second. The preview email to the Operator works in the sandbox when the Operator address is a verified identity. A real issue needs production access and a daily sending quota of at least the subscriber count.
- Gmail requires SPF or DKIM, TLS, a spam rate below 0.30% and a valid message format from every sender. Gmail adds DMARC, aligned From domain, and one-click unsubscribe for senders above 5,000 messages per day to Gmail accounts. Gmail advises keeping the spam rate below 0.10%. AWS advises SES senders outside the sandbox to assume the bulk sender rules apply to them. This spec applies the full set.
- A CloudFront origin access control (OAC) on a Lambda function URL rejects unsigned POST bodies. A client must send an x-amz-content-sha256 header with the SHA256 of the body, so a plain HTML form cannot post through an OAC-protected behavior.
- Bedrock offers Claude and Amazon Nova models to eu-central-1 callers, in some cases only through an EU cross-Region inference profile. The exact model identifier and its French output quality are not verified yet. See the open questions in the final summary.

### Manual prerequisites

These steps happen outside the code and must be done by the Operator. They are listed as requirements in Requirement 2.

1. Choose the sending domain before anything else. Changing it later damages sender reputation. The Operator proposed the apex stormacq.net and asked for a comparison with podcast.stormacq.net. The comparison is in design.md, which also recommends a value. The Reply-To address is seb@stormacq.net.
2. Publish the DKIM, SPF (custom MAIL FROM) and DMARC records at the DNS host. The DNS host is Cloudflare, outside this AWS account, and it offers an API that accepts an API key. A script can therefore publish the records (Requirement 2).
3. Request SES production access in eu-central-1 and a sending quota that covers one full issue per day.

### Out of scope

- Monetization. The issue template must still allow sponsor slots to be added later (Requirement 17).
- Transcript-based content. Amazon Transcribe is a later option (Requirement 17).
- Web archive of past issues, multiple newsletters, and subscriber segmentation.
- An issue of its own for a guest episode or a special episode. These episodes appear only as highlights inside the issue of a news episode.

## Glossary

- **Newsletter_Platform**: The complete set of functions, tables, buckets, SES resources and pipeline changes described in this spec.
- **Operator**: The person who runs the podcast and curates the links. Today this is Sébastien Stormacq.
- **Subscriber**: A person who submitted the Signup_Form and completed double opt-in.
- **Newsletter_Config**: The single set of configuration values: podcast name, sending domain, From address, reply-to address, Operator address, site base URL, API base path, Contact_List name, topic name, Bedrock model identifier, Signed_Link lifetimes and the Pending_Store TTL.
- **Signup_Form**: The HTML form in the Toucan templates that collects an email address.
- **Subscribe_Function**: The Lambda function that handles Signup_Form submissions.
- **Confirm_Function**: The Lambda function that handles confirmation links.
- **PrepareIssue_Function**: The Lambda function that the Pipeline invokes to build an Issue_Draft.
- **SendIssue_Function**: The Lambda function that handles approval and sends the issue.
- **Feedback_Function**: The Lambda function that records SES bounce and complaint events.
- **Pipeline**: The existing CodePipeline V2 pipeline in QUEUED mode with stages Source, Build, Deploy and Invalidate.
- **Build_Spec**: The buildspec.yaml file at the repository root, used by the Build stage.
- **Newsletter_Stage**: The new last Pipeline stage, after Invalidate, that invokes the PrepareIssue_Function with a LambdaInvokeAction.
- **Stats_Function**: The Lambda function that builds the Stats_Data once per day.
- **Stats_Data**: The JSON file with aggregate newsletter statistics, published on the podcast site.
- **Stats_Page**: The Toucan page that charts the Stats_Data.
- **Failure_Topic**: The existing SNS topic aws-french-podcast-build-failures.
- **Website_Bucket**: The existing S3 bucket podcast-stormacq-net.
- **Input_Prefix**: The S3 prefix newsletter-state/input/ in the Website_Bucket.
- **Issue_State**: The S3 object newsletter-state/last-issue.json that records the last issue sent.
- **Draft_State**: The S3 objects under newsletter-state/drafts/ that record Issue_Drafts and their status.
- **Episode_File**: The index.md file of an episode under toucan/contents/episodes/.
- **Episode_Kind**: The classification of an episode as news, guest or special. It comes from the optional kind front matter field of the Episode_File. WHERE the field is absent, an episode with a non-empty guests list is a guest episode and an episode with an empty guests list is a news episode.
- **News_Episode**: An episode whose Episode_Kind is news. Each News_Episode produces one issue.
- **Guest_Episode**: An episode whose Episode_Kind is guest.
- **Special_Episode**: An episode whose Episode_Kind is special, such as an out-of-series bonus or a summer series episode.
- **Links_File**: A repository file newsletter/links/{episode}.yml, named after a News_Episode, that holds the Curated_Links for one issue and an optional list of featured Special_Episode numbers.
- **Curated_Link**: One entry of a Links_File with a url, a title and a one-line comment.
- **Featured_Special**: A Special_Episode whose number appears in the featured list of a Links_File.
- **Highlight**: A short description with a link to one Guest_Episode or Featured_Special inside an issue.
- **Issue_Draft**: The generated subject, French introduction, link summaries, Highlight descriptions, HTML body and plain text body for one News_Episode.
- **Preview_Email**: The email sent to the Operator that shows the Issue_Draft and carries the approve Signed_Link.
- **Signed_Link**: A URL that carries a payload, an expiry time and an HMAC signature.
- **Signing_Key**: The secret used to compute and verify Signed_Link signatures, stored in an SSM SecureString parameter.
- **Contact_List**: The single SES v2 contact list of the AWS account.
- **Topic**: The SES topic in the Contact_List that represents this newsletter.
- **Pending_Store**: The DynamoDB table that holds unconfirmed signups with a TTL attribute.
- **Configuration_Set**: The SES configuration set that publishes send events.
- **Api_Path**: The URL path prefix /awsfr/api/ on the podcast site domain that serves the signup, confirmation and approval endpoints.
- **Distribution**: The existing CloudFront distribution for the podcast site.

## Requirements

### Requirement 1: Configuration without hardcoded identity

**User Story:** As the Operator, I want the podcast name and the sending domain to be configuration values, so that the January 2027 rename does not require code changes.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL read the podcast name, the sending domain, the From address, the Reply-To address, the Operator address, the site base URL, the Contact_List name, the Topic name and the Bedrock model identifier from the Newsletter_Config.
2. THE Newsletter_Platform SHALL keep the Newsletter_Config in one location that the infrastructure code, the Lambda functions and the Toucan templates all read.
3. THE Newsletter_Platform SHALL contain no literal podcast name and no literal sending domain in function code, email templates or infrastructure definitions, outside the Newsletter_Config.
4. WHEN a value in the Newsletter_Config changes, THE Newsletter_Platform SHALL apply the new value to all emails and pages produced after the next deployment, without a code change.
5. THE Newsletter_Platform SHALL use a generic Contact_List name that does not contain the podcast name.

### Requirement 2: Sending identity and authentication prerequisites

**User Story:** As the Operator, I want the sending domain authenticated and the SES account ready, so that mailbox providers accept the issues.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL document the manual prerequisites in this order: choose the sending domain, publish the DKIM, SPF and DMARC DNS records, request SES production access.
2. THE Newsletter_Platform SHALL create the SES domain identity for the sending domain with Easy DKIM enabled and a custom MAIL FROM domain.
3. THE Newsletter_Platform SHALL output the DNS records that the Operator must publish, including the DKIM CNAME records, the MAIL FROM MX and SPF TXT records, and a DMARC TXT record with policy none as the starting value.
4. THE Newsletter_Platform SHALL document a request for SES production access in eu-central-1 that includes a daily sending quota of at least the subscriber target.
5. WHILE the SES account is in the sandbox, THE Newsletter_Platform SHALL deliver the Preview_Email to the Operator address when that address is a verified SES identity.
6. WHILE the SES account is in the sandbox, THE Newsletter_Platform SHALL refuse to start a send to the Contact_List and SHALL report the refusal to the Failure_Topic.
7. THE Newsletter_Platform SHALL enable SES account-level suppression for both bounce and complaint reasons.
8. THE Newsletter_Platform SHALL send all messages over TLS and with RFC 5322 compliant headers.
9. THE Newsletter_Platform SHALL set the Reply-To header of every message to the Reply-To address in the Newsletter_Config, which differs from the From address.
10. THE Newsletter_Platform SHALL provide a script that publishes the DNS records of criterion 3 through the Cloudflare DNS API.
11. THE script of criterion 10 SHALL read the Cloudflare API key from an SSM SecureString parameter on the Operator workstation, and SHALL NOT pass the key to any Lambda function or CDK resource.
12. THE script of criterion 10 SHALL be idempotent, and SHALL create or update only the records for the sending domain and its MAIL FROM subdomain.
13. WHEN the DNS script has run, THE Newsletter_Platform SHALL provide a command that reports the SES DKIM, MAIL FROM and identity verification status.
14. THE Newsletter_Platform SHALL document a DMARC record that sits at the sending domain and does not depend on the DMARC policy of any parent domain.

### Requirement 3: Signup form

**User Story:** As a visitor, I want to enter my email address on the podcast site, so that I can subscribe to the newsletter.

#### Acceptance Criteria

1. THE Signup_Form SHALL be rendered by the Toucan templates on the site pages that the Operator selects.
2. THE Signup_Form SHALL post to the Api_Path on the site domain.
3. THE Signup_Form SHALL display the podcast name from the Newsletter_Config, the sending frequency, a statement that clicks are measured in aggregate, and a link to a privacy notice.
4. THE Signup_Form SHALL include a hidden honeypot field that human visitors do not fill in.
5. WHEN JavaScript is available, THE Signup_Form SHALL submit with fetch and display the result without a page reload.
6. WHERE JavaScript is not available, THE Signup_Form SHALL still submit as a standard form post and receive a server-rendered result page.
7. THE Signup_Form SHALL present all visible text in French.

### Requirement 4: Subscribe and double opt-in request

**User Story:** As a visitor, I want a confirmation email after I sign up, so that nobody can subscribe me without my consent.

#### Acceptance Criteria

1. WHEN the Subscribe_Function receives a Signup_Form submission with a syntactically valid email address, THE Subscribe_Function SHALL store the normalized address in the Pending_Store with an expiry timestamp and a TTL attribute.
2. WHEN the Subscribe_Function stores a pending signup, THE Subscribe_Function SHALL send a confirmation email that contains a Signed_Link to the Confirm_Function.
3. IF the submitted address is syntactically invalid, THEN THE Subscribe_Function SHALL return a validation error and SHALL NOT store the address or send an email.
4. IF the honeypot field is filled, THEN THE Subscribe_Function SHALL return the same success response as a valid submission and SHALL NOT store the address or send an email.
5. WHEN the submitted address is already a confirmed Subscriber, THE Subscribe_Function SHALL return the same response as for a new address and SHALL NOT send a confirmation email.
6. THE Subscribe_Function SHALL return an identical response for new, pending and already confirmed addresses, so that a visitor cannot learn whether an address is subscribed.
7. WHEN a pending signup already exists for the address, THE Subscribe_Function SHALL send at most one confirmation email per address per hour.
8. IF the number of confirmation emails sent in one hour exceeds a configured global cap, THEN THE Subscribe_Function SHALL stop sending confirmation emails until the cap window resets and SHALL publish a notification to the Failure_Topic once per window.
9. THE Subscribe_Function SHALL send the confirmation email through the Configuration_Set, from the From address in the Newsletter_Config.
10. THE Subscribe_Function SHALL write the pending expiry using the Pending_Store TTL value from the Newsletter_Config.

### Requirement 5: Confirmation

**User Story:** As a visitor, I want to confirm my address with one click, so that I start receiving the newsletter.

#### Acceptance Criteria

1. WHEN the Confirm_Function receives a GET request with a valid, unexpired Signed_Link, THE Confirm_Function SHALL return a page that shows the address and a confirm button, and SHALL NOT change any state.
2. WHEN the Confirm_Function receives a POST request with a valid, unexpired Signed_Link and a pending signup exists for the address, THE Confirm_Function SHALL add the address to the Topic with status OPT_IN and SHALL delete the pending record.
3. IF the Signed_Link signature is invalid, THEN THE Confirm_Function SHALL return an error page and SHALL NOT change any state.
4. IF the Signed_Link or the pending record has expired, THEN THE Confirm_Function SHALL return an expiry page that links back to the Signup_Form, even when DynamoDB has not yet removed the expired record.
5. WHEN the address is already an OPT_IN contact in the Topic, THE Confirm_Function SHALL return the success page and SHALL NOT create a duplicate contact.
6. WHEN the Confirm_Function adds a Subscriber, THE Confirm_Function SHALL send a welcome email through the Configuration_Set that states the sending frequency and links to the unsubscribe page.
7. IF the address previously unsubscribed from the Topic, THEN THE Confirm_Function SHALL set the status to OPT_IN only after a new valid confirmation.

### Requirement 6: Signed link integrity

**User Story:** As the Operator, I want signed links to be tamper-proof and short-lived, so that nobody can confirm addresses or approve issues without authority.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL compute every Signed_Link signature as an HMAC over the purpose, the payload and the expiry time, using the Signing_Key.
2. THE Newsletter_Platform SHALL store the Signing_Key in an SSM SecureString parameter and SHALL read it at runtime, not at deploy time.
3. THE Newsletter_Platform SHALL compare signatures in constant time.
4. THE Newsletter_Platform SHALL reject a Signed_Link whose purpose differs from the endpoint that receives it.
5. THE Newsletter_Platform SHALL give confirmation links the lifetime of the Pending_Store TTL and approve links a lifetime set in the Newsletter_Config.
6. THE Newsletter_Platform SHALL NOT write the Signing_Key, full Signed_Links or full email addresses to logs.
7. WHEN the Operator rotates the Signing_Key, THE Newsletter_Platform SHALL treat Signed_Links signed with the previous key as invalid.

### Requirement 7: API exposure on the site domain

**User Story:** As a visitor, I want the signup to work from the podcast site without cross-origin errors, so that the form behaves like part of the site.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL expose the Subscribe_Function, the Confirm_Function and the SendIssue_Function approval endpoint through a Distribution behavior for the Api_Path.
2. THE Distribution behavior for the Api_Path SHALL allow GET, HEAD and POST, SHALL disable caching, and SHALL forward the query string and the Content-Type header to the origin.
3. THE Distribution SHALL exclude the Api_Path from the existing URL rewrite function.
4. THE Newsletter_Platform SHALL invoke the Lambda functions through function URLs that use authentication type NONE, because a plain HTML form cannot supply the payload hash that an OAC-protected function URL requires.
5. THE Newsletter_Platform SHALL set a reserved concurrency limit on each public function.
6. THE Newsletter_Platform SHALL return security headers on every page it serves: Content-Security-Policy, X-Content-Type-Options, Referrer-Policy and Cache-Control no-store.
7. WHEN a request to a public function lacks the Content-Type or the fields that the endpoint requires, THE Newsletter_Platform SHALL return a 400 response and SHALL NOT write any data.

### Requirement 8: Unsubscribe

**User Story:** As a Subscriber, I want to leave in one click, so that I never have to report the newsletter as spam.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL send every issue with the Contact_List name and the Topic name in the SES ListManagementOptions.
2. THE Newsletter_Platform SHALL include the SES unsubscribe placeholder in both the HTML body and the plain text body of every issue and every welcome email.
3. THE Newsletter_Platform SHALL send every issue with List-Unsubscribe and List-Unsubscribe-Post (one-click) headers, using the SES subscription management feature.
4. WHEN a Subscriber unsubscribes through the SES page or the one-click header, THE Newsletter_Platform SHALL rely on SES to set the contact status to OPT_OUT for the Topic.
5. WHILE a contact has status OPT_OUT for the Topic, THE Newsletter_Platform SHALL NOT send an issue to that contact.
6. THE Newsletter_Platform SHALL verify in a deployed test that a sent message contains both unsubscribe headers in the required order.

### Requirement 9: Bounces and complaints

**User Story:** As the Operator, I want to know about bounces and complaints, so that I protect the sender reputation.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL attach the Configuration_Set to every message it sends.
2. THE Configuration_Set SHALL publish bounce, complaint and reject events to an SNS topic, in addition to the events of Requirement 18.
3. WHEN the Feedback_Function receives a bounce or complaint event, THE Feedback_Function SHALL record the event type, the event time and a hash of the address, without storing the message body.
4. WHEN the Feedback_Function receives a complaint event, THE Feedback_Function SHALL publish a notification to the Failure_Topic.
5. WHEN the Feedback_Function receives a permanent bounce event, THE Feedback_Function SHALL remove the address from the Topic.
6. THE Newsletter_Platform SHALL create a CloudWatch alarm on the SES complaint rate at 0.10% and a CloudWatch alarm on the SES bounce rate at 5%, both with the Failure_Topic as the alarm action.
7. THE Newsletter_Platform SHALL rely on SES account-level suppression to block repeat sends to bounced and complained addresses.

### Requirement 10: Episode selection, curated links and build input

**User Story:** As the Operator, I want the newsletter to cover news episodes only, with the curated links versioned in the repository, so that guest episodes never trigger an issue.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL read curated links from one file per issue at newsletter/links/{episode}.yml, where {episode} is the number of a News_Episode.
2. THE Newsletter_Platform SHALL accept a Links_File only when every Curated_Link has an https url, a non-empty title and a non-empty comment of at most 200 characters.
3. THE Newsletter_Platform SHALL accept in a Links_File an optional list of Special_Episode numbers to feature, and SHALL reject a list that names an episode that is not a Special_Episode.
4. THE Newsletter_Platform SHALL read the Episode_Kind from the optional kind field of the Episode_File, and SHALL add the kind property as optional to toucan/types/podcast.yaml.
5. WHEN the Build stage runs the post_build phase, THE Build_Spec SHALL copy to the Input_Prefix the Episode_File of the newest published News_Episode, the Episode_Files of the three newest published Guest_Episodes, and the Episode_Files of the Featured_Specials.
6. WHEN the Build stage runs the post_build phase and a Links_File exists for the newest published News_Episode, THE Build_Spec SHALL copy the Links_File to the Input_Prefix.
7. THE Build_Spec SHALL define a published episode as an episode whose publication timestamp is not later than the build time, and SHALL order episodes of the same kind by episode number.
8. WHEN the newest published episode is a Guest_Episode or a Special_Episode, THE Build_Spec SHALL still select the newest published News_Episode for the Input_Prefix, so that a guest episode never creates an issue.
9. THE Newsletter_Platform SHALL grant the Build project write access to the Input_Prefix only.
10. IF the post_build phase cannot copy a required Episode_File, THEN THE Build_Spec SHALL fail the build with a message that names the missing file.
11. THE Newsletter_Platform SHALL document that adding a file under newsletter/ triggers a full site build, because the Build_Spec content-only check accepts only changes under toucan/.

### Requirement 11: Pipeline trigger and idempotence

**User Story:** As the Operator, I want the newsletter step to run safely on every pipeline execution, so that the Wednesday and Friday schedule does not send duplicates.

#### Acceptance Criteria

1. THE Pipeline SHALL include the Newsletter_Stage as the last stage, after the Invalidate stage.
2. WHEN the Newsletter_Stage runs, THE Newsletter_Stage SHALL invoke the PrepareIssue_Function with a LambdaInvokeAction.
3. WHEN the PrepareIssue_Function starts and the number of the newest News_Episode equals the episode number in the Issue_State, THE PrepareIssue_Function SHALL exit without error and without calling Bedrock or SES.
4. WHEN the PrepareIssue_Function starts and a Draft_State record already exists for the newest News_Episode, THE PrepareIssue_Function SHALL exit without error and without calling Bedrock or SES.
5. IF no Links_File exists for the newest News_Episode, THEN THE PrepareIssue_Function SHALL exit without error, SHALL NOT prepare a draft, and SHALL publish one notification to the Failure_Topic for that episode.
6. THE Newsletter_Platform SHALL NOT use a CodePipeline manual approval action.
7. IF the PrepareIssue_Function fails, THEN THE Newsletter_Stage SHALL report the failure to CodePipeline so that the existing pipeline failure rule notifies the Failure_Topic.
8. THE PrepareIssue_Function SHALL report a success result to CodePipeline in all cases where it exits without error.
9. WHERE the Operator needs to regenerate a draft, THE Newsletter_Platform SHALL provide a documented command that deletes the Draft_State record for one episode.

### Requirement 12: Issue generation with Bedrock

**User Story:** As the Operator, I want a French introduction and short link summaries drafted automatically, so that each issue takes minutes to review.

#### Acceptance Criteria

1. WHEN the PrepareIssue_Function prepares a draft, THE PrepareIssue_Function SHALL call Bedrock with the model identifier from the Newsletter_Config.
2. THE PrepareIssue_Function SHALL supply to Bedrock only the News_Episode title and description, for each Curated_Link its title, url and comment, and for each Highlight the episode title and description.
3. THE PrepareIssue_Function SHALL instruct Bedrock to write in French, to produce a subject line, an introduction of at most 120 words, a summary of at most 40 words per Curated_Link and a description of at most 30 words per Highlight, and to add no fact that is absent from the supplied fields.
4. THE PrepareIssue_Function SHALL request the Bedrock output as structured JSON and SHALL validate the JSON against the expected fields before use.
5. IF the Bedrock output is invalid or exceeds a length limit, THEN THE PrepareIssue_Function SHALL retry once and, after a second failure, SHALL fail the invocation without sending any email.
6. THE PrepareIssue_Function SHALL render the HTML body and the plain text body from templates, and SHALL escape every value from the Links_File, the Episode_File and Bedrock before insertion.
7. THE PrepareIssue_Function SHALL include in every rendered issue the News_Episode link and title, the Curated_Links with their summaries, a Highlight section with the three newest Guest_Episodes and the Featured_Specials, the podcast name from the Newsletter_Config and the SES unsubscribe placeholder.
8. IF fewer than three published Guest_Episodes exist, THEN THE PrepareIssue_Function SHALL render the Highlights that exist and SHALL NOT fail.
9. THE PrepareIssue_Function SHALL store the Issue_Draft and a Draft_State record in the Website_Bucket under a prefix that no CloudFront behavior serves.
10. THE PrepareIssue_Function SHALL record the Bedrock model identifier and token counts in the Draft_State record.
11. THE Newsletter_Platform SHALL grant the PrepareIssue_Function permission to invoke only the configured Bedrock model or inference profile.

### Requirement 13: Preview and approval

**User Story:** As the Operator, I want to review each issue and approve it with one signed link, so that nothing is sent without my decision.

#### Acceptance Criteria

1. WHEN the PrepareIssue_Function has stored an Issue_Draft, THE PrepareIssue_Function SHALL send the Preview_Email to the Operator address through the Configuration_Set.
2. THE Preview_Email SHALL contain the rendered issue, the recipient count of the Topic, and a Signed_Link that points to the SendIssue_Function approval endpoint.
3. THE Preview_Email SHALL state the News_Episode number and the expiry time of the approve link.
4. WHEN the SendIssue_Function receives a GET request with a valid approve Signed_Link, THE SendIssue_Function SHALL return a page that shows the episode, the recipient count and an approve button, and SHALL NOT start a send.
5. WHEN the SendIssue_Function receives a POST request with a valid, unexpired approve Signed_Link, THE SendIssue_Function SHALL start the send and SHALL respond within 10 seconds.
6. IF the approve Signed_Link is invalid or expired, THEN THE SendIssue_Function SHALL return an error page and SHALL NOT start a send.
7. IF the episode of the approve Signed_Link already appears in the Issue_State, THEN THE SendIssue_Function SHALL return a page that states the issue was already sent and SHALL NOT start a send.
8. IF two approval requests for the same episode arrive concurrently, THEN THE SendIssue_Function SHALL start exactly one send, using a conditional write on the Draft_State record.

### Requirement 14: Sending

**User Story:** As the Operator, I want the approved issue sent to every Subscriber exactly once, so that nobody gets duplicates and every email carries an unsubscribe link.

#### Acceptance Criteria

1. WHEN a send starts, THE SendIssue_Function SHALL read all contacts with status OPT_IN for the Topic from the Contact_List, following pagination until no page remains.
2. THE SendIssue_Function SHALL send one SES SendEmail request per contact, using the Issue_Draft content, ListManagementOptions and the Configuration_Set.
3. THE SendIssue_Function SHALL limit its request rate to the SES sending rate of the account.
4. THE SendIssue_Function SHALL record each successfully accepted recipient for the episode, so that a retry or a timeout restart skips recipients that already received the issue.
5. IF an SES call fails with a throttling error, THEN THE SendIssue_Function SHALL retry that recipient with exponential backoff.
6. IF an SES call fails for a recipient with a non-retryable error, THEN THE SendIssue_Function SHALL record the failure, continue with the next recipient, and include the failure count in the completion report.
7. WHEN every recipient has been processed, THE SendIssue_Function SHALL update the Issue_State with the episode number, the send time and the recipient and failure counts.
8. WHEN the send completes, THE SendIssue_Function SHALL email a completion report to the Operator address.
9. IF the remaining execution time of the SendIssue_Function is below a safety margin, THEN THE SendIssue_Function SHALL start a continuation invocation that resumes from the recorded progress.
10. THE SendIssue_Function SHALL send no more than one issue per calendar week, and IF an approval would start a second send in the same ISO week, THEN THE SendIssue_Function SHALL refuse it and report the refusal to the Operator.

### Requirement 15: Monitoring and failure alerts

**User Story:** As the Operator, I want failures reported to the channel I already use, so that I do not need a new dashboard.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL publish every unhandled function failure to the Failure_Topic.
2. THE Newsletter_Platform SHALL create a CloudWatch error alarm for each Lambda function, with the Failure_Topic as the alarm action, following the pattern of the existing analytics Lambda alarm.
3. THE Newsletter_Platform SHALL set a log retention of one month on every function log group.
4. THE Newsletter_Platform SHALL write structured log lines that carry the episode number and a request identifier, and no full email addresses.
5. WHEN the PrepareIssue_Function skips a run because the episode is already processed, THE PrepareIssue_Function SHALL write one log line that states the reason.

### Requirement 16: Subscriber portability

**User Story:** As the Operator, I want to export subscribers and keep the sender configuration simple, so that I can move to a managed platform such as Buttondown later.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL provide a documented command that exports all contacts of the Contact_List to a CSV file with the columns email, topic status, unsubscribe-all flag and last updated time.
2. THE Newsletter_Platform SHALL include unsubscribed contacts in the export, with their status.
3. THE Newsletter_Platform SHALL keep the sender configuration limited to the Newsletter_Config, the SES identity and the email templates, so that a replacement platform needs no other input.
4. THE Newsletter_Platform SHALL keep rendered issues in the Website_Bucket as HTML and plain text files that a replacement platform can reuse.

### Requirement 17: Extensibility

**User Story:** As the Operator, I want the design to leave room for sponsors and transcripts, so that later features do not need a rewrite.

#### Acceptance Criteria

1. THE issue template SHALL define an optional sponsor slot that renders nothing when no sponsor content is supplied.
2. THE PrepareIssue_Function SHALL read the episode content through one input interface, so that a transcript source can be added without changing the rendering and sending logic.
3. THE Newsletter_Platform SHALL document Amazon Transcribe as a later option for transcript input, and SHALL NOT build or deploy it in this spec.

### Requirement 18: Newsletter dashboard

**User Story:** As the Operator, I want a statistics page like the podcast statistics page, so that I can see delivery, engagement and growth of the newsletter.

#### Acceptance Criteria

1. THE Configuration_Set SHALL publish send, delivery, bounce, complaint, open and click events to an SNS topic that the Feedback_Function consumes.
2. THE Newsletter_Platform SHALL enable click tracking on every issue, and SHALL rewrite tracked links so that they use HTTPS.
3. WHEN the Feedback_Function receives a click event, THE Feedback_Function SHALL increment the aggregate counters for the issue, the link url, the country and the region.
4. WHEN the Feedback_Function resolves the country and region of a click, THE Feedback_Function SHALL use the GeoLite2 database that the analytics Lambda already uses, and SHALL discard the IP address immediately after the lookup.
5. THE Newsletter_Platform SHALL NOT store an IP address, a raw click event or a raw open event in any table, file or log line.
6. THE Newsletter_Platform SHALL store engagement data only as aggregate counters per issue, per link, per country and per region, plus a count of distinct clicking recipients per issue computed without storing addresses.
7. WHERE the click user agent matches the configured list of known link scanners, THE Feedback_Function SHALL exclude the click from the counters and SHALL count the excluded clicks separately.
8. THE Stats_Function SHALL run once per day, after the existing analytics Lambda, and SHALL write the Stats_Data to the data directory of the site in the Website_Bucket, next to analytics.json.
9. THE Stats_Data SHALL contain, for each of the last 12 issues and for all issues together: recipients, delivered messages, bounce rate, complaint rate, unique click rate, total clicks and an estimated open rate.
10. THE Stats_Data SHALL contain the ranked list of most clicked links, per issue and for the last 12 issues together.
11. THE Stats_Data SHALL contain click counts by country and by region.
12. IF a country or region cell holds fewer than 5 clicks, THEN THE Stats_Function SHALL merge that cell into an Other group in the Stats_Data.
13. THE Stats_Function SHALL record a daily snapshot of the OPT_IN Subscriber count, the new confirmations, the unsubscribes and the signup-to-confirmation conversion rate.
14. THE Stats_Data SHALL contain the weekly and monthly net growth rate of the Subscriber count, computed from the daily snapshots.
15. THE Stats_Data SHALL contain no email address, no IP address and no per-recipient record.
16. THE Stats_Page SHALL be a Toucan page that follows the structure of the existing statistics page, loads the Stats_Data by relative URL, and renders the charts with the library that the existing statistics page uses.
17. WHEN the Stats_Page loads on localhost, THE Stats_Page SHALL fetch the Stats_Data from the production site, as the existing statistics page does.
18. THE Stats_Page SHALL label the open rate as an estimate that includes automated opens from mail privacy features.
19. WHERE the Operator disables engagement tracking in the Newsletter_Config, THE Newsletter_Platform SHALL send messages with open and click tracking turned off, and THE Stats_Page SHALL show only delivery, bounce, complaint and growth figures.
20. THE Newsletter_Platform SHALL document the legal basis for the transient processing of IP addresses, and the privacy notice linked from the Signup_Form SHALL state that clicks are measured in aggregate.
21. IF the Stats_Function fails, THEN THE Stats_Function SHALL publish a notification to the Failure_Topic.

### Requirement 19: Cost, deployment and code organization

**User Story:** As the Operator, I want the newsletter to stay cheap and to deploy with the existing infrastructure code, so that it adds no new operational burden.

#### Acceptance Criteria

1. THE Newsletter_Platform SHALL cost less than 2 USD per month at 1,000 Subscribers and 4,300 emails per month, excluding domain registration.
2. THE Newsletter_Platform SHALL NOT use resources with a fixed monthly charge, including Secrets Manager secrets, dedicated SES IP addresses, NAT gateways, VPC interface endpoints and AWS WAF web ACLs.
3. THE Newsletter_Platform SHALL use DynamoDB on-demand capacity for the Pending_Store.
4. THE Newsletter_Platform SHALL place the Lambda function code in lambda/newsletter/ next to lambda/analytics/ in the pipeline project, with the same bundling approach as the analytics Lambda.
5. THE Newsletter_Platform SHALL define all of its AWS resources, including the SES identity, the Contact_List, the Topic, the Configuration_Set, the tables, the functions, the alarms and the Distribution behavior, in the CDK app, with no resource created by hand except the DNS records and the SES production access request.
6. THE Newsletter_Platform SHALL set a retain removal policy on the Pending_Store, the SES identity and the Contact_List.
7. THE Newsletter_Platform SHALL read any secret from an SSM SecureString parameter at runtime.
8. THE Newsletter_Platform SHALL grant each function only the IAM permissions that its own operations need.
9. WHEN the signup flow is deployed without the issue generation flow, THE Newsletter_Platform SHALL operate correctly, with no dependency on the PrepareIssue_Function, the SendIssue_Function or the Newsletter_Stage.
10. THE Newsletter_Platform SHALL include unit tests for every function and a documented end-to-end test that signs up an address, confirms it and receives one issue in the SES sandbox.
