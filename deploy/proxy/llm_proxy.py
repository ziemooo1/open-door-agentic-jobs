#!/usr/bin/env python3
"""Site-funded LLM proxy for the two demo sites.

Visitors chat without a key: the browser runtime posts OpenAI-format chat requests here,
with no Authorization header, and this proxy adds the site's key and streams the
provider's reply back unchanged. Visitors who add their own key go to the manifest's
byok_router instead and never reach this proxy.

Limits, as the organiser's hosting guide asks:
- only the models named in the network files (ALLOWED_MODELS);
- max_tokens set here, and a cap on request size;
- requests per visitor IP per day, and requests in total per day;
- every limit answers 429/503 with text/plain, which the chat shows as written.
A hard spending cap belongs on the provider key itself, too.

Runs from the Python standard library only. Config comes from the environment, see
llm-proxy.env.example. Listens on 127.0.0.1; nginx forwards /llm/v1/ to it.
"""

import json
import os
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PROVIDER = os.environ.get("LLM_PROVIDER", "openai").strip().lower()  # openai | anthropic
UPSTREAM = os.environ.get("LLM_UPSTREAM", "https://api.otari.ai/api/v1").rstrip("/")
API_KEY = os.environ.get("LLM_API_KEY", "").strip()
PORT = int(os.environ.get("LLM_PROXY_PORT", "8787"))
ALLOWED_ORIGINS = {
    o.strip() for o in os.environ.get(
        "LLM_ALLOWED_ORIGINS",
        "https://opendoor.talara-studios.de,https://muster-personal.talara-studios.de",
    ).split(",") if o.strip()
}
ALLOWED_MODELS = {
    m.strip() for m in os.environ.get("LLM_ALLOWED_MODELS", "alibaba/qwen3.8-flash").split(",")
    if m.strip()
}
MAX_TOKENS = int(os.environ.get("LLM_MAX_TOKENS", "1200"))
MAX_BODY_BYTES = int(os.environ.get("LLM_MAX_BODY_BYTES", str(300_000)))
PER_IP_PER_DAY = int(os.environ.get("LLM_PER_IP_PER_DAY", "60"))
TOTAL_PER_DAY = int(os.environ.get("LLM_TOTAL_PER_DAY", "1500"))

USED_UP = ("Today's free allowance on this site is used up. To keep going, add your own key "
           "in ⚙ AI model settings.")


class Budget:
    """Counts requests per day, in total and per visitor IP, in memory."""

    def __init__(self):
        self.lock = threading.Lock()
        self.day = ""
        self.total = 0
        self.per_ip = {}

    def take(self, ip):
        """Count one request. Return None if allowed, else the reason text."""
        today = time.strftime("%Y-%m-%d", time.gmtime())
        with self.lock:
            if today != self.day:
                self.day, self.total, self.per_ip = today, 0, {}
            if self.total >= TOTAL_PER_DAY:
                return USED_UP
            if self.per_ip.get(ip, 0) >= PER_IP_PER_DAY:
                return ("You have used today's free allowance on this site. To keep going, "
                        "add your own key in ⚙ AI model settings.")
            self.total += 1
            self.per_ip[ip] = self.per_ip.get(ip, 0) + 1
            return None


BUDGET = Budget()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "llm-proxy"

    def log_message(self, fmt, *args):
        # One line per request, without bodies or headers, so nothing a visitor wrote is
        # kept in the log.
        print("%s %s" % (self.client_ip(), fmt % args), flush=True)

    def client_ip(self):
        return (self.headers.get("X-Real-IP") or self.client_address[0]).strip()

    def cors(self):
        origin = self.headers.get("Origin", "")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Max-Age", "600")

    def text(self, status, message):
        body = message.encode("utf-8")
        self.send_response(status)
        self.cors()
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        # A refusal may leave the request body unread; close so it is not read as the
        # next request on this connection.
        self.send_header("Connection", "close")
        self.close_connection = True
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        if self.path.rstrip("/").endswith("/models"):
            body = json.dumps({"object": "list", "data": [
                {"id": m, "object": "model"} for m in sorted(ALLOWED_MODELS)]}).encode()
            self.send_response(200)
            self.cors()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.text(404, "Not found.")

    def do_POST(self):
        if not self.path.rstrip("/").endswith("/chat/completions"):
            self.text(404, "Not found.")
            return
        if self.headers.get("Origin", "") not in ALLOWED_ORIGINS:
            self.text(403, "This assistant only answers on its own website.")
            return
        if not API_KEY:
            self.text(503, "The free assistant on this site is switched off right now. "
                           "Add your own key in ⚙ AI model settings.")
            return
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY_BYTES:
            self.text(413, "This conversation is too long for the free assistant. "
                           "Start a new chat, or add your own key in ⚙ AI model settings.")
            return
        try:
            payload = json.loads(self.rfile.read(length))
        except ValueError:
            self.text(400, "The request could not be read.")
            return
        if payload.get("model") not in ALLOWED_MODELS:
            self.text(400, "The free assistant on this site only runs its own model.")
            return
        reason = BUDGET.take(self.client_ip())
        if reason:
            self.text(429, reason)
            return

        payload["max_tokens"] = min(int(payload.get("max_tokens") or MAX_TOKENS), MAX_TOKENS)
        if PROVIDER == "anthropic":
            self.claude(payload)
            return
        request = urllib.request.Request(
            UPSTREAM + "/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer " + API_KEY,
                "Accept": payload.get("stream") and "text/event-stream" or "application/json",
            },
            method="POST",
        )
        try:
            upstream = urllib.request.urlopen(request, timeout=120)
        except urllib.error.HTTPError as error:
            # Pass the provider's status on, but not its body, which may name the account.
            self.text(502 if error.code >= 500 else error.code,
                      "The AI provider refused the request (%d). Try again in a moment." % error.code)
            return
        except (urllib.error.URLError, TimeoutError):
            self.text(502, "The AI provider could not be reached. Try again in a moment.")
            return

        with upstream:
            self.send_response(200)
            self.cors()
            self.send_header("Content-Type", upstream.headers.get("Content-Type", "text/event-stream"))
            self.send_header("Cache-Control", "no-cache")
            self.send_header("X-Accel-Buffering", "no")
            self.send_header("Transfer-Encoding", "chunked")
            self.end_headers()
            try:
                while True:
                    chunk = upstream.read1(8192) if hasattr(upstream, "read1") else upstream.read(8192)
                    if not chunk:
                        break
                    self.wfile.write(b"%x\r\n%s\r\n" % (len(chunk), chunk))
                    self.wfile.flush()
                self.wfile.write(b"0\r\n\r\n")
            except (BrokenPipeError, ConnectionResetError):
                pass

    def claude(self, payload):
        """Serve the request from Claude through claude_bridge (Anthropic SDK)."""
        import anthropic
        import claude_bridge
        global CLAUDE
        if CLAUDE is None:
            CLAUDE = anthropic.Anthropic(api_key=API_KEY, max_retries=1, timeout=120)
        names = claude_bridge.Names()
        kwargs = claude_bridge.to_claude(payload, payload["model"], payload["max_tokens"], names)
        try:
            if payload.get("stream"):
                events = CLAUDE.messages.create(stream=True, **kwargs)
            else:
                body = json.dumps(claude_bridge.complete_openai(
                    CLAUDE, kwargs, payload["model"], names)).encode("utf-8")
        except anthropic.RateLimitError:
            self.text(429, "The free assistant is busy right now. Try again in a minute.")
            return
        except anthropic.APIStatusError as error:
            print("claude error %s %s" % (error.status_code, getattr(error, "type", "")), flush=True)
            self.text(502, "The AI provider refused the request (%d). Try again in a moment."
                      % error.status_code)
            return
        except anthropic.APIConnectionError:
            self.text(502, "The AI provider could not be reached. Try again in a moment.")
            return

        self.send_response(200)
        self.cors()
        if not payload.get("stream"):
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()

        def write(data):
            self.wfile.write(b"%x\r\n%s\r\n" % (len(data), data))
            self.wfile.flush()
        try:
            claude_bridge.stream_openai(events, payload["model"], names, write)
        except anthropic.APIError as error:
            # Mid-stream failure: tell the chat in its own format, then end the stream.
            print("claude stream error %s" % getattr(error, "type", ""), flush=True)
            write(b'data: {"error": {"message": "The AI provider stopped answering. Try again."}}\n\n')
        except (BrokenPipeError, ConnectionResetError):
            return
        try:
            self.wfile.write(b"0\r\n\r\n")
        except (BrokenPipeError, ConnectionResetError):
            pass


CLAUDE = None


def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    state = "key set" if API_KEY else "no key, answers 503"
    target = "Claude (Anthropic SDK)" if PROVIDER == "anthropic" else UPSTREAM
    print("llm-proxy on 127.0.0.1:%d -> %s (%s)" % (PORT, target, state), flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
