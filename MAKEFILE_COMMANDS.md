# Makefile Command Reference

This document provides a quick reference for all available Makefile commands.

## Quick Reference

```bash
make help          # Show all available commands with descriptions
make quickstart    # Display quick start guide
make info          # Show project information
```

## Setup & Installation

| Command | Description |
|---------|-------------|
| `make install` | Install SpacetimeDB CLI (macOS/Linux) |
| `make check-deps` | Check if required dependencies are installed |
| `make setup` | **Complete project setup (run this first)** |
| `make install-client` | Install client npm dependencies |

## Database Management

| Command | Description |
|---------|-------------|
| `make start-db` | **Start SpacetimeDB server** (keep running in terminal) |
| `make stop-db` | Stop SpacetimeDB server |
| `make status` | Check if SpacetimeDB is running |

## Server Module

| Command | Description |
|---------|-------------|
| `make build` | Build the C# SpacetimeDB module |
| `make publish` | Publish module to SpacetimeDB (preserves data) |
| `make publish-clean` | Publish module and delete existing data |
| `make delete-module` | Delete the module from SpacetimeDB |
| `make logs` | Show module logs (tail -f, Ctrl+C to stop) |

## Client Development

| Command | Description |
|---------|-------------|
| `make generate` | Generate TypeScript bindings from C# module |
| `make dev` | **Start client development server** |
| `make build-client` | Build client for production |
| `make preview` | Preview production build |

## Development Workflow

| Command | Description |
|---------|-------------|
| `make all` | Build and publish server, then generate bindings |
| `make update` | **Update module with clean state and regenerate bindings** |
| `make rebuild` | Clean and rebuild everything |
| `make watch-server` | Watch server changes and auto-rebuild (requires `entr`) |

## Testing & Debugging

| Command | Description |
|---------|-------------|
| `make test-connection` | Test connection to SpacetimeDB |
| `make list-modules` | List all published modules |
| `make describe` | Describe the module schema |
| `make sql` | Open SQL console for the module |

## Cleanup

| Command | Description |
|---------|-------------|
| `make clean` | Clean generated files and build artifacts |
| `make clean-db` | Clean database (removes all data) |
| `make reset` | **Full reset (delete everything)** ⚠️ Destructive! |

## Common Workflows

### First Time Setup

```bash
# 1. Setup everything (one command)
make setup

# 2. Start database (Terminal 1)
make start-db

# 3. Start dev server (Terminal 2)
make dev
```

### Daily Development

```bash
# Terminal 1: Keep database running
make start-db

# Terminal 2: Start dev server
make dev
```

### After Changing C# Code

```bash
# Update module and regenerate bindings
make update

# View logs to verify
make logs
```

### Troubleshooting

```bash
# Check everything is set up
make check-deps
make status
make test-connection

# View what modules exist
make list-modules

# See module schema
make describe

# Fresh start if needed
make reset
make setup
```

### Production Build

```bash
# Build client for production
make build-client

# Preview production build
make preview
```

## Tips

1. **Always keep `make start-db` running** in a dedicated terminal
2. **Use `make update`** after changing C# code instead of manual commands
3. **Use `make logs`** to debug server-side issues
4. **Use `make status`** to check if SpacetimeDB is running
5. **Use `make help`** to see all commands with descriptions

## Color-Coded Output

The Makefile uses colors to make output easier to read:
- 🔵 **Blue**: Informational messages
- 🟢 **Green**: Success messages
- 🟡 **Yellow**: Warnings
- 🔴 **Red**: Errors

## Dependencies

- **Node.js**: v18+ (required)
- **npm**: Latest (required)
- **SpacetimeDB CLI**: Latest (required, installed via `make install`)
- **make**: Build automation (pre-installed on macOS/Linux)
- **curl**: For installing SpacetimeDB (pre-installed on macOS/Linux)
- **entr**: File watcher (optional, for `make watch-server`)
  ```bash
  # macOS
  brew install entr
  # Linux (Ubuntu/Debian)
  sudo apt-get install entr
  ```

## Examples

**Check if you're ready to start:**
```bash
$ make check-deps
Checking dependencies...
✓ Node.js v22.0.0
✓ npm 10.5.1
! SpacetimeDB CLI not installed. Run 'make install'
```

**Complete setup from scratch:**
```bash
$ make setup
Installing client dependencies...
Building server module...
Publishing module: checkers-game...
Generating TypeScript bindings...
✓ Setup complete!
```

**Update after changing game logic:**
```bash
$ make update
Publishing module: checkers-game (deleting old data)...
Generating TypeScript bindings...
✓ Module updated
```

**Check what's running:**
```bash
$ make status
Checking SpacetimeDB status...
✓ SpacetimeDB server is running
```

## Getting Help

- `make help` - Show all commands
- `make quickstart` - Quick start guide
- `make info` - Project information
- See [README.md](README.md) for full documentation
- See [QUICKSTART.md](QUICKSTART.md) for getting started

## Environment Variables

Configured in `client/.env`:
```bash
VITE_SPACETIME_URI=ws://localhost:3000
VITE_MODULE_NAME=checkers-game
```

## Makefile Features

- **Self-documenting**: All commands have descriptions visible via `make help`
- **Color-coded output**: Easy to spot errors, warnings, and success messages
- **Dependency checking**: Validates prerequisites before running
- **Safe defaults**: Confirms destructive operations
- **Organized sections**: Commands grouped by purpose
- **Error handling**: Fails gracefully with helpful messages

---

**Pro Tip**: Run `make quickstart` to see a concise guide to getting started!
