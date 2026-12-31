# Jetpack Cat

A bilingual (**English & සිංහල**) personal AI chat web app powered by **Google Gemini** and **Groq** with smart automatic failover, zero-login Bring Your Own Key (BYOK) support, and a warm tactile interface.

Live app: https://jetpack-cat.vercel.app

## Features

- **Dual Free AI Routing & Failover** — Switch between **Smart Auto** (routes quick chats to Groq and harder prompts to Gemini), **Main · Gemini**, and **Backup · Groq** in Settings. Rate-limited keys automatically enter a 60-second per-scope cooldown while requests fail over cleanly to the other provider.
- **No-Login Personal API Keys (BYOK)** — Visitors can chat immediately using shared server keys (or Preview mode if none are configured), or paste their own free Gemini / Groq keys directly in **Settings → Free API Keys**. Keys are validated with a zero-token ping and stored in an **AES-256-GCM encrypted `HttpOnly` browser cookie** (`jetpack_cat_keys`, 90-day expiry).
- **English & Sinhala Support** — Built-in `Auto`, `English`, and `සිංහල` reply modes, `Noto Sans Sinhala` typography, and browser speech-to-text (`Mic`) voice typing.
- **Chats Sidebar & Web Search Shortcut** — Conversations persist privately in `localStorage` with instant search, rename, delete, Markdown export, `Ctrl+K` new chat shortcut, and an animated **Search web** topic card sitting right above the AI mode bar.
- **Reply Personas & Optional Routing Trace** — Choose between `Friendly`, `Deep Think`, `Code Helper`, and `Short & Crisp`. Toggle **Show model details in chat** to inspect which provider, model, key source (`Your Key` / `Shared Key`), latency, and token count produced each reply.
- **Tactile UI & Sleep Mode** — Responsive desktop and mobile layout, `Sleep Mode` ambient dimming, `prefers-reduced-motion`-safe spring animations, and a tap-to-meow interactive Jetpack Cat avatar (triggers only on direct tap or the Settings `Test` button, never automatically on message replies).

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **AI SDK:** Vercel AI SDK v7 (`ai`, `@ai-sdk/react`, `@ai-sdk/google`, `@ai-sdk/groq`)
- **UI & Motion:** Tailwind CSS v4, shadcn/ui (`@base-ui/react`), `lucide-react`, `motion`, `shiki`
- **Validation & Security:** `zod`, Node `node:crypto` (`aes-256-gcm`)

## Prerequisites

- **Node.js** 20+ and **npm**
- *(Optional)* Free API keys from [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) and/or [Groq](https://console.groq.com/keys)

## Quick Start

```bash
git clone https://github.com/Poornitha-Yasas/jetpack-cat.git
cd jetpack-cat
npm install
cp .env.example .env.local
```

Generate an encryption key for personal API key cookies and add it (along with your free Gemini / Groq keys) to `.env.local`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000. Without API keys configured, the app still runs in **Preview mode**.

## Configuration

All environment variables are read server-side from `.env.local` (or your hosting provider's environment settings). Never commit real keys or put them in `.env.example`.

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | No | — | Google AI Studio API key used for **Main · Gemini** shared requests. |
| `GROQ_API_KEY` | No | — | Groq API key used for **Backup · Groq** shared requests. |
| `APP_ENCRYPTION_KEY` | No | — | Secret (min 32 chars; 32-byte base64 or 64-char hex recommended) used to AES-256-GCM encrypt users' personal API key cookies. Required to save keys in **Settings → Free API Keys**. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Optional model ID override for Gemini requests. |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | Optional model ID override for Groq requests. |

## API Endpoints

| Method & Path | Description |
| :--- | :--- |
| `POST /api/chat` | Streams AI chat responses via Vercel AI SDK UI message streams using the active mode, persona, language, and failover settings. Uses a user's encrypted cookie key first, then falls back to shared server keys or Preview mode. |
| `GET /api/providers` | Returns live configuration, key source (`personal`, `shared`, or `none`), masked personal key hint, cooldown state, and encryption readiness for Gemini and Groq. |
| `PUT /api/keys` | Validates a user-supplied Gemini or Groq key with a lightweight zero-token request, then stores it in the encrypted `HttpOnly` cookie. |
| `DELETE /api/keys` | Removes a saved personal provider key from the encrypted cookie (clears the cookie when empty). |

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Next.js development server. |
| `npm run build` | Create an optimized production build. |
| `npm run start` | Serve the production build locally. |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`). |
| `npm run lint` | Run ESLint across the repository. |
| `npm run format` | Format TypeScript and TSX files with Prettier. |

## Project Structure

```text
.
├── app/
│   ├── api/
│   │   ├── chat/route.ts         # Streaming chat endpoint & failover orchestrator
│   │   ├── keys/route.ts         # Personal API key validation & cookie storage
│   │   └── providers/route.ts    # Provider status & key-source metadata
│   ├── globals.css               # Theme tokens, animations, Sleep Mode & scrollbars
│   ├── icon.svg                  # Custom geometric Jetpack Cat favicon
│   ├── layout.tsx                # Fonts (including Noto Sans Sinhala) & metadata
│   └── page.tsx                  # Main entry rendering JetpackCatWorkspace
├── components/
│   └── cat/
│       ├── cat-avatar.tsx        # Circular Jetpack Cat portrait button
│       ├── cat-composer.tsx      # Prompt input, Sleep toggle, Mic dictation & send/stop
│       ├── cat-header.tsx        # Top bar with branding, live clock, status & Settings
│       ├── cat-messages.tsx      # Welcome stage, message stream & optional routing trace
│       ├── companion-panel.tsx   # Chats sidebar / mobile drawer with mode bar
│       ├── jetpack-cat-workspace.tsx # Client state, chat sessions & persistence
│       ├── message-markdown.tsx  # Markdown & syntax-highlighted code renderer
│       ├── search-pill.tsx       # Animated "Search web" topic card inside Chats panel
│       └── settings-dialog.tsx   # 3-tab Settings modal (AI Brain, Style & Language, Free API Keys)
├── lib/
│   ├── ai/
│   │   ├── config.ts             # Modes, personas, languages, types & topic extraction
│   │   └── router.ts             # Provider config, scoped cooldowns & failover chain
│   ├── crypto/
│   │   └── keys.ts               # AES-256-GCM encryption, decryption, masking & scope hash
│   ├── keys/
│   │   └── cookie-store.ts       # Encrypted HttpOnly cookie read/encode helpers
│   ├── sound/
│   │   └── cat-voice.ts          # Tap-only meow audio helper
│   ├── storage/
│   │   └── conversations.ts      # localStorage threads, prefs & Markdown export
│   ├── highlighter.tsx           # Shiki syntax highlighter wrapper
│   └── utils.ts                  # Tailwind class name merge helper
├── public/
│   ├── favicon.svg               # Static SVG favicon copy
│   ├── jetpack-cat-avatar-v2.jpg # Circular avatar artwork
│   ├── jetpack-cat-hero.jpg      # Welcome stage hovering hero artwork
│   └── sounds/
│       └── jetpack-cat-meow.mp3  # Interactive cat voice line
├── .env.example                  # Blank environment variable template
├── next.config.ts                # Next.js configuration
└── package.json                  # Dependencies and npm scripts
```

## Deployment

Jetpack Cat deploys cleanly to **Vercel**. Connect this repository, add your optional environment variables (`GOOGLE_GENERATIVE_AI_API_KEY`, `GROQ_API_KEY`, `APP_ENCRYPTION_KEY`) in **Settings → Environment Variables**, and deploy. Every push to `main` triggers an automatic production build.
