import { describe, expect, it } from 'vitest'
import { autostartTarget } from '../../scripts/dev.mjs'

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


