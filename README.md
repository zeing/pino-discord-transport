# @zeing/pino-discord-transport

[![npm version](https://img.shields.io/npm/v/@zeing/pino-discord-transport.svg)](https://www.npmjs.com/package/@zeing/pino-discord-transport)
![runtime support](https://img.shields.io/badge/runtime-Node.js%20%7C%20Bun-black)
![NPM Downloads](https://img.shields.io/npm/dm/@zeing/pino-discord-transport)

> A Pino transport that sends logs directly to a Discord webhook.

Lightweight alternative inspired by existing Discord transports — ships as pre-built ESM with TypeScript declarations for Node.js and Bun.

## ✨ Features

- 🚀 Fast and lightweight — uses native `fetch` (no `discord.js` required)
- 📦 Pre-built ESM (`dist/index.js`) with bundled TypeScript types (`dist/index.d.ts`)
- 🔌 Native Pino v7+ transport
- 🧵 Supports Discord `threadId`
- 🧹 Optional field exclusion
- 📎 Automatically attaches long error stacks (`> 4000` chars) as `error.txt`

## 📦 Installation

```bash
bun add @zeing/pino-discord-transport
# or
npm install @zeing/pino-discord-transport
# or
pnpm add @zeing/pino-discord-transport
# or
yarn add @zeing/pino-discord-transport
```

### Peer Dependency

Requires `pino` (`>=7.0.0`):

```bash
npm install pino
```

## 🚀 Basic Usage

```ts
import pino from "pino";

const logger = pino({
  transport: {
    targets: [
      {
        level: "warn",
        target: "@zeing/pino-discord-transport",
        options: {
          webhookURL: "YOUR_DISCORD_WEBHOOK_URL",
          threadId: "THREAD_ID", // optional
          excludeFields: ["pid", "hostname"], // optional
        },
      },
    ],
  },
});

logger.warn("This will be sent to Discord");
logger.error({ err, userId }, "This will be sent to Discord");
```

## ⚙️ Options

| Option          | Type       | Required | Description                               |
| --------------- | ---------- | -------- | ----------------------------------------- |
| `webhookURL`    | `string`   | ✅ Yes   | Discord webhook URL                       |
| `threadId`      | `string`   | ❌ No    | Send message to a specific Discord thread |
| `excludeFields` | `string[]` | ❌ No    | Fields to remove from log payload         |

## 📝 Log Level Behavior

Only logs at or above the configured `level` will be sent.

Example:

```ts
level: "warn";
```

Will send:

- `warn`
- `error`
- `fatal`

Will NOT send:

- `info`
- `debug`
- `trace`

## 🧵 Thread Support

If your webhook belongs to a forum or thread-enabled channel:

```ts
threadId: "123456789012345678";
```

Logs will be posted inside that thread.

## 🖥️ Compatibility

- **Module format**: ESM (`"type": "module"`, pre-built to `dist/index.js` with `dist/index.d.ts`)
- **Node.js**: Node.js 18+
- **Bun**: Bun v1.0+
- **Pino**: v7+

## 🛠️ Development

```bash
bun install
bun run build       # Bundle ESM output to dist/ and emit .d.ts
bun test            # Run tests
bun run typecheck   # Type-check with tsc
bun run lint        # Lint with oxlint
bun run format      # Format with oxfmt
```
