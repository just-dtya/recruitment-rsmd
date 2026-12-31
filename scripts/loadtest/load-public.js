import http from 'k6/http';
import { sleep, check } from 'k6';

const BASE = __ENV.BASE || 'http://192.168.10.10:8080';
const VUS = Number(__ENV.VUS || 100);
const DURATION = __ENV.DURATION || '30s';
const SIMULATE_IPS = (__ENV.SIMULATE_IPS || 'true') === 'true';
const DISCARD = (__ENV.DISCARD_BODIES || 'true') === 'true';

export const options = {
  vus: VUS,
  duration: DURATION,
  discardResponseBodies: DISCARD,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1500', 'p(99)<3000'],
  },
};

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function headersFor(vu, iter) {
  if (!SIMULATE_IPS) return {};
  const a = Math.floor((vu - 1) / 254) + 1;
  const b = ((vu - 1) % 254) + 1;
  return {
    'cf-connecting-ip': `198.51.${a}.${b}`,
    'cf-ray': `loadtest-${vu}-${iter}`,
  };
}

export default function () {
  const headers = headersFor(__VU, __ITER);
  const tagBase = { vu: String(__VU) };

  const r1 = http.get(`${BASE}/api/v1/public/site`, {
    headers,
    tags: { endpoint: 'public_site' },
  });
  check(r1, { 'site 200': (r) => r.status === 200 });
  sleep(rand(4, 8));

  const r2 = http.get(`${BASE}/api/v1/public/vacancies`, {
    headers,
    tags: { endpoint: 'public_vacancies' },
  });
  check(r2, { 'vacancies 200': (r) => r.status === 200 });
  sleep(rand(4, 8));

  const r3 = http.get(`${BASE}/api/v1/public/master-data`, {
    headers,
    tags: { endpoint: 'public_master_data' },
  });
  check(r3, { 'master-data 200': (r) => r.status === 200 });
  sleep(rand(4, 8));

  const r4 = http.get(`${BASE}/api/v1/public/announcements`, {
    headers,
    tags: { endpoint: 'public_announcements' },
  });
  check(r4, { 'announcements 200': (r) => r.status === 200 });
  sleep(rand(4, 8));
}
