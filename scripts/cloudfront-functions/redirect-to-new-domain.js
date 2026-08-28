// CloudFront Function: redirect-to-new-domain
//
// =============================================================================
// WHAT THIS IS
// =============================================================================
//
// Deployed on the OLD AWS account:      533267385481
// Associated with distribution:         francais.podcast.go-aws.com
// Distribution ID:                      E1ISBCP7FGZK4S
// Associated on:                        DefaultCacheBehavior, event type "viewer-request"
// AWS CLI profile used when created:    podcast-old (SSO/isengardcli — see README or
//                                        .kiro/steering/aws-cli-usage.md for how this
//                                        profile is configured)
// Region for CloudFront Functions:      us-east-1 (CloudFront is always managed from
//                                        us-east-1 regardless of where the distribution
//                                        actually serves traffic)
//
// Purpose: 301-redirect all traffic from the old domain to the new
// podcast.stormacq.net domain, preserving path structure where possible.
//
// If you ever lose access to the "podcast-old" profile/account, whoever has
// AdministratorAccess (or at least CloudFront read/write) on account
// 533267385481 can follow the steps below using the AWS CLI or the AWS
// Console (CloudFront > Functions).
//
// =============================================================================
// 1. HOW TO FIND THIS FUNCTION / DISTRIBUTION IF THE IDS ABOVE ARE LOST
// =============================================================================
//
// List all CloudFront distributions in the account and find the one with
// alias "francais.podcast.go-aws.com":
//
//   aws cloudfront list-distributions --profile <your-profile> --region us-east-1 \
//     --query 'DistributionList.Items[].{Id:Id,Domain:DomainName,Aliases:Aliases.Items}'
//
// List all CloudFront Functions in the account to find "redirect-to-new-domain":
//
//   aws cloudfront list-functions --profile <your-profile> --region us-east-1
//
// =============================================================================
// 2. HOW TO READ THE CURRENTLY DEPLOYED CODE
// =============================================================================
//
// Get function metadata + ETag (ETag is required for any update/publish call):
//
//   aws cloudfront describe-function --name redirect-to-new-domain \
//     --stage LIVE --profile <your-profile> --region us-east-1
//
// Download the actual JS code that is live right now (useful to confirm what
// is deployed matches this file):
//
//   aws cloudfront get-function --name redirect-to-new-domain \
//     --stage LIVE --profile <your-profile> --region us-east-1 \
//     /tmp/live-redirect-function.js
//
//   cat /tmp/live-redirect-function.js
//
// Check which distribution(s) this function is associated with (look under
// DistributionConfig.DefaultCacheBehavior.FunctionAssociations):
//
//   aws cloudfront get-distribution-config --id E1ISBCP7FGZK4S \
//     --profile <your-profile> --region us-east-1 \
//     --query 'DistributionConfig.DefaultCacheBehavior.FunctionAssociations'
//
// =============================================================================
// 3. HOW TO CHANGE AND REDEPLOY THIS FUNCTION
// =============================================================================
//
// Step 1 — Edit this file (scripts/cloudfront-functions/redirect-to-new-domain.js)
//          with your changes.
//
// Step 2 — Get the current ETag of the LIVE (or DEVELOPMENT) stage — required
//          by CloudFront as an optimistic-lock / if-match token:
//
//   aws cloudfront describe-function --name redirect-to-new-domain \
//     --stage LIVE --profile <your-profile> --region us-east-1 \
//     --query 'ETag' --output text
//
// Step 3 — Push the new code to the DEVELOPMENT stage using the ETag from
//          step 2. This does NOT go live yet:
//
//   aws cloudfront update-function \
//     --name redirect-to-new-domain \
//     --if-match <ETag-from-step-2> \
//     --function-config '{"Comment":"301 redirect francais.podcast.go-aws.com to podcast.stormacq.net","Runtime":"cloudfront-js-1.0"}' \
//     --function-code fileb://scripts/cloudfront-functions/redirect-to-new-domain.js \
//     --profile <your-profile> --region us-east-1
//
//   This returns a NEW ETag (different from step 2) — use it in step 4.
//
// Step 4 — Publish the DEVELOPMENT stage to LIVE using the ETag returned by
//          step 3. This is what actually makes the change effective:
//
//   aws cloudfront publish-function \
//     --name redirect-to-new-domain \
//     --if-match <ETag-from-step-3-response> \
//     --profile <your-profile> --region us-east-1
//
// Note: if the function is already associated with the distribution (which
// it is), you do NOT need to touch the distribution config again — updating
// and publishing the function is enough. Changes propagate within roughly
// 10-30 seconds, no distribution deployment / invalidation required.
//
// =============================================================================
// 4. HOW TO (RE-)CREATE THIS FUNCTION FROM SCRATCH (e.g. disaster recovery)
// =============================================================================
//
// Step 1 — Create the function (starts in DEVELOPMENT stage, UNPUBLISHED):
//
//   aws cloudfront create-function \
//     --name redirect-to-new-domain \
//     --function-config '{"Comment":"301 redirect francais.podcast.go-aws.com to podcast.stormacq.net","Runtime":"cloudfront-js-1.0"}' \
//     --function-code fileb://scripts/cloudfront-functions/redirect-to-new-domain.js \
//     --profile <your-profile> --region us-east-1
//
//   Note the ETag returned.
//
// Step 2 — Publish it to LIVE:
//
//   aws cloudfront publish-function \
//     --name redirect-to-new-domain \
//     --if-match <ETag-from-step-1> \
//     --profile <your-profile> --region us-east-1
//
// Step 3 — Associate it with the distribution's default cache behavior:
//
//   aws cloudfront get-distribution-config --id E1ISBCP7FGZK4S \
//     --profile <your-profile> --region us-east-1 > /tmp/old-dist-config.json
//
//   ETAG=$(jq -r '.ETag' /tmp/old-dist-config.json)
//
//   jq '.DistributionConfig.DefaultCacheBehavior.FunctionAssociations = {
//         "Quantity": 1,
//         "Items": [{
//           "FunctionARN": "arn:aws:cloudfront::533267385481:function/redirect-to-new-domain",
//           "EventType": "viewer-request"
//         }]
//       } | .DistributionConfig' /tmp/old-dist-config.json > /tmp/updated-dist-config.json
//
//   aws cloudfront update-distribution \
//     --id E1ISBCP7FGZK4S \
//     --if-match "$ETAG" \
//     --distribution-config file:///tmp/updated-dist-config.json \
//     --profile <your-profile> --region us-east-1
//
// This last step (new association) DOES require the distribution to
// redeploy, which takes a few minutes (check with
// `aws cloudfront get-distribution --id E1ISBCP7FGZK4S` until Status is
// "Deployed").
//
// =============================================================================
// 5. HOW TO TEST AFTER ANY CHANGE
// =============================================================================
//
// Run the validation script (checks status code AND exact redirect target):
//
//   scripts/cloudfront-functions/validate-redirect.sh
//
// Or manually:
//
//   curl -I https://francais.podcast.go-aws.com/                              # expect 301 -> https://podcast.stormacq.net/awsfr/
//   curl -I https://francais.podcast.go-aws.com/web/episodes/377/index.html    # expect 301 -> https://podcast.stormacq.net/awsfr/episodes/377/index.html
//   curl -I https://francais.podcast.go-aws.com/web/podcasts/feed.xml         # expect 301 -> https://podcast.stormacq.net/awsfr/feed.xml
//   curl -I https://francais.podcast.go-aws.com/web/podcasts/index.html       # expect 301 -> https://podcast.stormacq.net/awsfr/
//   curl -I https://francais.podcast.go-aws.com/media/378.mp3                 # expect 301 -> https://podcast.stormacq.net/awsfr/media/378.mp3
//   curl -I https://francais.podcast.go-aws.com/img/378.png                   # expect 301 -> https://podcast.stormacq.net/awsfr/img/378.png
//
// =============================================================================
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var newHost = "podcast.stormacq.net";
  var newPath;

  // RSS feed: always redirect to the single feed.xml location, regardless of old path
  // (old site served it at /web/podcasts/feed.xml, new site serves it at /awsfr/feed.xml)
  if (uri.endsWith("/feed.xml") || uri === "/feed.xml") {
    newPath = "/awsfr/feed.xml";
  // Old /web/podcasts/index.html was the episode listing — now served at the homepage
  } else if (uri === "/web/podcasts/index.html" || uri === "/web/podcasts/" || uri === "/web/podcasts") {
    newPath = "/awsfr/";
  } else if (uri.startsWith("/web/")) {
    newPath = "/awsfr/" + uri.substring(5);
  } else if (uri.startsWith("/media/")) {
    newPath = "/awsfr" + uri;
  } else if (uri.startsWith("/img/")) {
    newPath = "/awsfr" + uri;
  } else {
    newPath = "/awsfr/";
  }

  return {
    statusCode: 301,
    statusDescription: "Moved Permanently",
    headers: {
      "location": { value: "https://" + newHost + newPath },
      "cache-control": { value: "max-age=86400" }
    }
  };
}
