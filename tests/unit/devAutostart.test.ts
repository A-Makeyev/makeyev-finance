import { describe, expect, it } from 'vitest'
import { autostartTarget, mongoLabel, nextEnvFor } from '../../scripts/dev.mjs'

/**
 * What `npm run dev` is allowed to start. Starting a mongod is only useful when
 * MONGODB_URI_LOCAL names a loopback database the app will actually fall back
 * to, so these cases are the difference between a working offline login and a
 * process that looks like a fix but is never used.
 */
describe('autostartTarget', () => {
  it('uses the port and database the local URI names', () => {
    expect(autostartTarget('mongodb://127.0.0.1:27018/devdb')).toEqual({
      host: '127.0.0.1',
      port: 27018,
      dbName: 'devdb',
    })
  })

  it('defaults to 27017 and the "dev" database, as scripts/dev-mongo.mjs does', () => {
    expect(autostartTarget('mongodb://localhost')).toEqual({
      host: 'localhost',
      port: 27017,
      dbName: 'dev',
    })
  })

  it('accepts the IPv6 loopback', () => {
    expect(autostartTarget('mongodb://[::1]:27017/dev')).toEqual({
      host: '::1',
      port: 27017,
      dbName: 'dev',
    })
  })

  it('never starts a database for a URI that points somewhere else', () => {
    expect(autostartTarget('mongodb+srv://app:secret@cluster.example/dev')).toBeNull()
    expect(autostartTarget('mongodb://db.internal:27017/dev')).toBeNull()
  })

  it('ignores missing, blank and malformed values', () => {
    expect(autostartTarget(undefined)).toBeNull()
    expect(autostartTarget('   ')).toBeNull()
    expect(autostartTarget('not a uri')).toBeNull()
    expect(autostartTarget('https://127.0.0.1:27017/dev')).toBeNull()
  })
})

/** The dev log is read by a person, so it must not echo a credential. */
describe('mongoLabel', () => {
  it('keeps the host and database and drops the credentials', () => {
    expect(mongoLabel('mongodb://app:super-secret@atlas.example:27017/prod')).toBe(
      'atlas.example:27017/prod',
    )
    expect(mongoLabel('mongodb://app:super-secret@atlas.example:27017/prod')).not.toContain(
      'super-secret',
    )
  })

  it('degrades to a generic label instead of echoing malformed input', () => {
    expect(mongoLabel('not a uri')).toBe('the configured Mongo URI')
  })
})

/**
 * When the real database did not answer, the app must not retry it and wait out
 * the same timeout again; the child gets the local database as its only target.
 */
describe('nextEnvFor', () => {
  const LOCAL = 'mongodb://127.0.0.1:27017/dev'
  const REAL = 'mongodb://atlas.example:27017/prod'

  it('hands the environment through when the real database is in use', () => {
    const env = { MONGODB_URI: REAL, MONGODB_URI_LOCAL: LOCAL }
    expect(nextEnvFor(env, { useLocalDirectly: false, localUri: LOCAL })).toBe(env)
  })

  it('leaves every unrelated variable alone', () => {
    const env = { MONGODB_URI: REAL, MONGODB_URI_LOCAL: LOCAL, BETTER_AUTH_SECRET: 'x'.repeat(32) }
    expect(nextEnvFor(env, { useLocalDirectly: true, localUri: LOCAL }).BETTER_AUTH_SECRET).toBe(
      env.BETTER_AUTH_SECRET,
    )
  })

  it('points the app at the local database only, skipping the known-dead primary', () => {
    const env = { MONGODB_URI: REAL, MONGODB_URI_LOCAL: LOCAL }
    expect(nextEnvFor(env, { useLocalDirectly: true, localUri: LOCAL })).toEqual({
      MONGODB_URI: '',
      MONGODB_URI_LOCAL: LOCAL,
    })
  })

  it('does not blank anything when there is no local URI to point at', () => {
    const env = { MONGODB_URI: REAL }
    expect(nextEnvFor(env, { useLocalDirectly: true, localUri: undefined })).toBe(env)
  })
})
