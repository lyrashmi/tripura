# Koṣa popularity service

The optional API counts only validated SLP1 dictionary headwords. It keeps daily
totals for the current UTC day and the preceding 363 days, pruning older rows on
access. One hit qualifies. Equal totals sort by SLP1 key. The frontend displays
up to ten terms, fills gaps with curated examples and caches rankings for an hour.
The client excludes example clicks, links and repeated submissions. The counts
are approximate. Rate limiting reduces automated submissions but cannot prove
that a request represents a human search.

## VPS installation

From /var/www/tripura after deploying the code, use Python 3.11+ with SQLite.
The service reads dictionary.json once at startup and systemd creates a private
writable state directory outside the site. Restart after dictionary updates.

    sudo install -m 644 popularity/tripura-popular.service /etc/systemd/system/
    sudo systemctl daemon-reload
    sudo systemctl enable --now tripura-popular
    curl -fsS http://127.0.0.1:8765/api/kosha/popular

Merge the marked parts of nginx.conf into the existing http and tripura.io HTTPS
server contexts respectively. Preserve the existing site routes. Check with
`sudo nginx -t`, then `sudo systemctl reload nginx`. Confirm that
`curl -fsS https://tripura.io/api/kosha/popular` returns a JSON array, initially
empty. No API key is required. The server stores no visitor identifiers.
nginx uses the remote address in memory for rate limiting only. Keep both
routes out of any upstream request logging. Ordinary lexicon share URLs can
still carry queries in their URL. Original Forms links use URL fragments.

To disable, remove the two locations and zone, validate and reload nginx,
then disable the service. The app falls back to curated examples.
