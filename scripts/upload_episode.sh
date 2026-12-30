#!/bin/sh 
set -e
# set -x

# Usage : upload_episode.sh <episode_id> [--dryrun]
# Uploads {N}.mp3 and the images ({N}, {N}-bannerv, {N}-bannerh in PNG + WebP)
# from /Users/sst/kDrive/work/podcast/ (episode files are in a subfolder such as "384" or "380 - ete 2026 - 6")
# to s3://podcast-stormacq-net/awsfr/{media,img}/ with the AWS profile "podcast" (account 226945380156).
# If credentials expired : aws sso login --profile podcast

# check episode id is provided
if [ -z "$1" ];
then
	echo "Usage : upload_episode.sh <episode_id> [--dryrun]"
	exit -1
fi

PODCAST_BUCKET=podcast-stormacq-net
MEDIA_PREFIX=awsfr/media
IMG_PREFIX=awsfr/img

LOCAL_PODCAST=~/kDrive/work/podcast
DRYRUN=""
if [ "$2" = "--dryrun" ];
then
    DRYRUN="--dryrun"
fi

# check dependency on jq
which jq > /dev/null
if [ $? != 0 ];
then
    echo 'jq must be installed to run this script.'
		exit -1
fi

# check dependency on aws cli
which aws > /dev/null
if [ $? != 0 ];
then
    echo 'aws CLI must be installed to run this script.'
    exit -1
fi

# Check that ALL files exist before uploading anything
# (mp3 + PNG and WebP for the square image, the vertical banner and the horizontal banner)
MISSING=""
FILE=$(find "$LOCAL_PODCAST" -maxdepth 2 -name "$1.mp3" | head -n 1)
[ -z "$FILE" ] && MISSING="$MISSING $1.mp3"
for name in "$1" "$1-bannerv" "$1-bannerh"
do
    for ext in png webp
    do
        found=$(find "$LOCAL_PODCAST" -maxdepth 2 -name "$name.$ext" | head -n 1)
        [ -z "$found" ] && MISSING="$MISSING $name.$ext"
    done
done
if [ -n "$MISSING" ];
then
    echo "Error: missing file(s) in $LOCAL_PODCAST:$MISSING"
    echo "Nothing was uploaded. Create the missing file(s) (convert PNG to WebP if needed) and run again."
    exit 1
fi

echo Uploading $1.mp3
aws --profile podcast --region eu-central-1 s3 cp $DRYRUN "$FILE" s3://$PODCAST_BUCKET/$MEDIA_PREFIX/$1.mp3 --content-type audio/mpeg

upload_episode_image() {
    local base_name="$1"
    local PNG_FILE=$(find "$LOCAL_PODCAST" -maxdepth 2 -name "${base_name}.png" | head -n 1)
    local WEBP_FILE=$(find "$LOCAL_PODCAST" -maxdepth 2 -name "${base_name}.webp" | head -n 1)
    echo "Uploading ${base_name}.png"
    aws --profile podcast --region eu-central-1 s3 cp $DRYRUN "$PNG_FILE" "s3://$PODCAST_BUCKET/$IMG_PREFIX/"
    # WebP needs an explicit content-type
    echo "Uploading ${base_name}.webp"
    aws --profile podcast --region eu-central-1 s3 cp $DRYRUN "$WEBP_FILE" "s3://$PODCAST_BUCKET/$IMG_PREFIX/" --content-type "image/webp"
}

upload_episode_image "$1"
upload_episode_image "$1-bannerv"
upload_episode_image "$1-bannerh"
