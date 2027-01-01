#!/usr/bin/env python3
"""Sends the texts and pictures in listing/ to Google Play. Only checks them unless --commit is given."""

import argparse
import sys

from google.auth.exceptions import GoogleAuthError
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

from publish_to_play_store import CREDENTIALS, HERE, connect, edit, explain, package_name

DEFAULT_LANGUAGE = "en-US"
TEXTS = {"title": ("title", 30), "short": ("shortDescription", 80), "full": ("fullDescription", 4000)}
PICTURES = {"icon": "icon.png", "featureGraphic": "featureGraphic.png", "phoneScreenshots": "phoneScreenshots/*.jpg"}


def read(folder) -> tuple[dict, dict]:
    texts, pictures = {}, {}
    for name, (field, limit) in TEXTS.items():
        text = (folder / f"{name}.txt").read_text(encoding="utf-8").strip()
        if not 0 < len(text) <= limit:
            sys.exit(f"❌ {folder.name}/{name}.txt has {len(text)} characters, the limit is {limit}.")
        texts[field] = text
    for kind, pattern in PICTURES.items():
        pictures[kind] = sorted(folder.glob(pattern))
        if not pictures[kind]:
            sys.exit(f"❌ {folder.name} has no {pattern}.")
    video = folder / "video.txt"  # an update without it would take the video away
    if video.is_file():
        texts["video"] = video.read_text(encoding="utf-8").strip()
    return texts, pictures


def push(edits, args, listing: dict):
    with edit(edits, package_name(), commit=args.commit) as target:
        details = {"defaultLanguage": DEFAULT_LANGUAGE}
        if args.contact_email:
            details["contactEmail"] = args.contact_email
        if args.contact_website:
            details["contactWebsite"] = args.contact_website
        edits.details().patch(**target, body=details).execute()
        for language, (texts, pictures) in listing.items():
            print(f"⏳ {language}: {texts['title']}")
            edits.listings().update(**target, language=language, body={"language": language, **texts}).execute()
            if args.skip_images:
                continue
            for kind, files in pictures.items():
                place = {**target, "language": language, "imageType": kind}
                edits.images().deleteall(**place).execute()
                for file in files:
                    media = MediaFileUpload(str(file), mimetype="image/png" if file.suffix == ".png" else "image/jpeg")
                    edits.images().upload(**place, media_body=media).execute()
                print(f"   {kind}: {len(files)}")


def main():
    parser = argparse.ArgumentParser(prog="publish_listing.sh", description=__doc__)
    parser.add_argument("-c", "--credentials", default=CREDENTIALS, help="service account JSON key")
    parser.add_argument("--commit", action="store_true", help="publish the listing, not only check it")
    parser.add_argument("--skip-images", action="store_true", help="send only the texts")
    parser.add_argument("--contact-email", help="shown publicly in the store")
    parser.add_argument("--contact-website")
    args = parser.parse_args()
    listing = {folder.name: read(folder) for folder in sorted((HERE / "listing").iterdir()) if folder.is_dir()}
    try:
        push(connect(args.credentials), args, listing)
    except HttpError as error:
        sys.exit(explain(error))
    except (GoogleAuthError, ValueError, OSError) as error:
        sys.exit(f"❌ Could not send the listing: {error}")
    print("🎉 The listing is on Google Play." if args.commit else "✓ The listing passed the check. Nothing was changed.")


if __name__ == "__main__":
    main()
