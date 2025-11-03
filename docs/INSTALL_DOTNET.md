# Installing .NET SDK 8.0

SpacetimeDB C# modules require .NET SDK 8.0 or higher.

## Check Current Version

```bash
dotnet --version
```

If the version is less than 8.0, you need to install .NET 8.0.

## Installation

### macOS

#### Option 1: Using Homebrew (Recommended)
```bash
brew install dotnet@8
```

#### Option 2: Direct Download
1. Visit [Download .NET 8.0](https://dotnet.microsoft.com/download/dotnet/8.0)
2. Download "macOS Installer" for your architecture (x64 or ARM64)
3. Run the installer

### Linux (Ubuntu/Debian)

```bash
# Add Microsoft package repository
wget https://packages.microsoft.com/config/ubuntu/22.04/packages-microsoft-prod.deb -O packages-microsoft-prod.deb
sudo dpkg -i packages-microsoft-prod.deb
rm packages-microsoft-prod.deb

# Install .NET SDK 8.0
sudo apt-get update
sudo apt-get install -y dotnet-sdk-8.0
```

### Windows

1. Visit [Download .NET 8.0](https://dotnet.microsoft.com/download/dotnet/8.0)
2. Download "Windows x64 Installer"
3. Run the installer

## Verify Installation

```bash
dotnet --version
```

Should output `8.0.x` or higher.

## Using Makefile

After installing .NET 8.0:

```bash
make check-deps    # Verify all prerequisites
make build         # Build the C# module
```

## Troubleshooting

### Multiple .NET Versions Installed

If you have multiple versions of .NET SDK installed, you can specify which version to use by creating a `global.json` file in the project root:

```json
{
  "sdk": {
    "version": "8.0.0",
    "rollForward": "latestMinor"
  }
}
```

### "dotnet: command not found"

Make sure .NET SDK is in your PATH. You may need to restart your terminal or run:

```bash
# macOS/Linux
export PATH="$PATH:$HOME/.dotnet"

# Or add to ~/.zshrc or ~/.bashrc:
echo 'export PATH="$PATH:$HOME/.dotnet"' >> ~/.zshrc
source ~/.zshrc
```

### .NET SDK Location

Find where .NET SDK is installed:

```bash
dotnet --info
```

This shows all installed SDKs and their locations.

## Alternative: Using Docker

If you don't want to install .NET SDK locally, you can use Docker:

```bash
# Build using Docker
docker run --rm -v $(pwd)/server:/app mcr.microsoft.com/dotnet/sdk:8.0 dotnet build /app

# Or create a docker-compose setup (advanced)
```

## Links

- [Download .NET 8.0](https://dotnet.microsoft.com/download/dotnet/8.0)
- [.NET Installation Guide](https://learn.microsoft.com/en-us/dotnet/core/install/)
- [Managing .NET Versions](https://learn.microsoft.com/en-us/dotnet/core/tools/global-json)
