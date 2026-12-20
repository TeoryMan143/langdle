import { type ChildProcess, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createClient } from 'redis';
import { GenericContainer, Wait } from 'testcontainers';
import { createLangIndex } from './redis';

const PORT = 3100;
export const BASE_URL = `http://localhost:${PORT}`;

const REDIS_IMAGE = 'redis/redis-stack-server:7.4.0-v3';
const START_TIMEOUT_MS = 120_000;

/** Today's language: Romance, like `es`, spoken where its distance is known. */
export const TARGET = 'it';

const lang = (
  name: string,
  family: string,
  genus: string,
  [lat, lng]: [number, number],
) => ({
  name,
  exonym: name,
  active: true,
  features: ['svo'],
  partial: [],
  searchParams: [name.toLowerCase()],
  family,
  genus,
  locations: [{ lat, lng }],
});

const LANGUAGES = {
  [TARGET]: lang('Italian', 'Indo-European', 'Romance', [43, 12]),
  es: lang('Spanish', 'Indo-European', 'Romance', [40, -4]),
  de: lang('German', 'Indo-European', 'Germanic', [52, 10]),
  tr: lang('Turkish', 'Altaic', 'Turkic', [39, 35]),
  vi: lang('Vietnamese', 'Austro-Asiatic', 'Viet-Muong', [16, 108]),
  th: lang('Thai', 'Tai-Kadai', 'Kam-Tai', [16, 101]),
  ja: lang('Japanese', 'Japanese', 'Japanese', [37, 140]),
};

/**
 * Every variable of `src/core/env.ts`, so nothing of the real `.env` reaches
 * the app: Next only reads from it what is not set here, empty or not.
 */
const appEnv = (redisHost: string, redisPort: number) => ({
  REDIS_USER: '',
  REDIS_PASSWORD: '',
  REDIS_HOST: redisHost,
  REDIS_PORT: String(redisPort),
  // shortcut: no Postgres, so signed out games only; a signed in test needs
  // the container of global-setup.ts and neon-shim.ts inside the Next server.
  DATABASE_URL: 'postgres://user:password@localhost:1/langdle',
  NEXT_PUBLIC_BASE_URL: BASE_URL,
  CRON_SECRET: 'test-cron-secret',
  JWT_SECRET: randomBytes(64).toString('base64url'),
  GOOGLE_CLIENT_ID: 'test-google-client-id',
  GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
  GOOGLE_MOBILE_CLIENT_IDS: '',
  APPLE_CLIENT_IDS: '',
  NEXT_PUBLIC_ANDROID_APP_URL: '',
  RESEND_API_KEY: '',
  EMAIL_FROM: '',
  R2_ACCOUNT_ID: 'test-account',
  R2_ACCESS_KEY_ID: 'test-access-key',
  R2_SECRET_ACCESS_KEY: 'test-secret-key',
  R2_BUCKET: 'test-bucket',
  NEXT_PUBLIC_FLAGS_URL: `${BASE_URL}/flags`,
});

async function seed(url: string) {
  const redis = createClient({ url });
  await redis.connect();
  await createLangIndex(redis);

  for (const [id, data] of Object.entries(LANGUAGES)) {
    await redis.json.set(`lang:${id}`, '$', data);
  }

  await redis.set('daylang', TARGET);
  await redis.quit();
}

/** Waits for the game page, compiled: the first test should not pay for it. */
async function waitForApp(app: ChildProcess, output: () => string) {
  const deadline = Date.now() + START_TIMEOUT_MS;

  while (Date.now() < deadline) {
    // Next allows one `next dev` per folder and exits when `pnpm dev` runs.
    if (app.exitCode !== null) {
      throw new Error(`next dev did not start:\n${output()}`);
    }

    // The first request compiles the page: without its own limit, one that
    // hangs would outlive the deadline.
    const signal = AbortSignal.timeout(deadline - Date.now());
    const ready = await fetch(BASE_URL, { signal }).then(
      res => res.ok,
      () => false,
    );

    if (ready) {
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 250));
  }

  throw new Error(`The app did not answer in time:\n${output()}`);
}

/** Boots a throwaway Redis with a few languages and the app on top of it. */
export default async function setup() {
  const redis = await new GenericContainer(REDIS_IMAGE)
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/))
    .start();
  const host = redis.getHost();
  const port = redis.getMappedPort(6379);

  // Read by the tests that check what was stored.
  process.env.E2E_REDIS_URL = `redis://${host}:${port}`;

  let output = '';
  // Its own process group, so stopping it also stops the workers of Next.
  const app = spawn('node_modules/.bin/next', ['dev', '-p', String(PORT)], {
    env: { ...process.env, ...appEnv(host, port) },
    detached: true,
  });
  app.stdout.on('data', data => {
    output += data;
  });
  app.stderr.on('data', data => {
    output += data;
  });

  const stop = async () => {
    if (app.pid && app.exitCode === null) {
      const exited = new Promise(resolve => app.once('exit', resolve));
      // Nothing to save, and a starved dev server ignores SIGTERM.
      process.kill(-app.pid, 'SIGKILL');
      await exited;
    }

    await redis.stop();
  };

  try {
    await seed(process.env.E2E_REDIS_URL);
    await waitForApp(app, () => output);
  } catch (error) {
    await stop();
    throw error;
  }

  return stop;
}
