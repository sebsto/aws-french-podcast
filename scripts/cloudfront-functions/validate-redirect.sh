#!/bin/sh
#
# Validates the redirect-to-new-domain CloudFront Function deployed on the
# old account (francais.podcast.go-aws.com -> podcast.stormacq.net).
#
# See redirect-to-new-domain.js for full context on how this function is
# deployed, read, changed, and re-created.
#
# Usage: scripts/cloudfront-functions/validate-redirect.sh
#
set -e

OLD_DOMAIN="https://francais.podcast.go-aws.com"
NEW_DOMAIN="https://podcast.stormacq.net"

FAIL=0

check() {
    path="$1"
    expected_location="$2"

    actual_status=$(curl -s -o /dev/null -w "%{http_code}" "${OLD_DOMAIN}${path}")
    actual_location=$(curl -sI "${OLD_DOMAIN}${path}" | grep -i "^location:" | sed 's/^[Ll]ocation: *//' | tr -d '\r\n')

    if [ "$actual_status" = "301" ] && [ "$actual_location" = "$expected_location" ]; then
        echo "OK    ${path}"
    else
        echo "FAIL  ${path}"
        echo "      expected: 301 -> ${expected_location}"
        echo "      actual:   ${actual_status} -> ${actual_location}"
        FAIL=1
    fi
}

check "/"                                    "${NEW_DOMAIN}/awsfr/"
check "/web/episodes/377/index.html"         "${NEW_DOMAIN}/awsfr/episodes/377/index.html"
check "/web/podcasts/feed.xml"               "${NEW_DOMAIN}/awsfr/feed.xml"
check "/web/podcasts/index.html"             "${NEW_DOMAIN}/awsfr/"
check "/web/podcasts/"                       "${NEW_DOMAIN}/awsfr/"
check "/web/podcasts"                        "${NEW_DOMAIN}/awsfr/"
check "/media/378.mp3"                       "${NEW_DOMAIN}/awsfr/media/378.mp3"
check "/img/378.png"                         "${NEW_DOMAIN}/awsfr/img/378.png"

if [ "$FAIL" = "1" ]; then
    echo ""
    echo "One or more redirect checks failed."
    exit 1
else
    echo ""
    echo "All redirect checks passed."
fi
