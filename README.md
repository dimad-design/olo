# Olo

Olo is a voice tutor for children aged 7 to 10 at German primary schools. The child takes a photo of their homework and asks Olo out loud. Olo explains what the task asks and guides the child with questions. **Olo does not give the answer** until the child has tried several times; this is the core rule of the product.

Olo talks in the child's language and keeps German for the homework itself, so a child who is still learning German can follow. A German-only mode serves children who speak only German.

- Production: https://hey-olo.vercel.app
- Started at the Cursor x Sandbox hackathon, Stuttgart, 7 November 2026.

## How it works for the child

A mobile web page: no install, no account, no memory between lessons.

| Language switch | Olo speaks | German | English |
|---|---|---|---|
| US/DE (default) | English | only words and lines from the worksheet | language of the talk |
| RU/DE | Russian | only words and lines from the worksheet | — |
| DE | German only, never translates | language of the talk | only in English lessons |

Lesson modes:

- **Olo nearby** (`nearby`, default). Olo says briefly what the photo shows and then waits. The child works on paper and asks when they need help; Olo answers only that question and hands the work back.
- **Lesson** (`?mode=lesson`). Olo leads through the worksheet item by item.

For every item Olo climbs a hint ladder: understanding the task, what the child remembers from class, a smaller step, an example on other data, a tool (textbook, number line), and only then solving it together.

## Architecture

```
Phone (React, Vite)
  ├─ HTTPS → Vercel: static page + POST /api/token → LiveKit token (mode and language as attributes)
  ├─ WebRTC audio ⇄ LiveKit Cloud ⇄ agent (Node.js, LiveKit Agents)
  │                                   ⇄ ElevenLabs STT → DeepSeek → ElevenLabs TTS
  └─ Photo: LiveKit byte stream (topic "images") → agent → LLM context
```

Speech runs as STT → LLM → TTS rather than a speech-to-speech model: the text is visible at every step, the voice can be chosen, and photos work in Node.js. Tries are counted in code, not by the model: each reply starts with a hidden label that the agent cuts off before speaking and feeds to a try counter, which tells the model when solving together is allowed.

There is no database. Photos live only in the session's context.

| Part | Path | Role |
|---|---|---|
| Web client | `apps/web` | Phone UI, microphone, photo, mascot, language switch |
| Token API (prod) | `apps/web/api/token.js` | Vercel function: one room per lesson, mode and language in the token |
| Token API (local) | `apps/api` | The same endpoint on Express, for `pnpm dev` only |
| Voice agent | `apps/agent` | LiveKit Agents session, tutor rules, photos, try counting, nearby mode |
| Shared code | `packages/shared` | Prompt, try counter, types and constants |

## Stack

- TypeScript, Node.js 26, pnpm workspaces.
- Web: React 19, Vite 8, `livekit-client`, `@livekit/components-react`.
- Agent: `@livekit/agents` 1.12 with the ElevenLabs, OpenAI-compatible (DeepSeek), Google and Silero plugins.
- Models: ElevenLabs Scribe v2 realtime (STT), DeepSeek `deepseek-flash` (LLM, reads photos), Gemini Flash-Lite as a fallback, ElevenLabs TTS.

## Quick start

```bash
pnpm install
cp .env.example .env   # fill in LiveKit, DeepSeek and ElevenLabs keys
pnpm dev               # web :5173, token API :3001, agent
```

Open http://localhost:5173. A phone needs HTTPS, so test phones against a Vercel preview or production.

Before merging: `pnpm typecheck` and `pnpm --filter @tutor/web build`.

## Deployment

A push to `main` is a production deploy:

- **Web and `/api/token`**: Vercel builds `apps/web` from GitHub. Other branches get preview deployments.
- **Agent**: GitHub Actions (`.github/workflows/deploy-agent.yml`) runs `lk agent deploy` to LiveKit Cloud when the agent, shared code or build setup changed.

Keys live only in `.env` (never committed) and in the Vercel and LiveKit secrets.

## Documentation

- [docs/commands.md](docs/commands.md): everyday commands, deployment and troubleshooting.
- [docs/project-overview.md](docs/project-overview.md): project overview for newcomers (Russian).
- [docs/design_doc_ai_tutor.md](docs/design_doc_ai_tutor.md): design decisions and their reasons.
- [docs/child_ui_guidelines.md](docs/child_ui_guidelines.md): UI guidelines for children.
