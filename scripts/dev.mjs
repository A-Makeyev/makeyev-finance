/**
 * `npm run dev`: the local MongoDB and `next dev`, in one terminal.
 *
 * Why: dev without the database is not a broken app, but it looks like one.
 * Every auth request waits out the 5s server-selection timeout in
 * src/server/auth/mongo.ts and answers 500 with `connect ECONNREFUSED
 * 127.0.0.1:27017`, so a stopped database gets mistaken for an auth bug. Starting
 * both here means `npm run dev` is never half-running.
 *
 * The database keeps its data in .mongo/data (see scripts/dev-mongo.mjs) and is
 * reused when something is already listening on its port, so a `npm run dev:db`
 * in another terminal does not collide with this one.
 *
 * Extra arguments go to `next dev`: `npm run dev -- -p 3200`.
 */
import { spawn } from 'node:child_process'
import { createConnection } from 'node:net'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startDevMongo } from './dev-mongo.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const mongoPort = Number(process.env.DEV_MONGO_PORT ?? 27017)
const mongoDbName = process.env.DEV_MONGO_DB ?? 'dev'
const mongoDbPath = process.env.DEV_MONGO_DATA ?? join(repoRoot, '.mongo', 'data')

/** Whether something already accepts connections on the port. */
function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: '127.0.0.1', port })
    const done = (open) => {
      socket.destroy()
      resolve(open)
    }
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
  })
}

let mongod = null
if (await isPortOpen(mongoPort)) {
  console.log(
    `[dev] a MongoDB is already listening on 127.0.0.1:${mongoPort}, reusing it (it is not stopped on exit)`,
  )
  console.log(`[dev] expected database: MongoDB ${mongoDbName} on that port`)
} else {
  console.log(
    `[dev] starting local MongoDB on 127.0.0.1:${mongoPort} (first run downloads the mongod binary)`,
  )
  mongod = await startDevMongo({ port: mongoPort, dbName: mongoDbName, dbPath: mongoDbPath })
  console.log(`[dev] mongod ready at ${mongod.getUri(mongoDbName)}`)
  console.log(`[dev] data directory: ${mongoDbPath}`)
}

/*
 * Run Next's own CLI with this Node binary instead of resolving `next` through
 * a shell: a shell would put cmd.exe between us and the server, and on Windows
 * that wrapper outlives Ctrl+C and keeps port 3000 taken.
 */
const require = createRequire(import.meta.url)
const nextBin = join(dirname(require.resolve('next/package.json')), 'dist', 'bin', 'next')
const next = spawn(process.execPath, [nextBin, 'dev', ...process.argv.slice(2)], {
  cwd: repoRoot,
  stdio: 'inherit',
})

let stopping = false

/**
 * Stops the dev server. On Windows `next dev` runs the actual server as its own
 * child (`next/dist/server/lib/start-server.js`), and terminating the CLI does
 * not terminate that child: the orphan would keep port 3000 while this script
 * exits. Kill the tree instead. POSIX gets a plain SIGTERM, which the CLI
 * forwards.
 */
function stopNext() {
  if (next.exitCode !== null || !next.pid) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(next.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    next.kill('SIGTERM')
  }
}

/** Stops the dev server, then mongod, so the data files are flushed cleanly. */
async function shutdown(reason, exitCode = 0) {
  if (stopping) return
  stopping = true
  console.log(`\n[dev] ${reason}, stopping`)

  stopNext()
  if (mongod) {
    await mongod.stop().catch((error) => {
      console.error('[dev] failed to stop mongod cleanly:', error)
    })
  }
  process.exit(exitCode)
}

process.on('SIGINT', () => void shutdown('SIGINT received'))
process.on('SIGTERM', () => void shutdown('SIGTERM received'))

// `next dev` only exits on its own when it fails or is asked to stop, and the
// database should not outlive the server in either case.
next.on('exit', (code, signal) => {
  const reason = signal ? `next dev exited on ${signal}` : `next dev exited with code ${code}`
  void shutdown(reason, code ?? 0)
})
