# wos-plus

This is a tool to assist with playing the game Words on Stream (WoS) and enhance the experience for all players.

A great summary of the tool and objective from [xScarletSagex](https://twitch.tv/xScarletSagex) on Twitch:
this just automates tricks we already use for higher levels and solved the biggest issue where we wish we knew what words we missed

## Development

### Running the Development Server

```bash
npm run dev
```

### Building for Production

```bash
npm run build
```

### Running Tests

```bash
# Run tests in watch mode (for development)
npm test

# Run tests once (for CI/CD)
npm run test:run

# Run tests with UI
npm run test:ui

# Run tests with coverage report
npm run test:coverage
```

See the [tests/README.md](tests/README.md) for more information about writing and running tests.

### Cloudflare Workers Builds

Cloudflare Workers Builds runs `pnpm run build`, then uses `pnpm run deploy` for production and `pnpm run deploy:version` for branch builds. Add `CORS_ALLOWED_ORIGINS` as a secret under the Worker's **Settings → Build → Build variables and secrets** so branch version uploads can pass it to Cloudflare. Use `,` to disable cross-origin access. Configure the CORS Worker secret separately in Production and Preview Base for runtime requests.
