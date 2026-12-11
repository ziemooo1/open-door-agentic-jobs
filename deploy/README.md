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
