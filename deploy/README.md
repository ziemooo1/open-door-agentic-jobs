# Hosting

Both sites are static. They run on one nginx server as two subdomains of
talara-studios.de, each on its own origin (the partner call needs two origins).

One-time setup, as root on the server:

1. DNS: A records `muster-personal` and `opendoor` pointing at the server.
2. `mkdir -p /var/www/muster-personal.talara-studios.de /var/www/opendoor.talara-studios.de`
3. Copy `nginx/*.conf` to `/etc/nginx/sites-available/` (without `.conf`), link them into
   `sites-enabled/`, then `nginx -t && systemctl reload nginx`.
4. `certbot --nginx -d muster-personal.talara-studios.de -d opendoor.talara-studios.de`

Each release: `deploy/deploy.sh` from the project root. It switches the sites to the
hosted addresses, runs the tests and copies the files. Run `npm run configure:local`
afterwards to work locally again.

## Site-funded chat (optional)

`proxy/llm_proxy.py` lets visitors chat without their own key: the site's key stays on
the server and the proxy adds it. With `LLM_PROVIDER=anthropic` it serves the chat from
Claude Haiku 5.5: `proxy/claude_bridge.py` turns the runtime's OpenAI-format requests into
Messages API calls (Anthropic SDK) and the replies, tool calls included, back again. With
`LLM_PROVIDER=openai` it forwards to an OpenAI-format router such as Otari.

1. Copy `proxy/llm_proxy.py` and `proxy/claude_bridge.py` to `/opt/llm-proxy/`, create
   `/opt/llm-proxy/venv` with `python3 -m venv` and `pip install anthropic` in it, copy
   `proxy/llm-proxy.service` to `/etc/systemd/system/` and `proxy/llm-proxy.env.example`
   to `/etc/llm-proxy.env` (`chmod 600`). Put the key in `LLM_API_KEY` there, and set a
   spending limit on the key at the provider too.
2. `systemctl daemon-reload && systemctl enable --now llm-proxy`
3. The nginx sites forward `/llm/` to it (see `nginx/*.conf`).
4. `deploy/deploy.sh --funded` points both manifests at `https://<site>/llm/v1` with
   `publisher_funded: true`, names `claude-haiku-5-5` in both networks, rebuilds and deploys.
   A visitor who adds their own Otari key still chats on Otari.

Without a key the proxy answers 503 with a short text, so leave step 4 until the key is in.
Limits: only the network's model, `max_tokens` 1200, 60 requests per IP and 1500 in total
per day (all in the env file). The proxy logs one line per request, never message text.
