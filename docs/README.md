# Documentation Directory

This directory contains all documentation for deploying and troubleshooting the Space Checkers application.

## Deployment Guides

### Primary Guides

- **[TAILSCALE_CONFIG.md](TAILSCALE_CONFIG.md)** - Complete guide for using Tailscale Funnel to expose the app publicly with automatic HTTPS
  - Configuration steps
  - Architecture overview
  - Troubleshooting tips
  - Port reference

- **[WEBSOCKET_TROUBLESHOOTING.md](WEBSOCKET_TROUBLESHOOTING.md)** - Comprehensive troubleshooting guide for WebSocket connection issues
  - Root causes and solutions
  - SpacetimeDB SDK behavior
  - Common pitfalls and fixes
  - Debugging techniques

- **[NGINX_DEPLOYMENT.md](NGINX_DEPLOYMENT.md)** - nginx reverse proxy configuration guide
  - Setup instructions
  - WebSocket proxying
  - Static file serving

- **[PUBLISH_MODULE.md](PUBLISH_MODULE.md)** - Guide for publishing SpacetimeDB modules

## Setup Documentation

- **[QUICKSTART.md](../QUICKSTART.md)** - Quick start guide (in root directory)
- **[INSTALL_DOTNET.md](INSTALL_DOTNET.md)** - .NET SDK installation instructions
- **[SETUP_STATUS.md](SETUP_STATUS.md)** - Setup checklist and status

## Reference Files

- **[MAKEFILE_COMMANDS.md](MAKEFILE_COMMANDS.md)** - Reference for Makefile commands
- **[PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)** - High-level project overview
- **[IMPLEMENTATION_NOTES.md](../IMPLEMENTATION_NOTES.md)** - Technical implementation details (in root directory)

## Status/History Files

These documents capture the history of fixes and deployments:

- **[BUILD_SUCCESS.md](BUILD_SUCCESS.md)** - Successful build notes
- **[DEPLOYMENT_SUCCESS.md](DEPLOYMENT_SUCCESS.md)** - Deployment success log
- **[FIXES_APPLIED.md](FIXES_APPLIED.md)** - Applied fixes log
- **[FIX_INSTRUCTIONS.md](FIX_INSTRUCTIONS.md)** - Fix instructions archive

## nginx Configuration Archives

Old nginx configuration files kept for reference:

- **[nginx.conf.clean](nginx.conf.clean)** - Clean nginx config
- **[nginx.conf.fixed](nginx.conf.fixed)** - Fixed nginx config with improvements

Current active config is in the project root: `../nginx.conf`

## Quick Links

### For First-Time Setup
1. Start with [../README.md](../README.md) - Main project README
2. Follow [../QUICKSTART.md](../QUICKSTART.md) - Quick start guide
3. Use the Makefile commands for easy setup

### For Deployment
1. Read [TAILSCALE_CONFIG.md](TAILSCALE_CONFIG.md) for public HTTPS deployment
2. Configure nginx using [NGINX_DEPLOYMENT.md](NGINX_DEPLOYMENT.md)
3. If WebSocket issues occur, see [WEBSOCKET_TROUBLESHOOTING.md](WEBSOCKET_TROUBLESHOOTING.md)

### For Development
1. Check [../IMPLEMENTATION_NOTES.md](../IMPLEMENTATION_NOTES.md) for technical details
2. Use [MAKEFILE_COMMANDS.md](MAKEFILE_COMMANDS.md) for build commands
3. Review [PUBLISH_MODULE.md](PUBLISH_MODULE.md) for module updates

## Scripts Directory

Helper scripts are located in `../scripts/`:

- `deploy-nginx.sh` - Deploy nginx configuration
- `debug-websocket.sh` - WebSocket debugging
- `fix-websocket.sh` - Apply WebSocket fixes
- `test-access.sh` - Test access
- `test-connection.sh` - Test SpacetimeDB connection
