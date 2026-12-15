import { RedisStore } from 'connect-redis';
import session from 'express-session';
import { cookieSecure, env, isTest } from '../config/env.js';
import { connectRedis, redis } from './redis.js';

export async function buildSessionMiddleware() {
  let store: session.Store | undefined;

  if (!isTest) {
    await connectRedis();
    store = new RedisStore({
      client: redis,
      prefix: 'pp:sess:',
      ttl: env.SESSION_TTL_SECONDS,
    });
  }

  return session({
    name: env.SESSION_COOKIE_NAME,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: cookieSecure ? 'auto' : false,
      maxAge: env.SESSION_TTL_SECONDS * 1000,
      path: '/',
    },
  });
}
