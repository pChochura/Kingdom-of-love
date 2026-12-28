#!/usr/bin/env python3
"""Uploads the App Bundle to a Google Play track. Run it through ../publish_internal.sh."""

import argparse
import json
import os
import re
import sys
from contextlib import contextmanager
from pathlib import Path

from google.auth.exceptions import GoogleAuthError
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
OUTPUTS = APP / "android/app/build/outputs"
SCOPES = ["https://www.googleapis.com/auth/androidpublisher"]
NOTES_MAX = 500


def package_name() -> str:
    gradle = (APP / "android/app/build.gradle").read_text(encoding="utf-8")
    return re.search(r'applicationId\s*=?\s*["\']([^"\']+)', gradle).group(1)


CREDENTIALS = os.environ.get("PLAY_SERVICE_ACCOUNT_KEY") or HERE / "service-account.json"


def connect(credentials):
    """The edits of Google Play: changes are collected in one and take effect together."""
    if not Path(credentials).is_file():
        sys.exit(f"❌ Not found: {credentials}\nSee scripts/play-store/README.md for the service account key.")
    key = service_account.Credentials.from_service_account_file(str(credentials), scopes=SCOPES)
    return build("androidpublisher", "v3", credentials=key, cache_discovery=False).edits()


def explain(error: HttpError) -> str:
    hint = ""
    if "draft app" in str(error):
        hint = "\nThe app was never published. Add --status draft and finish the release in Play Console."
    elif "already been used" in str(error):
        hint = "\nRaise the version in package.json and build again."
    elif error.resp.status in (403, 404):
        hint = "\nIs the app in Play Console, and does the service account have access to it?"
    return f"❌ Google Play said no: {error}{hint}"


@contextmanager
def edit(edits, package: str, commit: bool):
    """Opens an edit. At the end it is published or only checked; a failed or checked one is deleted."""
    target = {"packageName": package, "editId": edits.insert(packageName=package, body={}).execute()["id"]}
    committed = False
    try:
        yield target
        if commit:
            print("⏳ Publishing...")
            edits.commit(**target).execute()
            committed = True
        else:
            print("⏳ Checking, without publishing...")
            edits.validate(**target).execute()
    finally:
        if not committed:
            try:
                edits.delete(**target).execute()
            except (HttpError, OSError):
                pass


def release_notes(args) -> list[dict]:
    if args.notes_file:
        notes = {"en-US": Path(args.notes_file).read_text(encoding="utf-8")}
    elif args.notes:
        notes = {"en-US": args.notes}
    else:
        files = sorted((HERE / "listing").glob("*/release_notes.txt"))
        notes = {file.parent.name: file.read_text(encoding="utf-8") for file in files}
    notes = {language: text.strip() for language, text in notes.items() if text.strip()}
    for language, text in notes.items():
        if len(text) > NOTES_MAX:
            sys.exit(f"❌ The {language} release notes have {len(text)} characters, the limit is {NOTES_MAX}.")
    return [{"language": language, "text": text} for language, text in notes.items()]


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--credentials", default=CREDENTIALS)
    parser.add_argument("--aab", default=OUTPUTS / "bundle/release/app-release.aab")
    parser.add_argument("--track", default="internal", choices=["internal", "alpha", "beta", "production"])
    parser.add_argument("--status", default="completed", choices=["completed", "draft"])
    parser.add_argument("--notes")
    parser.add_argument("--notes-file")
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args()


def upload(edits, target: dict, aab: Path) -> int:
    media = MediaFileUpload(str(aab), mimetype="application/octet-stream", resumable=True, chunksize=2 * 1024 * 1024)
    request, response = edits.bundles().upload(**target, media_body=media), None
    while response is None:
        status, response = request.next_chunk()
        if status:
            print(f"   {int(status.progress() * 100)}%", end="\r", flush=True)
    return response["versionCode"]


def publish(edits, package: str, args, notes: list[dict]) -> int:
    built = OUTPUTS / "bundle/release/app-release.aab"
    with edit(edits, package, commit=not args.dry_run) as target:
        print("⏳ Uploading the App Bundle...")
        version = upload(edits, target, Path(args.aab))
        # Makes crash reports readable. Only fits the bundle that was built here.
        mapping = OUTPUTS / "mapping/release/mapping.txt"
        if Path(args.aab) == built and mapping.is_file():
            media = MediaFileUpload(str(mapping), mimetype="application/octet-stream")
            try:
                edits.deobfuscationfiles().upload(**target, apkVersionCode=version, deobfuscationFileType="proguard", media_body=media).execute()
            except HttpError as error:
                print(f"   ⚠️  The mapping file was not uploaded: {error}")

        print(f"⏳ Putting version {version} on the {args.track} track...")
        release = {"versionCodes": [str(version)], "status": args.status, "releaseNotes": notes}
        edits.tracks().update(**target, track=args.track, body={"track": args.track, "releases": [release]}).execute()
    return version


def main():
    args = parse_args()
    if not Path(args.aab).is_file():
        sys.exit(f"❌ Not found: {args.aab}\nRun with --build to make it.")
    package, notes = package_name(), release_notes(args)
    version_name = json.loads((APP / "package.json").read_text(encoding="utf-8"))["version"]

    print(f"📦 {package}, package.json says {version_name}")
    print(f"📁 {args.aab} ({Path(args.aab).stat().st_size / 1024 / 1024:.1f} MB)")
    print(f"🎯 {args.track}, {args.status}{', dry run' if args.dry_run else ''}")
    for note in notes:
        print(f"📝 {note['language']}: {note['text'].splitlines()[0][:70]}")

    try:
        version = publish(connect(args.credentials), package, args, notes)
    except HttpError as error:
        sys.exit(explain(error))
    except (GoogleAuthError, ValueError, OSError) as error:
        sys.exit(f"❌ Could not publish: {error}")
    print(f"✓ Version {version} passed the check. Nothing was published." if args.dry_run else f"🎉 Version {version} is on the {args.track} track ({args.status}).")


if __name__ == "__main__":
    main()
