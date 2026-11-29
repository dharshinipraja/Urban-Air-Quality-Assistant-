# Worker API

All Worker API routes are same-origin JSON endpoints under `/api`. Input is schema-validated, responses include the site's security headers, and provider failures return safe error messages.

## Air quality

### `GET /api/advice`

Required query parameters: `lat` (`-90..90`), `lon` (`-180..180`). Optional: `location` (up to 80 characters) and the household profile fields. The Worker returns deterministic advice, the current Open-Meteo modelled pollutant values, the model timestamp, and the upcoming hourly forecast. Current modelled PM2.5 is truncated to one decimal and mapped to the 2024 US EPA 24-hour AQI breakpoints as an estimate. This is not an official measured AQI: it uses a modelled current concentration, not the official 24-hour monitor/AQI reporting procedure. These are model values, not nearby station readings.

## India location APIs

| Method and route                                                         | Parameters/body                                                                     | Purpose                                                                                                                                                      |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/locations/countries`                                           | None                                                                                | Returns India, the supported country.                                                                                                                        |
| `GET /api/locations/states`                                              | None                                                                                | Returns current states and Union Territories with LGD codes and source date when available.                                                                  |
| `GET /api/locations/districts?state_id={lgdCode}`                        | LGD state code                                                                      | Returns districts belonging to that state.                                                                                                                   |
| `GET /api/locations/cities?q={query}&state_id={code}&district_id={code}` | 2–80 character query and selected parent codes                                      | Returns GeoNames populated-place suggestions filtered to the selected state and district. Search is explicit; public Nominatim is not used for autocomplete. |
| `POST /api/location/reverse-geocode`                                     | `{ "lat": 12.9, "lon": 77.6 }`                                                      | Reverse-geocodes coordinates after the user chooses device-location access.                                                                                  |
| `POST /api/location/validate`                                            | `{ "lat": 12.9, "lon": 77.6, "state": "Karnataka", "district": "Bengaluru Urban" }` | Reverse-geocodes and checks state/district membership against a point-in-polygon boundary service.                                                           |

Coordinates must be finite and within latitude `[-90, 90]` and longitude `[-180, 180]`. Invalid requests return `400`, failed providers return `503`, and rate-limited calls return `429`. Location APIs are same-origin only. Provider responses are cached for one day (directory and geocoding search) or 30 days (reverse address and boundary result). Nominatim requests are serialized and limited to one per second per Worker isolate; that limit is best-effort across multiple isolates.

The administrative hierarchy comes from the Ministry of Panchayati Raj Local Government Directory through an independent community mirror. The mirror exposes its source snapshot date and attempts weekly refreshes; it is not an official government API. City suggestions use Open-Meteo's GeoNames-backed geocoder. Reverse addresses use OpenStreetMap Nominatim. Boundary checks use the Survey of India / Esri India layer. These providers can be unavailable or out of sync, so the UI shows failures and does not save unverified locations.

Confirmed location details, including coordinates, are stored only in browser localStorage. There is no server-side location-save route or database. The coordinates are sent to providers for air-quality lookup and, during confirmation, address/boundary verification. Location requests are never made in the background.

Attribution: [Local Government Directory](https://lgdirectory.gov.in/) via its [community mirror](https://india-lgd-index-api.vercel.app/); [Open-Meteo / GeoNames](https://open-meteo.com/en/docs/geocoding-api); [OpenStreetMap contributors](https://www.openstreetmap.org/copyright); [Survey of India / Esri India boundaries](https://livingatlas.esri.in/server/rest/services/LivingAtlas/IND_AdminBoundary/MapServer).

## Chat

### `POST /api/chat`

Body: `{ "message": "How should I choose a mask?" }`. The endpoint accepts a short air-quality question and returns a scope-limited response. The browser also has local FAQ responses so common questions remain answerable offline.

## Common error response

```json
{ "error": "A safe, user-facing explanation." }
```

The Worker sets Content Security Policy, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` headers.
