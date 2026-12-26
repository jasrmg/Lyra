# Lyra

[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)

[![Lyra, Flowtify metrics scraped by Prometheus and read by Grafana](docs/lyra-lab.svg)](docs/lyra-lab.svg)

Lyra is a Prometheus and Grafana lab that watches [Flowtify](https://github.com/jasrmg/Flowtify). Flowtify has little real user traffic, so this repo creates the traffic.

The first slice runs on one machine with Docker. Flowtify serves the app and exposes `/metrics`. Prometheus scrapes that endpoint. Grafana reads Prometheus and loads a Flowtify dashboard from files. A Playwright check logs in as a resident and opens the feed and the map. A k6 load test, one alert, and one postmortem come later. Load stays on a local container, or later on the Azure copy. It does not hit the live Vercel site.

## What runs now

| Service | Address | Role |
| --- | --- | --- |
| Flowtify | http://localhost:3000 | The app under test. `/health` answers the container probe. `/metrics` is the Prometheus scrape. |
| Prometheus | http://localhost:9090 | Scrapes `flowtify:3000/metrics` every 15 seconds. |
| Grafana | http://localhost:3001 | Uses Prometheus as the default data source and opens the Flowtify dashboard from `grafana/dashboards/flowtify.json`. |

## Layout

| Path | What it holds |
| --- | --- |
| `docker-compose.yml` | The three local containers, published ports, and config mounts. |
| `prometheus/prometheus.yml` | The scrape job for Flowtify. |
| `grafana/provisioning/` | The Prometheus data source and the dashboard provider Grafana loads on start. |
| `grafana/dashboards/flowtify.json` | The Flowtify dashboard: up, request rate, p95 latency, and rate-limit rejects. |
| `checks/` | The Playwright resident journey: login, feed, and map. |
| `.env.example` | Local paths, the Grafana login, and the resident check account. Copy it to `.env`. |
| `scripts/` | Traffic and load scripts. Empty until that stage. |
| `incidents/` | Alert notes and postmortems. Empty until that stage. |

## Run locally

Clone [Flowtify](https://github.com/jasrmg/Flowtify) next to this repo, so the folders sit as `../Flowtify` and `./Lyra`. Flowtify needs its own `.env` with the `flowtify-azure` values. Those values stay out of git.

```bash
cp .env.example .env
```

Change `.env` if the Flowtify path, the Grafana login, or the resident check account should differ.

```bash
docker compose up -d --build
```

Prometheus should list the Flowtify target as `up`:

```bash
curl -sS http://127.0.0.1:9090/api/v1/targets
```

In Grafana, open **Dashboards**, then the **lyra** folder, then **Flowtify**. The panels should show `flowtify_up` as UP, request rate by path, p95 latency, and rate-limit rejects at `0`. Explore can still query `flowtify_up` directly.

The browser check needs Node 20 or newer. It refuses any target except local Flowtify, and it blocks OpenStreetMap tiles and Nominatim lookups.

```bash
cd checks
npm install
npx playwright install chromium
npm run journey
```

Stop the stack with `docker compose down`.

## License

[MIT](LICENSE).
