# CRITICAL FIX: Nginx Server Block Conflict

## The Problem

There are TWO server blocks with `server_name localhost` listening on port 80:

1. **In `/etc/nginx/nginx.conf` (lines 54-78)** - Chat proxy server
2. **In `/etc/nginx/sites-enabled/space-checkers`** - Space Checkers server

Nginx matches the **first** one (nginx.conf) for `localhost` requests, so space-checkers locations never get hit!

## The Solution

You have three options:

### Option 1: Remove localhost from nginx.conf server block (Recommended)

Edit `/etc/nginx/nginx.conf` and change line 56 from:
```nginx
server_name localhost;
```

To:
```nginx
server_name chat.local;  # or any other name that's not used elsewhere
```

### Option 2: Add space-checkers locations to nginx.conf server block

Add the space-checkers locations directly to the server block in `/etc/nginx/nginx.conf` after line 77:

```nginx
# Space Checkers WebSocket proxy
location /space-checkers/ws {
    rewrite ^/space-checkers/ws(.*)$ $1 break;
    proxy_pass http://localhost:3030;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 86400;
    proxy_send_timeout 86400;
}

# Space Checkers static files
location /space-checkers/ {
    alias /home/caavere/Projects/space-checkers/client/dist/;
    try_files $uri $uri/ /space-checkers/index.html;
    gzip on;
    gzip_types text/css application/javascript application/json;
}

# Space Checkers health check
location /space-checkers/health {
    access_log off;
    return 200 "healthy\n";
    add_header Content-Type text/plain;
}
```

### Option 3: Use Tailscale domain only (not localhost)

Remove `localhost` from space-checkers server_name and only use the Tailscale domain.

## Recommended Fix (Option 1)

```bash
# 1. Edit nginx.conf
sudo nano /etc/nginx/nginx.conf

# Change line 56 from:
#   server_name localhost;
# To:
#   server_name chat.local;

# 2. Test config
sudo nginx -t

# 3. Reload
sudo systemctl reload nginx

# 4. Test
curl -I http://localhost/space-checkers/health
# Should return: HTTP/1.1 200 OK

curl -I http://localhost/space-checkers/ws/test
# Should return: HTTP/1.1 502 Bad Gateway (trying to proxy to SpacetimeDB)
```

## After the Fix

1. Reload nginx: `sudo systemctl reload nginx`
2. Test: `~/Projects/space-checkers/debug-websocket.sh`
3. Refresh browser with hard reload (Ctrl+Shift+R)
4. WebSocket should connect!
