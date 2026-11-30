# Urban Air Quality Assistant

Urban Air is a privacy-first air-quality companion for families navigating winter smog. It converts current modelled PM2.5 and household context into low-emission routines, indoor air steps, and sustainable alternatives with transparent, qualitative impact explanations.

## Chosen vertical

Climate resilience and community health: practical support for households exposed to severe urban air pollution.

## Problem and target users

Families need understandable, location-specific ways to reduce exposure during polluted days, especially when children, older adults, or people with heart or lung conditions are at home. Urban Air combines air-quality model data with household preferences to suggest practical steps. It is designed for households in Indian cities and towns; it does not diagnose illness or replace local public-health advice.

## Approach and logic

The app uses a deterministic TypeScript decision engine so the same modelled AQI and household profile produce the same recommendations. Current modelled PM2.5 is mapped to the 2024 U.S. EPA breakpoints, then combined with optional commute, cooking, purifier, and household-risk preferences. Advice is grouped into daily routine, indoor air, and sustainable alternatives. Gemini 3.8 Flash powers follow-up questions in the chat panel, while localized local guidance provides a reliable fallback when Gemini is unavailable.

## How it works

```mermaid
flowchart LR
  P[Household profile in browser] --> W[React web app]
  L[Optional device location] --> W
  W -->|same-origin request| A[Cloudflare Worker]
  A --> O[Open-Meteo air-quality API]
  O --> D[Deterministic decision engine]
  P --> D
  D --> R[Personal action plan]
  W -->|follow-up question| G[Gemini 3.8 Flash]
  G --> W
  D -->|service unavailable| F[Offline cautious fallback]
  F --> R
```

`shared/` contains the pure TypeScript decision engine. It classifies AQI, identifies risk, and produces advice based on commute mode, purifier access, cooking fuel, and high-risk household members. `worker/` validates inputs and obtains current PM2.5 from Open-Meteo. `web/` keeps the profile only in `localStorage`, asks location permission only when the user chooses it, and always has a local fallback.

| Advice group             | Example decision                                                                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Daily routine            | Elevated AQI recommends rescheduling exertion and a well-fitted N95/FFP2 rather than a cloth mask.                         |
| Indoor air               | A purifier changes the advice to HEPA use; every household is prompted to avoid indoor burning and wet-mop.                |
| Sustainable alternatives | Car trips are replaced with combined trips/transit; biomass cooking receives a higher-priority cleaner-cooking suggestion. |

## Impact calculation method and limits

The app shows qualitative explanations rather than unsupported exposure-reduction percentages or fixed CO2 savings. The effect of a mask, purifier, route, or cooking change depends on factors this app does not measure; a CO2 estimate would also require a defined trip, vehicle, and occupancy baseline. Modelled hourly PM2.5 is mapped to the 2024 U.S. EPA 24-hour concentration breakpoints and is shown only as a model-based AQI estimate, not as an official monitor AQI. EPA's reporting calculation truncates PM2.5 concentrations to one decimal before calculating the index; see [40 CFR Part 50, Appendix G](https://www.epa.gov/system/files/documents/2024-04/2024-pm-naaqs-fr-published.pdf). The app never diagnoses or replaces medical care; households with respiratory conditions, children, older adults, or pregnancy receive an extra caution.

## Efficiency

The frontend lazy-loads the chart and chat panel, draws the forecast with inline SVG, and caches the last reading locally for offline display. The Worker caches provider lookups and applies bounded requests, timeouts, and Cache API based best-effort per-IP throttling. Cache throttling is isolate/colo-local and is not a distributed abuse-control guarantee. No charting package or paid service is required.

## Security and privacy

- No accounts or server-side profiles; “Clear saved data” removes browser data.
- Zod validates API input and bounds locations, text lengths, and request bodies.
- Advice, chat, and location endpoints reject requests carrying a mismatched `Origin`; user data is not stored on the server.
- Security headers include CSP, `nosniff`, referrer policy, and a restrictive permissions policy.
- Open-Meteo requires no key. No secret is shipped to the client.
- Gemini is called only by the Worker. Configure its free-tier key with `npx wrangler secret put GEMINI_API_KEY --config ./worker/wrangler.toml`; it is sent to Google in the documented request header and never shipped to the browser or placed in the request URL. Medical diagnosis requests receive a local refusal without a model call.

## Accessibility

The interface uses semantic headings, labelled controls, keyboard-visible focus, a skip link, high-contrast text, text-based AQI categories, and live status updates. It is mobile-first and does not rely on colour alone.

## Testing

Vitest covers the shared decision engine, browser storage and UI flows, Worker API routes, AQI providers, and location lookups. Provider calls in tests are mocked. Run `npm run test:coverage` to execute the suite and enforce minimum coverage of 85% statements, 75% branches, 90% functions, and 85% lines across instrumented files. React Testing Library and axe checks cover key accessible UI states; this is not a substitute for manual assistive-technology and full browser testing.

## Setup and deployment

Requires Node.js 22.19 or newer. The test environment's `undici` dependency requires this version; Wrangler requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

This starts both the Cloudflare Worker API and the Vite web app. Open the local URL printed by Vite (usually `http://localhost:5173`). Vite proxies `/api` requests to the Worker at `127.0.0.1:8787`; keep the command running to load current modelled air-quality data and forecasts. You can also run `npm run dev:worker` and `npm run dev:web` in separate terminals.

Run linting, type checks, tests, and production builds:

```bash
npm run typecheck
npm run test:coverage
npm run build
```

Deploy the Worker after authenticating with Cloudflare:

```bash
npx wrangler login
npm run deploy
```

Wrangler prints the deployed `workers.dev` URL when deployment completes. Open that URL to check the app and use it as the project deployed link. Check the API with `<deployed-url>/api/health`. The Cloudflare account must have its `workers.dev` subdomain enabled; otherwise, configure a custom domain in Cloudflare.

## Assumptions and future work

The app maps modelled current PM2.5 to the 2024 US EPA 24-hour breakpoints as an estimate, not an official measured AQI. New Delhi is a city-centre starter only until a user confirms another location. India states and districts come from a community mirror of the Ministry of Panchayati Raj Local Government Directory; the source snapshot date is returned by the API. City suggestions come from Open-Meteo's GeoNames-backed geocoder. Reverse addresses use OpenStreetMap Nominatim, and state/district point containment uses the Survey of India / Esri India boundary layer. Confirmed coordinates stay in browser localStorage and are sent to providers only for the requested forecast and explicit verification flows. Provider coverage and freshness can vary: GeoNames does not list every locality, boundary layers may lag recently created districts, and this project does not use nearby regulator monitor readings. See [API documentation](docs/api.md) for routes, caching and limitations.

Location data source references: [India LGD directory (LGD source mirrored by a community API)](https://lgdirectory.gov.in/) · [Open-Meteo / GeoNames](https://open-meteo.com/en/docs/geocoding-api) · [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Survey of India / Esri India boundaries](https://livingatlas.esri.in/server/rest/services/LivingAtlas/IND_AdminBoundary/MapServer).
