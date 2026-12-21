# 🚀 Tripura Deployment Guide

https://tripura.io


This guide covers the Nginx server configuration required to deploy tripura.io on a Debian based VPS, optimised for performance, caching, and Server-Side Includes (SSI).

## 📋 Prerequisites

Node.js and npm are required for SEO and sitemap generation/update scripts.
```bash
sudo apt update
sudo apt install nodejs npm -y
```

## 1. Install Nginx
```bash
sudo apt install nginx -y
systemctl status nginx
```

## 2. Global Configuration (`/etc/nginx/nginx.conf`)
Add the following settings inside the `http { ... }` block. This enables MIME type resolution and aggressive data compression to manage the ~90MB JSON dictionary payload.

```nginx
http {
    # Enable MIME types
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    # Include external configs
    include /etc/nginx/conf.d/*.conf;
    include /etc/nginx/sites-enabled/*;

    # ── Gzip Compression (Fallback) ─────────────────────────
    gzip on;
    gzip_vary on;
    gzip_comp_level 6;
    gzip_min_length 256;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;

    # ── Brotli Compression (Primary, if module is installed) ─
    brotli on;
    brotli_comp_level 6;
    brotli_types text/plain text/css application/json application/javascript text/xml application/xml;
    brotli_static on; # Serves pre-compressed .br files if they exist
}
```

## 3. Site Configuration (`/etc/nginx/sites-available/default`)
Configure the `server` block to enable SSI, route traffic, and apply aggressive browser caching for static assets and the dictionary.

```nginx
server {
    listen 80;
    server_name tripura.io www.tripura.io;
    root /var/www/tripura;
    index index.html;

    # Enable Server-Side Includes (SSI)
    location / {
        ssi on;
        try_files $uri $uri/ =404;
    }

    # ── Cache Static Assets (CSS, JS, Images) ───────────────
    location /static/ {
        # Note: Use 'alias' here to prevent the "double /static/" 404 trap
        alias /var/www/tripura/static/; 
        expires 7d;
        add_header Cache-Control "public, immutable";
    }

    # ── Cache the 90MB JSON Dictionary ──────────────────────
    location ~* \.json$ {
        alias /var/www/tripura/static/; # Adjust path if JSON is elsewhere
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```
> **⚠️ Important:** Notice the use of `alias` instead of `root` in the `/static/` block. If you use `root /var/www/tripura/static/;`, Nginx will look for `/var/www/tripura/static/static/styles.css` and return a 404. `alias` maps the URL `/static/` directly to that folder.

## 4. Verify and Reload
Always test your configuration before applying changes to ensure there are no syntax errors.

```bash
# 1. Test Nginx configuration
sudo nginx -t

# 2. If successful, reload Nginx
sudo systemctl reload nginx
```

## 5. Verify Caching Headers
Confirm that Nginx is correctly applying the cache headers to your static files by running:

```bash
curl -I https://tripura.io/static/styles.css
```

**Expected Output:**
Look for `HTTP/1.1 200 OK`, `Content-Type: text/css`, and the following headers:
```http
Cache-Control: max-age=604800, public, immutable
Expires: [Date 7 days from now]
```

## Installing Tripura and serving offline files

Open Tripura over HTTPS or at `http://localhost:1234/` and choose **Install Tripura**
in the homepage header. The link opens the browser prompt where supported
and gives manual steps otherwise. Test a new installation after the service worker
has activated. On iOS, open the installed app online once to populate its own storage.

The worker caches the homepage, all four tools and their local dependencies.
Open Koṣa online once for offline dictionary searches. Open Original Forms
online once for offline analysis. A direct `/kosha#forms` visit downloads only
the grammar index unless you request dictionary meanings. Browser storage limits
or clearing site data can remove offline files. Word pages, maps, external place
search and remote timezone detection require a connection. Tithi can use built-in
cities or coordinates with a manually selected timezone.

Place these exact locations inside the nginx server block, inheriting the site
root. They also keep the manifest out of the long-lived dictionary JSON rule.

```nginx
location = /sw.js {
    types { application/javascript js; }
    add_header Cache-Control "no-cache";
    try_files $uri =404;
}
location = /favicon/manifest.json {
    types { application/manifest+json json; }
    add_header Cache-Control "no-cache";
    try_files $uri =404;
}
```

Serve the five clean page URLs with SSI enabled and no redirects. Keep the
default viewport safe areas. Verify that the worker and manifest return 200
with the correct MIME types. A worker served at the site root needs no
Service-Worker-Allowed override.

On deployment bump the shell version in `sw.js` whenever cached files change.
Keep its extra assets in sync with worker imports, font files and wheel SVGs.
Version modified static URLs and the manifest link to bypass HTTP caches.
For data changes separately bump the dictionary URL or the morphology filename
and its worker URL. Existing tabs retain their current worker until closed.
The replacement activates after its complete shell downloads, retaining data
caches across ordinary updates.

## Local preview

Run `npm run dev` and open http://localhost:1234. This preview expands the
site's server-side includes on each request. It unregisters the local offline
worker so edits are visible after reload. Close older localhost tabs once
when switching from an installed offline preview. Use nginx for offline tests.
