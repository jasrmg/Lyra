# Lyra

[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)

[![Lyra, Flowtify metrics scraped by Prometheus and read by Grafana](docs/lyra-lab.svg)](docs/lyra-lab.svg)

Lyra is a Prometheus and Grafana lab that watches [Flowtify](https://github.com/jasrmg/Flowtify). Flowtify has little real user traffic, so this repo creates the traffic.

The first slice runs on one machine with Docker. Flowtify serves the app and exposes `/metrics`. Prometheus scrapes that endpoint. Grafana reads Prometheus. A browser check, a k6 load test, one alert, and one postmortem come later. Load stays on a local container, or later on the Azure copy. It does not hit the live Vercel site.

## What runs now

| Service | Address | Role |
| --- | --- | --- |
| Flowtify | http://localhost:3000 | The app under test. `/health` answers the container probe. `/metrics` is the Prometheus scrape. |
| Prometheus | http://localhost:9090 | Scrapes `flowtify:3000/metrics` every 15 seconds. |
| Grafana | http://localhost:3001 | Uses Prometheus as the default data source. No dashboard is provisioned yet. |

## Layout

| Path | What it holds |
| --- | --- |
| `docker-compose.yml` | The three local containers, published ports, and config mounts. |
| `prometheus/prometheus.yml` | The scrape job for Flowtify. |
| `grafana/provisioning/` | The Prometheus data source Grafana loads on first start. |
| `.env.example` | Local paths and the Grafana login. Copy it to `.env`. |
| `checks/` | Browser checks. Empty until that stage. |
| `scripts/` | Traffic and load scripts. Empty until that stage. |
| `incidents/` | Alert notes and postmortems. Empty until that stage. |

## Run locally

Clone [Flowtify](https://github.com/jasrmg/Flowtify) next to this repo, so the folders sit as `../Flowtify` and `./Lyra`. Flowtify needs its own `.env` with the `flowtify-azure` values. Those values stay out of git.

```bash
cp .env.example .env
```

Change `.env` if the Flowtify path or the Grafana login should differ.

```bash
docker compose up -d --build
```

Prometheus should list the Flowtify target as `up`:

```bash
curl -sS http://127.0.0.1:9090/api/v1/targets
```

In Grafana, open **Explore** and query `flowtify_up`. Stop the stack with `docker compose down`.

## License

[MIT](LICENSE).
