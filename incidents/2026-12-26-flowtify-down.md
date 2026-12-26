# FlowtifyDown, 2026-12-26

This was a staged local incident. Flowtify was stopped on purpose so the new Prometheus alert could be proven. Live Vercel traffic stayed untouched.

## What broke

The Flowtify container stopped serving. Prometheus could no longer scrape `flowtify:3000/metrics`, so `up{job="flowtify"}` became `0`. The Grafana **Flowtify up** panel went empty, because `flowtify_up` is published only while the app process is running.

## Impact

The local lab was unavailable for two minutes, from the first failed scrape at 17:39:06 to the first recovered scrape at 17:41:06. During that window the local app, `/health`, and `/metrics` were down.

## Timeline

All times are 2026-12-26, Asia/Manila.

| Time | Event |
| --- | --- |
| 17:38:51 | Last successful scrape. `up{job="flowtify"}` was `1`. |
| 17:39:06 | First failed scrape. `up{job="flowtify"}` became `0`. |
| 17:39:10 | `FlowtifyDown` entered `pending`. The rule waits 30 seconds before firing. |
| 17:39:40 | `FlowtifyDown` entered `firing`. |
| 17:41:03 | The Flowtify container started again. |
| 17:41:06 | First recovered scrape. `up{job="flowtify"}` returned to `1`. |
| 17:41:10 | `FlowtifyDown` cleared. |

## How it was detected

Prometheus evaluates `FlowtifyDown` every 15 seconds:

```promql
up{job="flowtify"} == 0
```

The alert is visible at http://localhost:9090/alerts and from:

```bash
curl -sS http://127.0.0.1:9090/api/v1/alerts
```

`up` is the industry-standard signal for a failed scrape. Prometheus writes `up = 0` when the target does not answer. `flowtify_up` disappears in that same window, so the dashboard panel goes blank.

## How it was fixed

The container was started again:

```bash
docker compose start flowtify
```

`/health` returned `{ "status": "ok" }`, the next scrape succeeded, and `FlowtifyDown` returned to `inactive`.

## What changed

- Prometheus now loads `prometheus/alerts.yml`.
- `FlowtifyDown` fires when the Flowtify scrape stays down for 30 seconds.
- The README records how to stop Flowtify, confirm the alert, and start the container again.

## Follow-ups

- Send firing alerts somewhere a person will see them. This lab currently shows them in Prometheus only.
- Add `up{job="flowtify"}` to the Grafana dashboard, so a dead container still draws a `0` while **Flowtify up** is empty.
- Keep the 30 second wait for the local drill. A production wait is usually longer.
