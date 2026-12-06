"""Local workbench preview. Always serve the current checkout on navigation."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from hashlib import sha256

ROOT = Path(__file__).resolve().parents[1]
PREVIEW_ID = sha256(bytes(ROOT)).hexdigest()


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Workbench-Preview", PREVIEW_ID)
        super().end_headers()

    def send_head(self):
        # An older preview may have cached a different file with the same timestamp.
        del self.headers["If-Modified-Since"]
        return super().send_head()


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8765), PreviewHandler).serve_forever()
