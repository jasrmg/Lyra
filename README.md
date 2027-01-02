# Lyra

[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)

[![Lyra, Flowtify metrics scraped by Prometheus and read by Grafana](docs/lyra-lab.svg)](docs/lyra-lab.svg)

Lyra is a Prometheus and Grafana lab that watches [Flowtify](https://github.com/jasrmg/Flowtify). Flowtify has little real user traffic, so this repo creates the traffic.

The first slice runs on one machine with Docker. Flowtify serves the app and exposes `/metrics`. Prometheus scrapes that endpoint. Grafana reads Prometheus and loads a Flowtify dashboard from files. A Playwright check logs in as a resident and opens the feed and the map. A k6 script loads the public pages and `/health`. Prometheus fires `FlowtifyDown` when the scrape fails. The first postmortem is in `incidents/2026-12-26-flowtify-down.md`. A seed script writes sample reports around Cebu so the map has data. Load stays on a local container, or later on the Azure copy. It does not hit the live Vercel site.

## What runs now

| Service | Address | Role |
| --- | --- | --- |
| Flowtify | http://localhost:3000 | The app under test. `/health` answers the container probe. `/metrics` is the Prometheus scrape. |
| Prometheus | http://localhost:9090 | Scrapes `flowtify:3000/metrics` every 15 seconds and evaluates the `FlowtifyDown` alert. |
| Grafana | http://localhost:3001 | Uses Prometheus as the default data source and opens the Flowtify dashboard from `grafana/dashboards/flowtify.json`. |

[![Flowtify dashboard during the local k6 run](docs/flowtify-dashboard.png)](docs/flowtify-dashboard.png)

The request-rate panel rises while k6 runs, then falls. Flowtify stays UP, and rate-limit rejects stay at `0`.

## On Azure

Prometheus and Grafana also run as container apps beside Flowtify in one Azure Container Apps environment. [Carina](https://github.com/jasrmg/Carina) creates them with Terraform from the images this repo publishes, pinned by digest. Prometheus is reachable only inside the environment. Grafana is public and needs a password.

[![Flowtify dashboard on Azure during a k6 run](docs/grafana-azure-hosted.png)](docs/grafana-azure-hosted.png)

| Step | Screenshot |
| --- | --- |
| The plan on the pull request: 6 to add, 0 to destroy | [plan](docs/lyra-azure-plan.png) |
| The apply on `main` after approval | [apply](docs/lyra-azure-apply.png) |
| The three container apps in one resource group | [resources](docs/lyra-azure-apps.png) |

Grafana also reads Azure Monitor and Log Analytics with the container app's managed identity, so no key or password is stored for them. The dashboard is `grafana/dashboards/flowtify-azure.json`: one panel counts requests from Azure Monitor, and one groups Flowtify's request logs by path.

[![Azure Monitor requests and Log Analytics request logs during a k6 run](docs/grafana-azure-monitor.png)](docs/grafana-azure-monitor.png)

The same log query also runs in the Azure portal: [screenshot](docs/log-query-azure.png).

## Layout

| Path | What it holds |
| --- | --- |
| `docker-compose.yml` | The three local containers, published ports, and config mounts. |
| `prometheus/prometheus.yml` | The scrape job for Flowtify and the alert rule file. |
| `prometheus/alerts.yml` | The `FlowtifyDown` rule. It fires when `up{job="flowtify"}` stays 0 for 30 seconds. |
| `grafana/provisioning/` | The Prometheus data source and the dashboard provider Grafana loads on start. |
| `grafana/dashboards/flowtify.json` | The Flowtify dashboard: up, request rate, p95 latency, and rate-limit rejects. |
| `checks/` | The Playwright resident journey, and the report cycle: post, verify, and resolve. |
| `scripts/load.js` | The k6 load test for `/`, `/auth`, and `/health`. |
| `scripts/seed.js` | Writes 40 pending sample reports around Cebu, and deletes seed or cycle reports. |
| `.env.example` | Local paths, the Grafana login, the resident and admin check accounts, and the load-test target. Copy it to `.env`. |
| `incidents/2026-12-26-flowtify-down.md` | The postmortem for the staged Flowtify outage. |

## Run locally

Clone [Flowtify](https://github.com/jasrmg/Flowtify) next to this repo, so the folders sit as `../Flowtify` and `./Lyra`. Flowtify needs its own `.env` with the `flowtify-azure` values. Those values stay out of git.

```bash
cp .env.example .env
```

Change `.env` if the Flowtify path, the Grafana login, the resident check account, the admin check account, or the load-test target should differ. Login uses the Firebase Authentication email.

```bash
docker compose up -d --build
```

Prometheus should list the Flowtify target as `up`:

```bash
curl -sS http://127.0.0.1:9090/api/v1/targets
```

In Grafana, open **Dashboards**, then the **lyra** folder, then **Flowtify**. The panels should show `flowtify_up` as UP, request rate by path, p95 latency, and rate-limit rejects at `0`. Explore can still query `flowtify_up` directly.

The browser checks need Node 20 or newer. They refuse any target except local Flowtify, and they block OpenStreetMap tiles and Nominatim lookups.

```bash
cd checks
npm install
npx playwright install chromium
npm run journey
npm run cycle
```

`npm run journey` logs in as a resident and opens the feed and map. `npm run cycle` posts one `[lyra-cycle]` report, then an admin verifies and resolves it.

The seed script needs Node 20 or newer. It signs in with the Firebase client SDK, writes to `flowtify-azure` only, and uploads no photos. The resident account creates the reports. The admin account deletes them. Each description starts with `[lyra-seed]`. Pending reports appear on the map. The resident feed lists verified and resolved reports only.

```bash
cd scripts
npm install
cd ..
node scripts/seed.js seed
```

Remove only the seed reports with `node scripts/seed.js cleanup`. Remove only the cycle reports with `node scripts/seed.js cleanup-cycle`.

The load test needs [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/). It refuses any target except local Flowtify, and it stays under the default rate limit.

```bash
k6 run -e LOAD_BASE_URL=http://127.0.0.1:3000 scripts/load.js
```

To fire the alert, stop Flowtify and wait about 45 seconds:

```bash
docker compose stop flowtify
curl -sS http://127.0.0.1:9090/api/v1/alerts
```

`FlowtifyDown` should be `firing`. Start the container again with `docker compose start flowtify`. The alert should clear after the next successful scrapes.

Stop the stack with `docker compose down`.

## License

[MIT](LICENSE).
