# CDK pipeline stack for the AWS French podcast.
#
# Uses the local CDK CLI binary on purpose: `npx cdk` runs this package's own
# bin/cdk.js (package.json "bin" entry) instead of the CDK CLI.
# Docker must be running (the analytics Lambda is bundled in a container).

CDK      = ./node_modules/.bin/cdk
AWS_OPTS = --profile podcast --region eu-central-1
LAMBDA   = podcast-analytics-processor
ANALYTICS_JSON = s3://podcast-stormacq-net/awsfr/site/data/analytics.json

.DEFAULT_GOAL := help

help: ## List available targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  make %-16s %s\n", $$1, $$2}'

install: ## Install npm dependencies
	npm install

login: ## Refresh the AWS SSO session
	aws sso login --profile podcast

docker-check:
	@docker info >/dev/null 2>&1 || { echo "Docker is not running. Start it with: open -a Docker"; exit 1; }

synth: docker-check ## Synthesize the CloudFormation template
	$(CDK) synth $(AWS_OPTS)

diff: docker-check ## Show what a deploy would change
	$(CDK) diff $(AWS_OPTS)

deploy: docker-check ## Deploy the stack (no approval prompt)
	$(CDK) deploy --all --require-approval never $(AWS_OPTS)

test: ## Run CDK (jest) and analytics Lambda (pytest) tests
	npm test
	cd lambda/analytics && python3 -m pytest -q tests

run-analytics: ## Invoke the analytics Lambda now and show its response
	aws lambda invoke --function-name $(LAMBDA) $(AWS_OPTS) /tmp/analytics-out.json
	@cat /tmp/analytics-out.json; echo

check-analytics: ## Show the last dailyEpisodeDownloads entry of analytics.json
	aws s3 cp $(ANALYTICS_JSON) - $(AWS_OPTS) | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('dailyEpisodeDownloads', ['field missing'])[-1])"

logs: ## Tail the analytics Lambda logs (last 30 min, follow)
	aws logs tail /aws/lambda/$(LAMBDA) --since 30m --follow $(AWS_OPTS)

.PHONY: help install login docker-check synth diff deploy test run-analytics check-analytics logs
