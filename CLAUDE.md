# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is the Playwright MCP (Model Context Protocol) server, a browser automation tool that enables LLMs to interact with web pages through structured accessibility snapshots. It's a TypeScript project built on Playwright that provides MCP tools for browser automation without requiring visual models.

## Development Commands

### Building
- `npm run build` - Compile TypeScript to JavaScript (outputs to `lib/`)
- `npm run watch` - Continuous TypeScript compilation during development
- `npm run clean` - Remove built files

### Testing
- `npm test` - Run all Playwright tests
- `npm run ctest` - Run tests in Chrome only
- `npm run ftest` - Run tests in Firefox only
- `npm run wtest` - Run tests in WebKit only

### Code Quality
- `npm run lint` - Run ESLint, TypeScript checks, update README, and check dependencies
- `npm run lint-fix` - Auto-fix ESLint issues
- `npm run check-deps` - Verify dependencies are properly managed

### Publishing
- `npm run npm-publish` - Clean, build, test, and publish to npm

### Running Server
- `npm run run-server` - Start the browser server directly

## Architecture

### Core Structure
- **`src/`** - TypeScript source code
  - **`mcp/`** - MCP protocol implementation (generic, no Playwright dependencies)
    - `server.ts` - Main MCP server implementation
    - `transport.ts` - Transport layer abstractions
    - `proxyBackend.ts` - Proxy backend for browser connections
  - **`tools/`** - Individual browser automation tools
    - Each file implements specific browser operations (click, navigate, snapshot, etc.)
  - **`extension/`** - Browser extension support for CDP relay
  - **`loopTools/`** - Tools for automated testing loops
  - **`browserServerBackend.ts`** - Main backend connecting MCP to Playwright
  - **`browserContextFactory.ts`** - Factory for creating browser contexts
  - **`context.ts`** - Browser context management

### Key Patterns
- Tools are modular and defined in `src/tools/` with a common interface
- Browser contexts can be persistent (default) or isolated
- Supports multiple browsers (Chrome, Firefox, WebKit, Edge)
- Can run headed or headless, with configurable viewport and device emulation
- Supports both STDIO and HTTP/SSE transports for MCP communication

### Testing
- Tests use Playwright Test framework with custom fixtures in `tests/fixtures.ts`
- Tests can run against different browsers via project configuration
- Test server available in `tests/testserver/` for integration testing

## Dependencies Management
- Each directory has a `DEPS.list` file tracking allowed dependencies
- Use `npm run check-deps` to verify dependency constraints
- Core MCP utilities should remain independent of Playwright

## Configuration
- TypeScript config in `tsconfig.json` (targets ESNext, strict mode)
- ESLint config in `eslint.config.mjs` with custom rules for code style
- Playwright test config in `playwright.config.ts`