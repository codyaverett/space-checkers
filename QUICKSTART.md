# Quick Start Guide

Get your SpacetimeDB Checkers game running in 5 minutes!

## Using the Makefile (Easiest!)

The fastest way to get started:

```bash
# 1. Check prerequisites
make check-deps

# 2. Complete setup (one command does everything!)
make setup

# 3. Start SpacetimeDB (keep this terminal open)
make start-db
```

Open a new terminal:

```bash
# 4. Start the React dev server
make dev
```

Open `http://localhost:5173` in your browser and you're done! 🎉

### Common Makefile Commands

```bash
make help          # See all available commands
make quickstart    # Show quick start guide
make status        # Check if SpacetimeDB is running
make logs          # View game module logs
make update        # Update after C# changes
make reset         # Full reset (deletes everything)
```

---

## Manual Setup (Step-by-Step)

If you prefer to run each command manually:

### Prerequisites Check

```bash
# Check if .NET SDK 8.0 is installed
dotnet --version  # Should be 8.0 or higher

# Check if SpacetimeDB is installed
spacetime version

# Check if Node.js is installed (need v18+)
node --version

# Check if you have npm/pnpm
npm --version
```

If any of these fail, see the installation instructions below.

## Manual Setup Steps

### 1. Install Prerequisites (if not already installed)

**Install .NET SDK 8.0:**
```bash
# macOS
brew install dotnet@8

# Or download from: https://dotnet.microsoft.com/download/dotnet/8.0
```

See [INSTALL_DOTNET.md](INSTALL_DOTNET.md) for detailed instructions.

**Install SpacetimeDB CLI:**
```bash
# macOS/Linux
curl --proto '=https' --tlsv1.2 -sSf https://install.spacetimedb.com | sh

# After installation, restart terminal or run:
source ~/.spacetime/bin/env
```

### 2. Start SpacetimeDB

```bash
spacetime start
```

Keep this terminal open. You should see:
```
SpacetimeDB is running at localhost:3000
```

### 3. Publish the Game Module

Open a new terminal and run:

```bash
cd server
spacetime build
spacetime publish checkers-game
```

You should see:
```
Published module: checkers-game
```

### 4. Generate TypeScript Bindings

```bash
cd ../client
spacetime generate --lang typescript --out-dir src/module_bindings --project-path ../server
```

This creates type-safe bindings for your React app.

### 5. Install & Run Client

```bash
npm install
npm run dev
```

You should see:
```
Local: http://localhost:5173/
```

### 6. Open in Browser

1. Open `http://localhost:5173` in your browser
2. Open another tab/window for a second player
3. Create a room in one tab
4. Join with the password in the other tab
5. Play checkers!

## Testing Spectator Mode

1. Open a third browser tab
2. Join the same room with the password
3. You'll automatically be a spectator since the game is full

## Common Issues

**"Module not found"**
- Make sure you ran `spacetime publish checkers-game` in the `server/` directory

**"Connection failed"**
- Ensure `spacetime start` is running in another terminal

**TypeScript errors**
- Run the generate command again:
  ```bash
  cd client
  spacetime generate --lang typescript --out-dir src/module_bindings --project-path ../server
  ```

**Port 3000 already in use**
- Stop other services on port 3000, or configure SpacetimeDB to use a different port

## Development Workflow

### Using Makefile (Recommended)

After making changes to the C# module:

```bash
# Rebuild, republish, and regenerate bindings (one command!)
make update

# View logs
make logs

# Check status
make status
```

### Manual Workflow

If you prefer manual commands:

```bash
cd server
spacetime build
spacetime publish --delete-data checkers-game

cd ../client
spacetime generate --lang typescript --out-dir src/module_bindings --project-path ../server
```

The React dev server will automatically reload!

## Next Steps

- Read the full [README.md](README.md) for architecture details
- Explore the C# code in `server/src/lib.cs`
- Customize the UI in `client/src/components/`
- Check out [SpacetimeDB Documentation](https://spacetimedb.com/docs)

Enjoy your game!
