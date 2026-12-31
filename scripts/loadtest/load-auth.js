import http from 'k6/http';
import { sleep, check } from 'k6';

const BASE = __ENV.BASE || 'http://192.168.10.10:8080';
const COOKIE = __ENV.SESSION_COOKIE || '';
const VUS = Number(__ENV.VUS || 100);
const DURATION = __ENV.DURATION || '30s';

export const options = {
  vus: VUS,
  duration: DURATION,
  discardResponseBodies: true,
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
  const a = Math.floor((vu - 1) / 254) + 1;
  const b = ((vu - 1) % 254) + 1;
  return {
    Cookie: COOKIE,
    'cf-connecting-ip': `203.0.113.${(vu % 250) + 1}`,
    'cf-ray': `loadtest-auth-${vu}-${iter}`,
    'X-Forwarded-For': `203.0.${Math.floor(vu / 250) % 250}.${(vu % 250) + 1}`,
  };
}

export default function () {
  const headers = headersFor(__VU, __ITER);
  const r1 = http.get(`${BASE}/api/v1/auth/me`, {
    headers,
    tags: { endpoint: 'auth_me' },
  });
  check(r1, { 'me 200': (r) => r.status === 200 });
  sleep(rand(6, 12));

  const r2 = http.get(`${BASE}/api/v1/applications`, {
    headers,
    tags: { endpoint: 'applications_mine' },
  });
  check(r2, { 'applications 200': (r) => r.status === 200 });
  sleep(rand(6, 12));
}
