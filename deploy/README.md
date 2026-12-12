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
the server and the proxy adds it. Python standard library only.

1. Copy `proxy/llm_proxy.py` to `/opt/llm-proxy/`, `proxy/llm-proxy.service` to
   `/etc/systemd/system/`, and `proxy/llm-proxy.env.example` to `/etc/llm-proxy.env`
   (`chmod 600`). Put the provider key in `LLM_API_KEY` there, and set a spending cap on
   the key at the provider too.
2. `systemctl daemon-reload && systemctl enable --now llm-proxy`
3. The nginx sites forward `/llm/` to it (see `nginx/*.conf`).
4. In both `agent-manifest.json` files set `llm_router` to
   `{"base_url": "https://<site>/llm/v1", "publisher_funded": true, "mock": false,
   "byok_router": "https://api.otari.ai/api/v1"}`, rebuild and deploy.

Without a key the proxy answers 503 with a short text, so leave step 4 until the key is in.
Limits: only the network's model, `max_tokens` 1200, 60 requests per IP and 1500 in total
per day (all in the env file).
