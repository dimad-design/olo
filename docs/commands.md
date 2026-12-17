# Everyday commands

All commands run from the repo root unless noted. Architecture and decisions live in [design_doc_ai_tutor.md](design_doc_ai_tutor.md).

| Where | What runs there |
|---|---|
| Your laptop | `pnpm dev`: web (Vite, :5173), token API (Express, :3001), agent |
| LiveKit Cloud | The agent (`CA_KGy2LsL5DknY`, project `olo-beta`, region `eu-central`), redeployed by GitHub Actions on push to `main` |
| Vercel | Project `olo` (https://hey-olo.vercel.app): web app + `POST /api/token`, redeployed on every push to `main` |
| GitHub | [dimad-design/olo](https://github.com/dimad-design/olo) (private) |

## First-time setup

```bash
brew install livekit-cli           # lk CLI; on this Mac it lives in ~/.local/bin (official release binary)
lk cloud auth                      # sign in, choose the olo-beta project
pnpm install
cp .env.example .env               # then fill in the keys
```

`.env` needs `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `DEEPSEEK_API_KEY` (create it on [platform.deepseek.com](https://platform.deepseek.com/api_keys) and top up the balance) and `ELEVEN_API_KEY`.

The LLM is DeepSeek (`deepseek-flash`) by default. Gemini is the fallback: set `LLM_PROVIDER=gemini` and `GOOGLE_API_KEY` (create it in [Google AI Studio](https://aistudio.google.com/apikey)).

Olo speaks the language on the start page's switch (US/DE, RU/DE, DE). A page that sends none gets `CHILD_LANGUAGE` (`en` by default). With `en` and `ru` the homework words stay German; `de` is German only, with English only for English homework.

"Olo nearby" (design doc 6.10) is the default mode: https://hey-olo.vercel.app opens it. The lesson Olo leads through the worksheet is `?mode=lesson`. The default lives in `DEFAULT_LESSON_MODE` (`packages/shared`, with a copy in `apps/web/api/token.js`).

## Local development

| Task | Command |
|---|---|
| Run everything (web, API, agent) | `pnpm dev` |
| Run only one app | `pnpm dev:web`, `pnpm dev:api`, `pnpm dev:agent` |
| Talk to the **cloud** agent from local UI | `pnpm dev:web` and `pnpm dev:api` in two terminals (no local agent) |
| Typecheck all packages | `pnpm typecheck` |
| Build the web app | `pnpm --filter @tutor/web build` |
| Add a dependency to one app | `pnpm --filter @tutor/agent add <pkg>` (or `@tutor/web`, `@tutor/api`, `@tutor/shared`) |

Open `http://localhost:5173` in the laptop browser and press "Talk to Olo". A phone needs HTTPS, so test phones against the Vercel URL.

The agent does **not** reload on file changes: restart `pnpm dev` (or `pnpm dev:agent`) after editing `apps/agent` or `packages/shared`.

**Run only one agent at a time.** If the local agent and the LiveKit Cloud agent are both running, LiveKit splits sessions between them.

To try agent code by voice without touching prod: `LIVEKIT_AGENT_NAME=olo-dev ELEVEN_MODEL=eleven_v4_turbo pnpm dev`, then open `http://localhost:5173`. The local token API then makes every room ask for the agent `olo-dev` by name; the cloud agent has no name and does not join rooms that ask for a named agent (checked 2026-12-11), so the local agent gets the whole session. Without `ELEVEN_MODEL` the local agent speaks with `eleven_multilingual_v2`, not the cloud's model. Logs to watch: `talk=`, `to=aside`, `overlap`, `false interruption`, `latency`. A phone needs HTTPS: push the branch, and its Vercel preview (not prod) also calls `olo-dev` (`apps/web/api/token.js`, `VERCEL_ENV=preview`, name from `PREVIEW_AGENT_NAME`), so the phone talks to the agent on the laptop.

### GPT-Live prototype (full duplex, local only)

`VOICE_MODE=gpt-live` lets OpenAI GPT-Live 1.1 listen and speak in **lesson mode** (`?mode=lesson`); the nearby mode stays on the cascade. GPT-Live is audio only, so the homework photo and the pedagogy stay with the lesson brain (the cascade's lesson prompt and `LLM_PROVIDER`'s model, DeepSeek by default): GPT-Live delegates every homework turn to it (client delegation), and code counts the tries from the brain's label and sends GPT-Live the lesson state as silent context. Olo's manner, backchannel and interruption rules for GPT-Live are in `apps/agent/src/live-prompt.ts`; the session logic is `apps/agent/src/live.ts`. The voice is an OpenAI voice (`GPT_LIVE_VOICE`, default `cedar`), not Fil.

1. Add `OPENAI_API_KEY` (paid tier) to `.env` yourself. Never set `VOICE_MODE` or the key as cloud secrets.
2. Run the agent under its own name, so prod never gets these sessions:

```bash
LIVEKIT_AGENT_NAME=olo-dev VOICE_MODE=gpt-live pnpm dev
```

3. Open `http://localhost:5173/?mode=lesson` (or the branch's Vercel preview with `?mode=lesson` on a phone).

Logs to listen with: `voice=gpt-live` (session start), `delegation#N heard=… after_child_stop=…`, `delegation#N answered brain_ttft=… brain=… item=… answer=…`, `tries item=… count=…`, `to=aside`, `olo speaking after_child_stop=… after_brain_answer=… over_child=yes` (Olo started over the child: a backchannel or a cut-in), `overlap child started while Olo speaks`, `olo stopped while the child speaks`, `child said:` / `olo said:`, `gpt-live billed +Ns`, and `usage` on shutdown. `GPT_LIVE_VAD_BARGE_IN=true` makes the session cut Olo's audio as soon as the child makes a sound (the model itself may keep talking); by default the model alone decides when to stop.

Open before any child uses it: OpenAI's usage rules for minors, and DSGVO for audio sent to OpenAI.

## Agent on LiveKit Cloud

| Task | Command |
|---|---|
| Deploy a new version | `git push` to `main` (automatic when `apps/agent`, `packages/shared` or the build setup changed), or `lk agent deploy` by hand |
| Redeploy without a code change | GitHub → Actions → Deploy agent → Run workflow, or `gh workflow run deploy-agent.yml` |
| Status (running, CPU, memory) | `lk agent status` |
| Live logs | `lk agent logs` |
| Build logs (when a deploy fails) | `lk agent logs --log-type build` |
| Restart | `lk agent restart` |
| List versions | `lk agent versions` |
| List secret names | `lk agent secrets` |
| Update secrets from `.env` | `lk agent update-secrets --secrets-file .env` (restarts the agent) |
| Update one secret | `lk agent update-secrets --secrets "DEEPSEEK_MODEL=deepseek-flash"` |
| Switch the LLM to Gemini (fallback) | `lk agent update-secrets --secrets "LLM_PROVIDER=gemini"` (`GOOGLE_API_KEY` must be set) |
| Switch the child's language | `lk agent update-secrets --secrets "CHILD_LANGUAGE=ru"` (`en`, `ru` or `de`; only for pages that send no language) |
| Change Olo's voice | `lk agent update-secrets --secrets "ELEVEN_VOICE_ID=<voice id>"` |
| Make the voice calmer or steadier | `lk agent update-secrets --secrets "ELEVEN_SPEED=0.85" --secrets "ELEVEN_STABILITY=0.85"` (defaults 0.9 and 0.8; also `ELEVEN_SIMILARITY`, `ELEVEN_STYLE`) |
| Switch the TTS model | `lk agent update-secrets --secrets "ELEVEN_MODEL=eleven_flash_v2_5"` (default `eleven_multilingual_v2`; Flash is faster but mixes up Russian and German) |

Voice settings in the ElevenLabs app (model, speed, stability, similarity, style) are not tied to the voice ID: the agent sends its own with every request. To make the agent sound like the app, copy the sliders into these secrets.

Notes:
- The workflow is `.github/workflows/deploy-agent.yml`. It signs in with the repository secrets `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`; if you rotate the LiveKit keys, update those secrets too (`gh secret set LIVEKIT_API_SECRET`).
- A deploy never changes the agent's secrets (DeepSeek, ElevenLabs keys); use `update-secrets` for those.
- A manual `lk agent deploy` uploads your **working directory**, including uncommitted changes. Commit first so the deployed version matches git.
- The build runs on LiveKit's servers from the root `Dockerfile` and takes about 2–4 minutes. `.env` is never uploaded with the code; secrets are separate.
- LiveKit injects `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` itself; `update-secrets` skips them.
- Rollback (`lk agent rollback --version <v>`) needs a paid plan. On the free plan, check out the old commit and `lk agent deploy` instead.
- The free plan has cold starts: open the app once a few minutes before a demo.
- The agent exits on start if the chosen provider's key is missing. Before deploying a version where DeepSeek is the default, run `lk agent update-secrets --secrets-file .env` with `DEEPSEEK_API_KEY` filled in.

## Web app on Vercel

| Task | How |
|---|---|
| Deploy | `git push` to `main` (automatic); other branches get preview deployments |
| Deploy by hand | Vercel dashboard → project `olo` → Deployments → Redeploy (builds from GitHub) |
| Change LiveKit keys | `npx vercel env add LIVEKIT_API_SECRET production --force` (or the dashboard → Settings → Environment Variables), then redeploy |
| See function logs (token errors) | Vercel dashboard → project `olo` → Logs |

Project settings: team `dd-co`, Root Directory `apps/web`, Node 26.x; install and build commands come from `apps/web/vercel.json`. Domains: `hey-olo.vercel.app` (main) and `olo-khaki.vercel.app`; other `*.vercel.app` addresses of the project sit behind Vercel Authentication. The repo root is linked to the project through `.vercel/` (not committed).

Do not run `vercel deploy` from the repo root: the CLI does not skip `.env`, there is no `.vercelignore`, and the upload would carry the local `.env` with it. Deploy from GitHub (push or redeploy in the dashboard) instead.

## Before a demo

```bash
lk agent status                    # Running, 1/1 replicas
```

Check the DeepSeek balance on [platform.deepseek.com](https://platform.deepseek.com/usage): DeepSeek is pay-as-you-go, and every reply (greeting, each answer, each photo) is one request. A full CUJ-1 run takes about 8–10.

If you fall back to Gemini, mind its quota: the free tier allows 20 requests a day per model. Rehearse on the backup model (`GEMINI_MODEL=gemini-3.1-flash-lite`) and switch back to `gemini-3.5-flash-lite` only for the demo itself.

1. Stop any local agent (`pnpm dev` / `pnpm dev:agent`).
2. Open the Vercel URL on the phone once to warm up the agent.
3. Keep `lk agent logs` open on the laptop.
4. Fallback if the cloud agent misbehaves: take it offline, then run `pnpm dev:agent` locally. The Vercel frontend works with either agent. `lk` has no pause command, so either look for a pause/scale option for the agent in the LiveKit Cloud dashboard, or `lk agent delete` and later recreate it with `lk agent create --secrets-file .env` (this writes a new agent ID to `livekit.toml`; commit it).

## Troubleshooting

| Symptom | Where to look | Usual fix |
|---|---|---|
| Start button shows an error | Vercel logs | LiveKit env vars missing or wrong in Vercel |
| Connected, tutor silent or keeps saying "Sorry, can you say that again?" | `lk agent logs` (or local terminal), look for `Tutor llm_error` / `stt_error` | DeepSeek/Gemini/ElevenLabs error: fix the key or switch the model, `update-secrets`. After 4 failures in a row from one provider the session closes, the agent deletes the room, and the page returns to the start screen on its own |
| `Missing DEEPSEEK_API_KEY and ELEVEN_API_KEY` (or `GOOGLE_API_KEY`) | agent logs | Add the keys to `.env` / secrets. The LLM key needed depends on `LLM_PROVIDER` |
| `Unknown LLM_PROVIDER` | agent logs | Set `LLM_PROVIDER` to `deepseek` or `gemini` |
| DeepSeek `401` | agent logs | Wrong or revoked `DEEPSEEK_API_KEY`: create a new one and `update-secrets` |
| DeepSeek `402 Insufficient Balance` | agent logs | Top up on [platform.deepseek.com](https://platform.deepseek.com/top_up), or switch to Gemini (`LLM_PROVIDER=gemini`) |
| Olo ignores the photo or invents the exercise (DeepSeek) | agent logs | Keep `DEEPSEEK_MODEL=deepseek-flash`; other DeepSeek models don't read images |
| Replies take many seconds (DeepSeek) | agent logs, `latency llm_ttft=` | Keep `DEEPSEEK_THINKING=disabled` |
| Gemini `403 SERVICE_DISABLED` / `API_KEY_SERVICE_BLOCKED` | agent logs | Use a key from Google AI Studio |
| Gemini `404 ... no longer available` or `503 high demand` | agent logs | Change `GEMINI_MODEL` (and `GEMINI_THINKING_LEVEL=LOW` if the model rejects `MINIMAL`) |
| Replies take many seconds (Gemini) | agent logs, timestamps | Keep `GEMINI_THINKING_LEVEL=MINIMAL` with `gemini-3.5-flash-lite` |
| Gemini `429` quota exceeded | agent logs | The free tier allows 20 requests a day per model. Switch `GEMINI_MODEL` to one with quota left (`gemini-3.1-flash-lite` is the backup) and run `lk agent update-secrets --secrets-file .env` |
| Olo sounds different, or which voice model is live? | agent logs: `tts_model=`, `tts_voice=`, `tts_stability=` on each session's first line (`lk agent secrets` shows names only, no values) | Set `ELEVEN_MODEL` / `ELEVEN_VOICE_ID` / `ELEVEN_STABILITY` and `update-secrets`. Without them the code falls back to `eleven_multilingual_v2` and the plugin's voice |
| Tutor answers speech not meant for him, or stays silent on a real question | agent logs: `to=aside: reply dropped` marks a reply Olo kept silent on | Tune the "aside" rules in `packages/shared/src/prompt.ts` and rerun `node research/olo-nearby-test/aside-test.mjs olo-beta 4 out.md ru` (and `de`). A headset still helps in noisy rooms |
| Tutor stops mid-word on noise, or does not stop when the child cuts in | agent logs: `overlap interruption|backchannel`, `false interruption resumed=` | Interruption is `mode: 'adaptive'` (LiveKit Cloud only, free). Locally without Cloud credentials it falls back to VAD |
| Nearby mode: "Ask Olo" does nothing, Olo never listens | agent logs: `mode=nearby`, `talk=open reason=button` | `mode=lesson` instead: the URL has `?mode=lesson`. No `talk=` lines: the agent runs code older than the nearby mode, redeploy it |
| Nearby mode: Olo answers half a question, or stops listening too soon | agent logs: `talk=closed reason=…`, `latency eou=` | `NEARBY_END_OF_TURN_MS` (end of turn, 1.5 s) in `apps/agent/src/agent.ts`, `TALK_SILENCE_MS` (15 s) in `apps/agent/src/talk.ts` |
| `lk agent deploy` build fails | `lk agent logs --log-type build` | Check `pnpm-lock.yaml` is committed and up to date (`pnpm install`) |

Check a key directly:

```bash
set -a; source .env; set +a
# DeepSeek: lists models if the key works
curl -s https://api.deepseek.com/models -H "Authorization: Bearer $DEEPSEEK_API_KEY" | head -5
# Gemini
curl -s "https://generativelanguage.googleapis.com/v1beta/models/$GEMINI_MODEL?key=$GOOGLE_API_KEY" | head -5
```

## Privacy switch

Session recording (audio + transcripts uploaded to LiveKit Cloud) is on for debugging. Before any real child uses the app:

```bash
# set RECORD_SESSIONS=false in .env, then
lk agent update-secrets --secrets-file .env
```
