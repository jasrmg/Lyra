# Lyra

Lyra is a Prometheus and Grafana lab that watches [Flowtify](https://github.com/jasrmg/Flowtify). Flowtify has little real user traffic, so this repo creates the traffic.

The first slice runs locally with Docker: a Flowtify container, Prometheus, Grafana, a browser check, a k6 load test, one alert, and one postmortem. Load tests stay on a local container, or later on the Azure copy. They do not hit the live Vercel site.

## Status

The repository is scaffolded. Compose files, dashboards, and checks come in later stages.

## License

[MIT](LICENSE).