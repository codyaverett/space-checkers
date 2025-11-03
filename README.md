# SpacetimeDB Checkers Game

A multiplayer checkers game built with SpacetimeDB, featuring password-protected rooms, real-time synchronization, and spectator mode.

## Features

- **Password-Protected Rooms**: Create secure game rooms with custom passwords
- **Player & Spectator Modes**: Join as a player or watch games in real-time
- **Configurable Rules**: Choose forced jumps and multi-jump settings before each game
- **Real-Time Sync**: Instant game state updates via WebSocket subscriptions
- **Standard Checkers Rules**:
  - 8x8 board with 12 pieces per player
  - King promotion when reaching opposite end
  - Optional forced jumps (must capture when possible)
  - Optional multi-jump (consecutive captures in one turn)
  - Win by elimination or blocking opponent's moves

## Prerequisites

- **SpacetimeDB CLI**: [Installation Guide](https://spacetimedb.com/install)
- **.NET SDK 8.0**: Required for C# modules ([Download](https://dotnet.microsoft.com/download/dotnet/8.0))
- **Node.js**: v18 or higher
- **npm/pnpm**: Package manager
- **make**: Build automation (pre-installed on macOS/Linux)

## Installation

### Quick Setup (Using Makefile - Recommended)

The project includes a self-documented Makefile for easy management:

```bash
# View all available commands
make help

# Complete first-time setup (installs deps, builds, publishes, generates bindings)
make setup

# Start SpacetimeDB (in Terminal 1)
make start-db

# Start the React dev server (in Terminal 2)
make dev
```

That's it! Open `http://localhost:5173` in your browser.

**Common Makefile commands:**
- `make help` - Show all available commands
- `make quickstart` - Quick start guide
- `make status` - Check if SpacetimeDB is running
- `make update` - Update module after C# changes
- `make logs` - View module logs
- `make reset` - Full reset (deletes everything)

### Manual Setup (Step-by-Step)

If you prefer to run commands manually:

#### 1. Install SpacetimeDB CLI

#### macOS/Linux
```bash
curl --proto '=https' --tlsv1.2 -sSf https://install.spacetimedb.com | sh
```

After installation, restart your terminal or run:
```bash
source ~/.spacetime/bin/env
```

#### Windows
Download from [SpacetimeDB Releases](https://github.com/clockworklabs/SpacetimeDB/releases)

#### Using Makefile (Recommended)
```bash
make install
```

### 2. Start SpacetimeDB Server

```bash
spacetime start
```

This starts the SpacetimeDB server on `localhost:3000`.

### 3. Build and Publish the Game Module

Navigate to the server directory:

```bash
cd server
spacetime build
spacetime publish checkers-game
```

### 4. Generate TypeScript Bindings

From the client directory:

```bash
cd ../client
spacetime generate --lang typescript --out-dir src/module_bindings --project-path ../server
```

This generates TypeScript types and hooks from your C# module.

### 5. Install Client Dependencies

```bash
npm install
# or
pnpm install
```

### 6. Start the React Development Server

```bash
npm run dev
# or
pnpm dev
```

The client will be available at `http://localhost:5173`.

## Deployment

For production deployment with HTTPS and public access:

### Option 1: Tailscale Funnel (Recommended)

Expose your app to the public internet using Tailscale Funnel with automatic HTTPS:

1. **Setup nginx** - Configure nginx as a reverse proxy (see `nginx.conf`)
2. **Enable Tailscale Funnel** - Expose port 80 publicly:
   ```bash
   sudo tailscale funnel 80 on
   ```
3. **Access your app** - Visit `https://your-machine.your-tailnet.ts.net/space-checkers/`

📚 **Detailed guides:**
- [docs/TAILSCALE_CONFIG.md](docs/TAILSCALE_CONFIG.md) - Complete Tailscale setup
- [docs/NGINX_DEPLOYMENT.md](docs/NGINX_DEPLOYMENT.md) - nginx configuration guide
- [docs/WEBSOCKET_TROUBLESHOOTING.md](docs/WEBSOCKET_TROUBLESHOOTING.md) - WebSocket debugging

### Option 2: Traditional HTTPS

For traditional deployment without Tailscale:

1. Configure nginx with SSL certificates
2. Ensure WebSocket proxying is configured for `/v1/` path
3. Set up firewall rules for ports 80 and 443

See [docs/NGINX_DEPLOYMENT.md](docs/NGINX_DEPLOYMENT.md) for details.

## Project Structure

```
space-checkers/
├── Makefile                     # Self-documented build automation
├── README.md                    # Full documentation
├── QUICKSTART.md               # Quick start guide
├── IMPLEMENTATION_NOTES.md     # Technical implementation details
├── nginx.conf                  # nginx configuration template
├── .gitignore                  # Git ignore rules
│
├── docs/                        # Documentation
│   ├── TAILSCALE_CONFIG.md     # Tailscale Funnel setup guide
│   ├── WEBSOCKET_TROUBLESHOOTING.md  # WebSocket debugging guide
│   ├── NGINX_DEPLOYMENT.md     # nginx deployment guide
│   └── PUBLISH_MODULE.md       # Module publishing guide
│
├── scripts/                     # Helper scripts
│   ├── deploy-nginx.sh         # Deploy nginx configuration
│   ├── debug-websocket.sh      # WebSocket debugging
│   ├── fix-websocket.sh        # WebSocket fixes
│   ├── test-access.sh          # Test access
│   └── test-connection.sh      # Test SpacetimeDB connection
│
├── server/                      # SpacetimeDB C# Module
│   ├── src/
│   │   └── lib.cs              # Tables, reducers, and game logic
│   └── Spacetime.toml          # Module configuration
│
└── client/                      # React + TypeScript Client
    ├── src/
    │   ├── components/
    │   │   ├── RoomLobby.tsx   # Room creation and listing
    │   │   ├── GameRoom.tsx    # Game container
    │   │   ├── GameBoard.tsx   # Checkers board with interaction
    │   │   └── PlayersList.tsx # Players and spectators list
    │   ├── module_bindings/    # Generated SpacetimeDB types (auto-generated)
    │   ├── App.tsx             # Main application
    │   ├── connection.ts       # SpacetimeDB connection config
    │   ├── types.ts            # TypeScript type definitions
    │   ├── main.tsx            # React entry point
    │   └── styles.css          # Application styles
    ├── index.html              # HTML template
    ├── .env                    # Environment variables
    ├── package.json            # Node dependencies
    ├── tsconfig.json           # TypeScript configuration
    └── vite.config.ts          # Vite configuration
```

## How to Play

### Creating a Room

1. Enter a **Room Name** (e.g., "My Checkers Game")
2. Set a **Password** (minimum 3 characters)
3. Configure game rules:
   - **Forced Jumps**: Players must capture when possible
   - **Multi-Jump**: Allow consecutive captures in one turn
4. Click **Create Room**

### Joining a Room

1. Browse the list of available rooms
2. Enter the room password
3. Click **Join**
4. You'll automatically become:
   - **Player** if there are fewer than 2 players
   - **Spectator** if the game is full

### Playing as a Participant

- Wait for a second player to join
- **Red player** (Player 1) goes first
- Click on your piece to select it
- Valid moves will be highlighted in green
- Click on a highlighted square to move
- The game enforces turn order and rule validation

### Spectating

- Watch the game in real-time
- See all moves as they happen
- Cannot interact with pieces

### Winning

Win by:
- Capturing all opponent's pieces
- Blocking opponent so they have no valid moves

## SpacetimeDB Architecture

### Tables

- **user**: User identity and online status
- **game_room**: Room metadata with password hash and settings
- **room_member**: Links users to rooms with role (Player/Spectator)
- **game**: Active game state with current turn
- **checkers_piece**: Individual piece positions and states
- **move_history**: Audit log of all moves

### Reducers

- `CreateRoom(name, password, forcedJumps, multiJump)`: Create a password-protected room
- `JoinRoom(roomId, password)`: Join room as player or spectator
- `LeaveRoom(roomId)`: Leave the current room
- `MakeMove(gameId, fromRow, fromCol, toRow, toCol)`: Make a move
- `SetName(name)`: Set your display name

### Security

- Passwords are hashed server-side (simple hash for demo; use bcrypt/argon2 in production)
- All move validation happens on the server
- Players can only move their own pieces
- Spectators cannot make moves
- Turn order is enforced server-side

## Development

### Using the Makefile (Recommended)

```bash
# Update module after C# changes (rebuilds, publishes, regenerates bindings)
make update

# View module logs
make logs

# Check database status
make status

# Test SpacetimeDB connection
make test-connection

# Clean and rebuild everything
make rebuild

# Full reset (deletes all data)
make reset
```

### Manual Commands

If you prefer manual control:

**Rebuild Module After Changes:**
```bash
cd server
spacetime build
spacetime publish --delete-data checkers-game  # Deletes old data
```

**Regenerate TypeScript Bindings:**
```bash
cd client
spacetime generate --lang typescript --out-dir src/module_bindings --project-path ../server
```

**View Module Logs:**
```bash
spacetime logs checkers-game
```

**Reset Database:**
```bash
spacetime delete checkers-game
spacetime publish checkers-game
```

## Troubleshooting

### Quick Diagnostics

```bash
# Check if everything is set up correctly
make check-deps

# Check if SpacetimeDB is running
make status

# Test connection to SpacetimeDB
make test-connection

# List all published modules
make list-modules
```

### Common Issues

**"Module not found" error:**
```bash
make publish
# Or manually:
cd server && spacetime publish checkers-game
```

**"Connection failed" error:**
```bash
make start-db
# Or manually:
spacetime start
```

**TypeScript errors about missing bindings:**
```bash
make generate
# Or manually:
cd client && spacetime generate --lang typescript --out-dir src/module_bindings --project-path ../server
```

**Game state not updating:**
```bash
make logs
# Or manually:
spacetime logs checkers-game
```

**Need a fresh start:**
```bash
make reset  # WARNING: Deletes all data!
make setup  # Rebuild from scratch
```

## Technologies Used

- **SpacetimeDB**: Real-time database and backend (C# module)
- **SpacetimeDB SDK**: `@clockworklabs/spacetimedb-sdk` npm package
- **React**: Frontend framework
- **TypeScript**: Type-safe JavaScript
- **Vite**: Build tool and dev server
- **WebSockets**: Real-time communication

## Learn More

- [SpacetimeDB Documentation](https://spacetimedb.com/docs)
- [SpacetimeDB C# Guide](https://spacetimedb.com/docs/languages/c-sharp)
- [SpacetimeDB TypeScript SDK](https://spacetimedb.com/docs/sdks/typescript)

## License

MIT

## Contributing

Feel free to submit issues and pull requests!
