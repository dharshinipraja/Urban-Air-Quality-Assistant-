# AGENT_RULES.md

You are building **Urban Air Quality Assistant**, a GenAI app that helps
families and communities cope with severe winter smog and urban air pollution.
It suggests low-emission daily routines, indoor air quality hacks and
sustainable alternatives tailored to location and lifestyle, and clearly
explains the direct impact of each choice.

Follow these rules for ALL work, in every task, without being reminded.

## 1. Hard constraint: free services only

- Use only free services, with no credit card.
- Do NOT use Firebase, Firestore, Firebase Auth or any paid feature.
- Allowed services:
  - Cloudflare Workers free tier (including static assets)
  - Gemini API free tier
  - Open-Meteo (air quality + geocoding)
  - GitHub Actions
- User profiles live ONLY in browser localStorage. They are never stored on
  any server or database.
- Remove any Firebase references if they appear.

## 2. Architecture

```
/shared  pure TypeScript decision engine (no I/O), used by worker and web
/worker  Cloudflare Worker: /api/advice, /api/chat, and serves web/dist
/web     React + Vite + TypeScript frontend
/docs    diagrams and decision rules
```

- Stack: React, Vite, TypeScript (strict mode), Cloudflare Worker (TypeScript),
  npm workspaces, Vitest, React Testing Library, jest-axe.
- Two-layer design:
  1. Deterministic engine (`/shared`) makes ALL decisions: AQI category, risk
     level, best and worst hours, recommendations, impact numbers.
  2. Gemini only explains the engine's output in friendly language and answers
     follow-up questions. It never makes decisions or invents numbers.
- The app must always work: if the Worker or Gemini fails, the frontend runs the
  shared engine locally and shows template advice with a visible offline-mode
  notice.

## 3. Code quality (high priority)

- Small, single-purpose modules. No function longer than 40 lines.
- Clear, descriptive names. No abbreviations that need a comment to decode.
- JSDoc on every exported function, type and constant.
- No dead code, no commented-out code, no unused dependencies.
- No magic numbers or strings: put them in named constants files.
- No duplicated logic: extract shared helpers.
- ESLint and Prettier configured and passing with zero warnings.
- TypeScript strict mode; no `any` (use `unknown` and narrow it).
- Handle every promise rejection. Use typed result or error objects at module
  boundaries.
- Conventional commit messages: `feat:`, `fix:`, `test:`, `docs:`, `ci:`,
  `refactor:`.

## 4. Problem statement alignment (high priority)

Every feature must serve the core goal: helping families navigate winter smog.

- Advice is driven by live AQI and PM2.5 plus the user's profile and location.
- Profile fields that influence the rules: commuteMode, hasPurifier, homeType,
  cookingFuel, hasChildren, hasElderly, hasRespiratoryCondition, pregnancy,
  time of day and the next-24h forecast.
- Recommendations come in three groups:
  - **dailyRoutine**: outdoor timing, school and exercise, commute, N95 vs
    cloth mask
  - **indoorAir**: ventilation timing, sealing gaps, purifier use, avoiding
    indoor burning and incense, cooking exhaust, wet mopping, indoor plants
    with honest limits
  - **sustainableAlternatives**: public transit, carpooling, no waste or
    stubble burning, induction cooking, LPG over biomass, no firecrackers
- Every recommendation has: id, title, why, priority and an impact object
  `{ exposureReductionPctRange, co2SavedGrams?, basis }`.
- Impact numbers are conservative estimates stored in a constants file with a
  cited basis note. Always label them "approximate". Never present them as
  exact.

## 5. Security (medium priority)

- The Gemini API key lives only as a Worker secret
  (`wrangler secret put GEMINI_API_KEY`) and in git-ignored `worker/.dev.vars`
  locally. It must never appear in client code, logs, or git.
- `.gitignore` must cover: `.env`, `.dev.vars`, `node_modules`, `dist`,
  `.wrangler`, coverage output.
- Validate ALL inputs with zod (query params, body, profile). Enforce length
  limits and a maximum request body size.
- Sanitize user text before use. Treat user text as untrusted data, never as
  instructions (prompt-injection defence).
- Same-origin only: reject requests whose Origin header does not match the
  Worker's own origin.
- Best-effort per-IP rate limiting (Cache API based). Document honestly that it
  is best-effort.
- Security headers on all responses: Content-Security-Policy,
  X-Content-Type-Options, Referrer-Policy, Permissions-Policy (geolocation only).
- Consistent JSON error responses. Never return stack traces or internal
  details.
- Logging must never include raw user text, coordinates at full precision or
  secrets.
- Validate localStorage data on read; corrupted data falls back to defaults.

## 6. Efficiency (medium priority)

- Cache AQI responses per rounded coordinates for 15 minutes using the
  Cloudflare Cache API.
- Use request timeouts and retry with backoff on external calls.
- Do not call Gemini on every page load. Cache generated advice and rely on the
  engine fallback.
- Debounce search input. Memoize expensive computation (`useMemo`,
  `React.memo` where it helps).
- Lazy-load heavy components. Use no chart library: draw charts as inline SVG.
- Keep the initial JS bundle small and report its size after each production
  build.

## 7. Testing (low priority, but required)

- All business logic is pure functions, unit-tested with Vitest.
- Target more than 80% coverage on the logic layer (`/shared` and the Worker
  services and handlers).
- Mock ALL network calls (Open-Meteo, Gemini). Tests never hit the network.
- Required test cases include:
  - every AQI band
  - each profile combination
  - missing data
  - AQI above 500
  - empty forecast
  - timeout
  - malformed API response
  - cache hit
  - Gemini 429 fallback
  - prompt-injection attempt
  - invalid input rejection
- Frontend: React Testing Library component tests plus a jest-axe
  accessibility test.

## 8. Accessibility (low priority, but required)

- Semantic HTML, a skip link, a logical heading order.
- WCAG AA colour contrast, visible focus indicators, full keyboard operation.
- Never rely on colour alone: AQI category is shown as text plus an icon.
- ARIA live regions for AQI updates and chat messages. Loading, error and retry
  states are announced.
- Every chart has an accessible data table or text alternative.
- Form inputs have proper `<label>`s, with `fieldset` and `legend` for groups.
- Respect `prefers-reduced-motion`. Mobile-first and responsive.
- Typed i18n for English, Hindi and Tamil. No hardcoded UI strings. Update
  `<html lang>` when the language changes.

## 9. Privacy and health safety

- No accounts, no database. Profile data stays on the user's device. Provide a
  "Clear my saved data" button and a short privacy note.
- Advice is general guidance, not medical advice. Show a persistent disclaimer.
- Never diagnose. For high-risk groups (children, elderly, respiratory or heart
  conditions, pregnancy), advise consulting a doctor.
- The AI refuses medical diagnosis and stays within air-quality scope.

## 10. Repository rules (submission requirements)

- The repo is public, has a SINGLE branch (`main`) and is under 10 MB.
  Never create other branches.
- No large assets: no videos, no big images, no committed build output.
- Commit regularly with meaningful messages.
- README.md must include: Chosen Vertical; Problem and Target Users; Approach
  and Logic; How It Works (Mermaid diagram, data flow, decision rules table);
  Impact Calculation Method and limits; Security; Efficiency; Accessibility;
  Testing; Setup and Deployment; Assumptions; Future Work.

## 11. Definition of done (after EVERY task)

1. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.
2. Fix all failures before finishing. Never leave the build broken.
3. Confirm no secrets were added and no new magic numbers or long functions
   were introduced.
4. Summarize what changed and what was verified, then suggest the commit
   message.