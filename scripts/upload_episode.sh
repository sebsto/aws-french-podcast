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

# check if media file exists 
FILE=$(find "$LOCAL_PODCAST" -maxdepth 2 -name $1.mp3)

if [ -z "$FILE" ];
then
	echo "Media file $1.mp3 does not exist in $LOCAL_PODCAST."
	exit -1
fi

echo Uploading $1.mp3
aws --profile podcast --region eu-central-1 s3 cp $DRYRUN "$FILE" s3://$PODCAST_BUCKET/$MEDIA_PREFIX/$1.mp3 --content-type audio/mpeg

upload_episode_image() {
    local base_name="$1"
    local png_file_name="${base_name}.png"
    local webp_file_name="${base_name}.webp"
    
    if [ -z "$base_name" ]; then
        echo "Error: Episode ID is required"
        return 1
    fi

    # Find PNG file
    PNG_FILE=$(find "$LOCAL_PODCAST" -maxdepth 2 -name "$png_file_name")

    if [ -z "$PNG_FILE" ]; then
        echo "Warning: PNG file $png_file_name does not exist in $LOCAL_PODCAST, skipped."
    else
        echo "Uploading $png_file_name"
        aws --profile podcast --region eu-central-1 s3 cp $DRYRUN "$PNG_FILE" "s3://$PODCAST_BUCKET/$IMG_PREFIX/"
    fi

    # Find WebP file
    WEBP_FILE=$(find "$LOCAL_PODCAST" -maxdepth 2 -name "$webp_file_name")
    if [ -z "$WEBP_FILE" ]; then
        echo "Warning: WebP file $webp_file_name does not exist in $LOCAL_PODCAST, skipped (convert PNG to WebP first)."
    else
        # WebP needs an explicit content-type
        echo "Uploading $webp_file_name"
        aws --profile podcast --region eu-central-1 s3 cp $DRYRUN "$WEBP_FILE" "s3://$PODCAST_BUCKET/$IMG_PREFIX/" --content-type "image/webp"
    fi
    return 0
}

# upload square image
upload_episode_image "$1"

# upload vertical banner
upload_episode_image "$1-bannerv"

# upload horizontal banner
upload_episode_image "$1-bannerh"

