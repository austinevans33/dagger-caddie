#!/usr/bin/env python3
"""Serve the same static Pages fixture over reusable loopback connections."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class RehearsalRequest(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"


class RehearsalServer(ThreadingHTTPServer):
    request_queue_size = 64


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--port", type=int, default=8766)
    args = parser.parse_args()
    handler = partial(RehearsalRequest, directory=args.directory)
    with RehearsalServer(("127.0.0.1", args.port), handler) as server:
        server.serve_forever()


if __name__ == "__main__":
    main()
