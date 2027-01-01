// load public flowtify pages and /health on the local container only

import http from "k6/http";
import { check, sleep } from "k6";

const baseURL = __ENV.LOAD_BASE_URL || "http://127.0.0.1:3000";
const allowedHosts = [
  "127.0.0.1",
  "localhost",
  "app-flowtify-dev.ashysmoke-e6f3e72d.southeastasia.azurecontainerapps.io",
];

function assertAllowedTarget(url) {
  const host = url.replace(/^https?:\/\//, "").split("/")[0].split(":")[0];
  if (!allowedHosts.includes(host)) {
    throw new Error(`load test refuses target host ${host}`);
  }
}

assertAllowedTarget(baseURL);

export const options = {
  vus: 1,
  duration: "3m",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
  },
};

export default function () {
  const health = http.get(`${baseURL}/health`);
  check(health, { "health is 200": (res) => res.status === 200 });

  const home = http.get(`${baseURL}/`);
  check(home, { "home is 200": (res) => res.status === 200 });

  const auth = http.get(`${baseURL}/auth`);
  check(auth, { "auth is 200": (res) => res.status === 200 });

  sleep(2);
}