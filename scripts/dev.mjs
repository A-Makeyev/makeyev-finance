/**
 * `npm run dev`: the local MongoDB and `next dev`, in one terminal.
 *
 * Why: dev without the database is not a broken app, but it looks like one.
 * Every auth request waits out the server-selection timeout in
 * src/server/auth/mongo.ts and then answers 500 / `connect ECONNREFUSED
 * 127.0.0.1:27017`, so a stopped database gets mistaken for an auth bug. The
 * app already falls back from MONGODB_URI to MONGODB_URI_LOCAL (see
 * src/server/auth/mongo.ts), but a fallback target has to be running; starting
 * both here means `npm run dev` is never half-running.
 *
 * The local database is only started when the real one does not answer: one
 * connection attempt against MONGODB_URI decides it. When the real database
 * answers, `next dev` runs against it and no local mongod is started at all.
 *
 * The database is started on the host/port/database named by
 * MONGODB_URI_LOCAL, because that is where the app will look. It keeps its data
 * in .mongo/data and is reused when something is already listening on its port,
 * so a `npm run dev:db` in another terminal does not collide with this one.
 *
 * Extra arguments go to `next dev`: `npm run dev -- -p 3200`.
 *
 * Usage:
 *   npm run dev                         # real database if it answers, else local
 *   DEV_MONGO_AUTOSTART=0 npm run dev   # bring your own database
 *   npm run dev:app                     # only Next, the old `npm run dev`
 */
import { fork, spawn } from 'node:child_process'
import { createConnection } from 'node:net'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { MongoClient } from 'mongodb'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * How long the real database gets to answer before the local one is started.
 * Matches the app's own server-selection timeout (src/server/auth/mongo.ts), so
 * "unreachable" means the same thing here as it does there.
 */
const REAL_DB_PROBE_TIMEOUT_MS = 5000

/**
 * Next's own CLI, resolved and run with this Node binary instead of through a
 * shell: a shell would put cmd.exe between us and the server, and on Windows
 * that wrapper outlives Ctrl+C and keeps port 3000 taken.
 */
const nextBin = join(
  dirname(createRequire(import.meta.url).resolve('next/package.json')),
  'dist',
  'bin',
  'next',
)

/** Hosts where starting a local mongod makes sense. */
const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '::1']

/**
 * Pure: where `npm run dev` may start a local database, or null when it must
 * not. Only a loopback MONGODB_URI_LOCAL is ever started: a mongod started for
 * a URI that points somewhere else would be a fallback target the app never
 * uses, while looking like the connection problem was handled.
 *
 * @param {string | undefined} localUri value of MONGODB_URI_LOCAL
 * @returns {{ host: string, port: number, dbName: string } | null}
 */
export function autostartTarget(localUri) {
  const uri = localUri?.trim()
  if (!uri) return null

  let url
  try {
    url = new URL(uri)
  } catch {
    return null
  }
  // mongodb+srv:// is never loopback, so only plain mongodb:// qualifies.
  if (url.protocol !== 'mongodb:') return null

  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (!LOOPBACK_HOSTS.includes(host)) return null

  const port = url.port === '' ? 27017 : Number(url.port)
  if (!Number.isInteger(port) || port <= 0 || port > 65535) return null

  const dbName = url.pathname.replace(/^\//, '') || 'dev'
  return { host, port, dbName }
}

/**
 * Host and database only: a Mongo URI can carry a username and password, and
 * those must never reach the terminal.
 *
 * @param {string} uri
 * @returns {string}
 */
export function mongoLabel(uri) {
  try {
    const url = new URL(uri)
    return `${url.host}${url.pathname}`
  } catch {
    return 'the configured Mongo URI'
  }
}

/**
 * One connection attempt against the real database, only to decide whether a
 * local one has to run at all. The client is closed either way; the app opens
 * its own connection (this script never serves requests).
 *
 * @param {string | undefined} uri value of MONGODB_URI
 * @returns {Promise<boolean>}
 */
async function realDatabaseAnswers(uri) {
  if (!uri) return false
  /** @type {MongoClient | undefined} */
  let client
  try {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: REAL_DB_PROBE_TIMEOUT_MS })
    await client.connect()
    return true
  } catch {
    return false
  } finally {
    await client?.close().catch(() => {})
  }
}

/**
 * Pure: the environment handed to `next dev`.
 *
 * When the real database did not answer and this script started the local one,
 * MONGODB_URI is blanked for the child so the app connects to the local
 * database directly, instead of waiting out the same timeout a second time and
 * then falling back. Blank, not deleted: that is how the app already spells
 * "not configured" (see src/server/auth/config.ts).
 *
 * @param {Record<string, string | undefined>} env
 * @param {{ useLocalDirectly: boolean, localUri: string | undefined }} options
 * @returns {Record<string, string | undefined>}
 */
export function nextEnvFor(env, { useLocalDirectly, localUri }) {
  if (!useLocalDirectly || !localUri) return env
  return { ...env, MONGODB_URI: '', MONGODB_URI_LOCAL: localUri }
}

/**
 * Resolves true when something accepts TCP connections on host:port.
 *
 * @param {string} host
 * @param {number} port
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean>}
 */
function isPortOpen(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = createConnection({ host, port })
    let settled = false
    const done = (open) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(open)
    }
    socket.setTimeout(timeoutMs, () => done(false))
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
  })
}

/**
 * Waits until the port answers or the child that should open it is gone.
 * The first `dev:db` run downloads a mongod binary, hence the generous ceiling.
 *
 * @param {string} host
 * @param {number} port
 * @param {import('node:child_process').ChildProcess} child
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean>}
 */
async function waitForPort(host, port, child, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (child.exitCode !== null) return false
    if (await isPortOpen(host, port)) return true
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return false
}

/** @type {import('node:child_process').ChildProcess | null} */
let dbChild = null
/** @type {import('node:child_process').ChildProcess | null} */
let nextChild = null
let stopping = false

/**
 * Stops the dev server. On Windows `next dev` runs the actual server as its own
 * child (`next/dist/server/lib/start-server.js`), and terminating the CLI does
 * not terminate that child: the orphan would keep port 3000 while this script
 * exits. Kill the tree instead. POSIX gets a plain SIGTERM, which the CLI
 * forwards.
 */
function stopNext() {
  if (!nextChild || nextChild.exitCode !== null || !nextChild.pid) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(nextChild.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    nextChild.kill('SIGTERM')
  }
}

/**
 * Stops the dev server, then only the database this script started, so the data
 * files are flushed cleanly. mongod is asked to stop over IPC rather than by a
 * signal: on Windows a signal terminates the node process before
 * mongodb-memory-server gets to stop mongod, leaving the database behind.
 * A database that was already running is left alone.
 *
 * @param {string} reason
 * @param {number} [exitCode]
 */
async function shutdown(reason, exitCode = 0) {
  if (stopping) return
  stopping = true
  console.log(`\n[dev] ${reason}, stopping`)

  stopNext()

  if (dbChild && dbChild.exitCode === null) {
    const exited = new Promise((resolve) => dbChild.once('exit', resolve))
    try {
      dbChild.send('stop')
    } catch {
      dbChild.kill()
    }
    const timeout = new Promise((resolve) => setTimeout(resolve, 10_000))
    await Promise.race([exited, timeout])
    if (dbChild.exitCode === null) dbChild.kill()
  }

  process.exit(exitCode)
}

/**
 * Starts scripts/dev-mongo.mjs on the host/port/database named by
 * MONGODB_URI_LOCAL and waits for it to accept connections.
 *
 * @param {{ host: string, port: number, dbName: string }} target
 */
async function startDatabase(target) {
  const child = fork(join(repoRoot, 'scripts', 'dev-mongo.mjs'), [], {
    cwd: repoRoot,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    env: { ...process.env, DEV_MONGO_PORT: String(target.port), DEV_MONGO_DB: target.dbName },
  })
  dbChild = child

  child.on('exit', (code) => {
    if (stopping) return
    // next dev would answer every auth request with a 500 from here on.
    void shutdown(`the local MongoDB exited with code ${code}`, code ?? 1)
  })

  const ready = await waitForPort(target.host, target.port, child)
  if (!ready) {
    console.error(
      `❌ [dev] the local MongoDB did not come up on ${target.host}:${target.port}, continuing without it`,
    )
    return
  }
  console.log(`✅ [dev] local MongoDB ready at mongodb://${target.host}:${target.port}/${target.dbName}`)
}

async function main() {
  const localUri = process.env.MONGODB_URI_LOCAL?.trim()
  const realUri = process.env.MONGODB_URI?.trim()
  const autostart = process.env.DEV_MONGO_AUTOSTART !== '0'
  const target = autostart ? autostartTarget(localUri) : null
  // Set once the local database is what the app should use for this session.
  let useLocalDirectly = false

  if (!autostart) {
    console.log('[dev] DEV_MONGO_AUTOSTART=0, not starting a local database')
  } else if (!localUri) {
    console.warn(
      '⚠️ [dev] MONGODB_URI_LOCAL is not set, so there is no local fallback database.' +
        ' Add e.g. MONGODB_URI_LOCAL=mongodb://127.0.0.1:27017/dev to .env.',
    )
  } else if (!target) {
    console.warn(
      '⚠️ [dev] MONGODB_URI_LOCAL does not point at loopback, not starting a local database',
    )
  } else if (realUri && realUri !== localUri && (await realDatabaseAnswers(realUri))) {
    // `next dev` connects to it on the first auth request; nothing local to run.
    console.log(
      `✅ [dev] ${mongoLabel(realUri)} answers, using the real database (the local MongoDB is not started)`,
    )
  } else {
    if (realUri && realUri !== localUri) {
      console.warn(
        `⚠️ [dev] ${mongoLabel(realUri)} did not answer, using the local MongoDB for this session`,
      )
    }
    if (await isPortOpen(target.host, target.port)) {
      console.log(
        `✅ [dev] a MongoDB is already listening on ${target.host}:${target.port}, reusing it (it is not stopped on exit)`,
      )
      console.log(`[dev] expected database: MongoDB ${target.dbName} on that port`)
    } else {
      await startDatabase(target)
    }
    useLocalDirectly = true
  }

  // The database may have exited while we waited (see the exit handler above).
  if (stopping) return

  nextChild = spawn(process.execPath, [nextBin, 'dev', ...process.argv.slice(2)], {
    cwd: repoRoot,
    stdio: 'inherit',
    env: nextEnvFor(process.env, { useLocalDirectly, localUri }),
  })

  // `next dev` only exits on its own when it fails or is asked to stop, and the
  // database should not outlive the server in either case.
  nextChild.on('exit', (code, signal) => {
    const reason = signal ? `next dev exited on ${signal}` : `next dev exited with code ${code}`
    void shutdown(reason, code ?? 0)
  })
}

// Only run when invoked directly, so `autostartTarget` stays importable from
// the unit tests without spawning a database and a dev server.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.on('SIGINT', () => void shutdown('SIGINT received'))
  process.on('SIGTERM', () => void shutdown('SIGTERM received'))
  await main()
}
