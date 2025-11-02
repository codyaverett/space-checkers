.PHONY: help install start-db stop-db build publish generate install-client dev clean reset logs status all setup

# Colors for output
BLUE := \033[0;34m
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

# Project variables
MODULE_NAME := checkers-game
SERVER_DIR := server
CLIENT_DIR := client
BINDINGS_DIR := client/src/module_bindings

##@ General

help: ## Display this help message
	@echo "$(BLUE)SpacetimeDB Checkers Game - Makefile Commands$(NC)"
	@echo ""
	@awk 'BEGIN {FS = ":.*##"; printf "Usage:\n  make $(GREEN)<target>$(NC)\n"} /^[a-zA-Z_0-9-]+:.*?##/ { printf "  $(GREEN)%-20s$(NC) %s\n", $$1, $$2 } /^##@/ { printf "\n$(YELLOW)%s$(NC)\n", substr($$0, 5) } ' $(MAKEFILE_LIST)

##@ Setup & Installation

install: check-deps ## Install SpacetimeDB CLI
	@echo "$(BLUE)Installing SpacetimeDB CLI...$(NC)"
	@echo "$(YELLOW)This will download and install SpacetimeDB to ~/.spacetime$(NC)"
	@curl --proto '=https' --tlsv1.2 -sSf https://install.spacetimedb.com | sh
	@echo ""
	@echo "$(GREEN)✓ SpacetimeDB CLI installed$(NC)"
	@echo "$(YELLOW)⚠️  You may need to restart your terminal or run:$(NC)"
	@echo "$(YELLOW)   source ~/.spacetime/bin/env$(NC)"

check-deps: ## Check if required dependencies are installed
	@echo "$(BLUE)Checking dependencies...$(NC)"
	@command -v node >/dev/null 2>&1 || { echo "$(RED)✗ Node.js is required but not installed.$(NC)"; exit 1; }
	@command -v npm >/dev/null 2>&1 || { echo "$(RED)✗ npm is required but not installed.$(NC)"; exit 1; }
	@command -v dotnet >/dev/null 2>&1 || { echo "$(RED)✗ .NET SDK is required but not installed.$(NC)"; exit 1; }
	@echo "$(GREEN)✓ Node.js $$(node --version)$(NC)"
	@echo "$(GREEN)✓ npm $$(npm --version)$(NC)"
	@echo "$(GREEN)✓ .NET SDK $$(dotnet --version)$(NC)"
	@command -v spacetime >/dev/null 2>&1 && echo "$(GREEN)✓ SpacetimeDB $$(spacetime version)$(NC)" || echo "$(YELLOW)! SpacetimeDB CLI not installed. Run 'make install'$(NC)"
	@if command -v dotnet >/dev/null 2>&1; then \
		DOTNET_VERSION=$$(dotnet --version | cut -d. -f1); \
		if [ "$$DOTNET_VERSION" -lt 8 ]; then \
			echo "$(RED)✗ .NET SDK 8.0 or higher is required (found $$(dotnet --version))$(NC)"; \
			echo "$(YELLOW)  Install from: https://dotnet.microsoft.com/download/dotnet/8.0$(NC)"; \
			exit 1; \
		fi \
	fi

setup: check-deps install-client build publish generate ## Complete project setup (run this first)
	@echo ""
	@echo "$(GREEN)========================================$(NC)"
	@echo "$(GREEN)✓ Setup complete!$(NC)"
	@echo "$(GREEN)========================================$(NC)"
	@echo ""
	@echo "$(BLUE)Next steps:$(NC)"
	@echo "  1. Run: $(GREEN)make start-db$(NC) (in a separate terminal)"
	@echo "  2. Run: $(GREEN)make dev$(NC)"
	@echo "  3. Open: $(GREEN)http://localhost:5173$(NC)"
	@echo ""

install-client: ## Install client dependencies
	@echo "$(BLUE)Installing client dependencies...$(NC)"
	@cd $(CLIENT_DIR) && npm install
	@echo "$(GREEN)✓ Client dependencies installed$(NC)"

##@ Database Management

start-db: ## Start SpacetimeDB server (keep running in separate terminal)
	@echo "$(BLUE)Starting SpacetimeDB server...$(NC)"
	@echo "$(YELLOW)Note: Keep this terminal open. Press Ctrl+C to stop.$(NC)"
	@spacetime start

stop-db: ## Stop SpacetimeDB server
	@echo "$(BLUE)Stopping SpacetimeDB server...$(NC)"
	@pkill -f "spacetime start" || echo "$(YELLOW)No SpacetimeDB server running$(NC)"
	@echo "$(GREEN)✓ SpacetimeDB server stopped$(NC)"

status: ## Check SpacetimeDB server status
	@echo "$(BLUE)Checking SpacetimeDB status...$(NC)"
	@if pgrep -f "spacetime start" > /dev/null; then \
		echo "$(GREEN)✓ SpacetimeDB server is running$(NC)"; \
	else \
		echo "$(RED)✗ SpacetimeDB server is not running$(NC)"; \
		echo "$(YELLOW)  Run 'make start-db' to start it$(NC)"; \
	fi

##@ Server Module

build: ## Build the C# SpacetimeDB module
	@echo "$(BLUE)Building server module...$(NC)"
	@cd $(SERVER_DIR) && export PATH="/opt/homebrew/opt/dotnet@8/bin:$$PATH" && export DOTNET_ROOT="/opt/homebrew/opt/dotnet@8/libexec" && spacetime build
	@echo "$(GREEN)✓ Server module built$(NC)"

publish: build ## Publish module to SpacetimeDB (preserves data)
	@echo "$(BLUE)Publishing module: $(MODULE_NAME)...$(NC)"
	@cd $(SERVER_DIR) && spacetime publish $(MODULE_NAME)
	@echo "$(GREEN)✓ Module published$(NC)"

publish-clean: build ## Publish module and delete existing data
	@echo "$(BLUE)Publishing module: $(MODULE_NAME) (deleting old data)...$(NC)"
	@cd $(SERVER_DIR) && spacetime publish --delete-data $(MODULE_NAME)
	@echo "$(GREEN)✓ Module published with clean state$(NC)"

delete-module: ## Delete the module from SpacetimeDB
	@echo "$(BLUE)Deleting module: $(MODULE_NAME)...$(NC)"
	@spacetime delete $(MODULE_NAME) || echo "$(YELLOW)Module not found$(NC)"
	@echo "$(GREEN)✓ Module deleted$(NC)"

logs: ## Show module logs (tail -f)
	@echo "$(BLUE)Showing logs for: $(MODULE_NAME)$(NC)"
	@echo "$(YELLOW)Press Ctrl+C to stop$(NC)"
	@spacetime logs $(MODULE_NAME)

##@ Client Development

generate: ## Generate TypeScript bindings from C# module
	@echo "$(BLUE)Generating TypeScript bindings...$(NC)"
	@spacetime generate --lang typescript --out-dir $(BINDINGS_DIR) --project-path $(SERVER_DIR)
	@echo "$(GREEN)✓ TypeScript bindings generated in $(BINDINGS_DIR)$(NC)"

dev: ## Start client development server
	@echo "$(BLUE)Starting client dev server...$(NC)"
	@echo "$(YELLOW)Client will be available at http://localhost:5173$(NC)"
	@cd $(CLIENT_DIR) && npm run dev

build-client: ## Build client for production
	@echo "$(BLUE)Building client for production...$(NC)"
	@cd $(CLIENT_DIR) && npm run build
	@echo "$(GREEN)✓ Client built to $(CLIENT_DIR)/dist$(NC)"

preview: build-client ## Preview production build
	@echo "$(BLUE)Starting production preview...$(NC)"
	@cd $(CLIENT_DIR) && npm run preview

##@ Development Workflow

all: build publish generate ## Build and publish server, then generate bindings
	@echo "$(GREEN)✓ All build steps complete$(NC)"

update: publish-clean generate ## Update module with clean state and regenerate bindings
	@echo "$(GREEN)✓ Module updated$(NC)"

rebuild: clean all ## Clean and rebuild everything
	@echo "$(GREEN)✓ Rebuild complete$(NC)"

watch-server: ## Watch server changes and auto-rebuild (requires entr)
	@echo "$(BLUE)Watching server files for changes...$(NC)"
	@if command -v entr >/dev/null 2>&1; then \
		find $(SERVER_DIR)/src -name "*.cs" | entr -r make publish; \
	else \
		echo "$(RED)✗ 'entr' is not installed. Install with: brew install entr$(NC)"; \
		exit 1; \
	fi

##@ Testing & Debugging

test-connection: ## Test connection to SpacetimeDB
	@echo "$(BLUE)Testing SpacetimeDB connection...$(NC)"
	@curl -f http://localhost:3000 >/dev/null 2>&1 && \
		echo "$(GREEN)✓ SpacetimeDB is accessible at localhost:3000$(NC)" || \
		echo "$(RED)✗ Cannot connect to SpacetimeDB at localhost:3000$(NC)\n$(YELLOW)  Make sure SpacetimeDB is running: make start-db$(NC)"

list-modules: ## List all published modules
	@echo "$(BLUE)Published modules:$(NC)"
	@spacetime list || echo "$(YELLOW)No modules found or SpacetimeDB not running$(NC)"

describe: ## Describe the module schema
	@echo "$(BLUE)Module schema for: $(MODULE_NAME)$(NC)"
	@spacetime describe $(MODULE_NAME)

sql: ## Open SQL console for the module
	@echo "$(BLUE)Opening SQL console for: $(MODULE_NAME)$(NC)"
	@spacetime sql $(MODULE_NAME)

##@ Cleanup

clean: ## Clean generated files and build artifacts
	@echo "$(BLUE)Cleaning generated files...$(NC)"
	@rm -rf $(BINDINGS_DIR)
	@rm -rf $(CLIENT_DIR)/dist
	@rm -rf $(CLIENT_DIR)/node_modules
	@echo "$(GREEN)✓ Cleaned$(NC)"

clean-db: ## Clean database (removes all data)
	@echo "$(BLUE)Cleaning database...$(NC)"
	@rm -rf ~/.spacetime/data
	@echo "$(GREEN)✓ Database cleaned$(NC)"

reset: clean delete-module clean-db ## Full reset (delete everything)
	@echo "$(RED)========================================$(NC)"
	@echo "$(RED)Full reset complete!$(NC)"
	@echo "$(RED)========================================$(NC)"
	@echo ""
	@echo "$(BLUE)To start fresh, run:$(NC)"
	@echo "  $(GREEN)make setup$(NC)"

##@ Quick Start

quickstart: ## Quick start guide
	@echo "$(GREEN)========================================$(NC)"
	@echo "$(GREEN)SpacetimeDB Checkers - Quick Start$(NC)"
	@echo "$(GREEN)========================================$(NC)"
	@echo ""
	@echo "$(BLUE)First time setup:$(NC)"
	@echo "  $(GREEN)make setup$(NC)          - Complete project setup"
	@echo ""
	@echo "$(BLUE)Start the application:$(NC)"
	@echo "  Terminal 1: $(GREEN)make start-db$(NC)  - Start SpacetimeDB (keep running)"
	@echo "  Terminal 2: $(GREEN)make dev$(NC)       - Start React dev server"
	@echo ""
	@echo "$(BLUE)Development workflow:$(NC)"
	@echo "  $(GREEN)make update$(NC)        - Update module after C# changes"
	@echo "  $(GREEN)make logs$(NC)          - View module logs"
	@echo "  $(GREEN)make status$(NC)        - Check if SpacetimeDB is running"
	@echo ""
	@echo "$(BLUE)Troubleshooting:$(NC)"
	@echo "  $(GREEN)make test-connection$(NC) - Test SpacetimeDB connection"
	@echo "  $(GREEN)make list-modules$(NC)    - List published modules"
	@echo "  $(GREEN)make reset$(NC)           - Full reset (deletes everything)"
	@echo ""
	@echo "$(BLUE)For more commands:$(NC)"
	@echo "  $(GREEN)make help$(NC)          - Show all available commands"
	@echo ""

##@ Project Info

info: ## Show project information
	@echo "$(BLUE)Project Information:$(NC)"
	@echo "  Module Name:    $(MODULE_NAME)"
	@echo "  Server Dir:     $(SERVER_DIR)"
	@echo "  Client Dir:     $(CLIENT_DIR)"
	@echo "  Bindings Dir:   $(BINDINGS_DIR)"
	@echo ""
	@echo "$(BLUE)SpacetimeDB:$(NC)"
	@command -v spacetime >/dev/null 2>&1 && spacetime version || echo "  $(RED)Not installed$(NC)"
	@echo ""
	@echo "$(BLUE)Node.js:$(NC)"
	@node --version
	@echo ""
	@echo "$(BLUE)npm:$(NC)"
	@npm --version

version: ## Show version information
	@echo "$(BLUE)SpacetimeDB Checkers v0.1.0$(NC)"
