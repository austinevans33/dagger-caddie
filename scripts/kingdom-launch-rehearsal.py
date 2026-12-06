#!/usr/bin/env python3
"""Serve the exact Kingdom #120 public artifact on loopback for private rehearsal."""

import argparse
import functools
import hashlib
import io
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PurePosixPath
import tarfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile

HEAD = "2ae7161e69e2e93799182fe522e83a70c4917d46"
TESTED = "8d3121d1b6d1a6a51ec0d75da34ef05946c87052"
ARCHIVE_SHA256 = "2012901cf18c1e114caeecb78f57fd8b6a0fda37d5870cbf9ddbd21e0878dd86"


def unpack(archive_path, destination):
    with ZipFile(archive_path) as archive:
        pins = {"PROMOTION_PR_HEAD.txt": HEAD, "PROMOTION_TESTED_TREE.txt": TESTED}
        for name, expected in pins.items():
            if archive.read(name) != (expected + "\n").encode():
                raise ValueError(f"Rehearsal artifact has the wrong {name}")
        name = "pages-root-rehearsal.tar.gz"
        if archive.getinfo(name).file_size > 10_000_000:
            raise ValueError("Rehearsal content exceeds the pinned size budget")
        content = archive.read(name)
    if hashlib.sha256(content).hexdigest() != ARCHIVE_SHA256:
        raise ValueError("Rehearsal content differs from qualified artifact 15261732613")
    with tarfile.open(fileobj=io.BytesIO(content), mode="r:gz") as files:
        for member in files:
            path = PurePosixPath(member.name)
            if path.is_absolute() or ".." in path.parts or not (member.isfile() or member.isdir()):
                raise ValueError("Unexpected rehearsal archive member")
            target = destination.joinpath(*path.parts)
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with files.extractfile(member) as source, target.open("xb") as output:
                    while chunk := source.read(65536):
                        output.write(chunk)


class RehearsalHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        # The candidate retains its original production config bytes. Block
        # backend requests at this origin, including OAuth frames and forms.
        self.send_header("Content-Security-Policy", "default-src 'self'; "
                         "script-src 'self' 'unsafe-inline' https://www.gstatic.com; "
                         "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                         "font-src 'self' https://fonts.gstatic.com; "
                         "img-src 'self' data: blob:; frame-src 'self'; "
                         "connect-src 'self'; form-action 'none'; object-src 'none'")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    with TemporaryDirectory(prefix="dagger-rehearsal-") as directory:
        unpack(args.artifact, Path(directory) / "dagger-caddie")
        print(f"Verified exact #120 rehearsal {HEAD}", flush=True)
        if args.verify_only:
            return
        handler = functools.partial(RehearsalHandler, directory=directory)
        with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
            print(f"Open http://127.0.0.1:{server.server_port}/dagger-caddie/ "
                  "or forward it with a private HTTPS proxy.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
