import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MongoClient } from 'mongodb'
import { parseMongoUris } from '@/server/auth/config'
import { connectFirstAvailable, mongoTargetLabel } from '@/server/auth/mongo'

const DEPLOYED = 'mongodb://atlas.example:27017/prod'
const LOCAL = 'mongodb://127.0.0.1:27017/dev'

/** Shared so two stand-ins compare equal; the log only reads the db name. */
const stubDb = () => ({ databaseName: 'test' })

/** A client stand-in; connectFirstAvailable only passes it through. */
function client(name: string) {
  return { name, db: stubDb } as unknown as MongoClient
}

afterEach(() => vi.restoreAllMocks())

describe('parseMongoUris', () => {
  it('tries the deployed URI first in development, the local one second', () => {
    expect(
      parseMongoUris({ NODE_ENV: 'development', MONGODB_URI: DEPLOYED, MONGODB_URI_LOCAL: LOCAL }),
    ).toEqual([DEPLOYED, LOCAL])
  })

  it('uses whichever URI is set on its own', () => {
    expect(parseMongoUris({ NODE_ENV: 'development', MONGODB_URI: DEPLOYED })).toEqual([DEPLOYED])
    expect(parseMongoUris({ NODE_ENV: 'development', MONGODB_URI_LOCAL: LOCAL })).toEqual([LOCAL])
    expect(parseMongoUris({ NODE_ENV: 'development' })).toEqual([])
  })

  it('drops duplicates, so one server is not waited for twice', () => {
    expect(
      parseMongoUris({ NODE_ENV: 'development', MONGODB_URI: LOCAL, MONGODB_URI_LOCAL: LOCAL }),
    ).toEqual([LOCAL])
  })

  it('treats blank values as unset', () => {
    expect(
      parseMongoUris({ NODE_ENV: 'development', MONGODB_URI: '  ', MONGODB_URI_LOCAL: LOCAL }),
    ).toEqual([LOCAL])
  })

  it('never falls back to the local database outside development', () => {
    // A production failover would write real rows into a database the deploy
    // does not know about, so production gets exactly one target.
    expect(parseMongoUris({ NODE_ENV: 'production', MONGODB_URI: DEPLOYED, MONGODB_URI_LOCAL: LOCAL })).toEqual([
      DEPLOYED,
    ])
    expect(parseMongoUris({ NODE_ENV: 'test', MONGODB_URI: DEPLOYED, MONGODB_URI_LOCAL: LOCAL })).toEqual([
      DEPLOYED,
    ])
  })

  it('still lets the local value stand in when the deployed one is blank', () => {
    expect(parseMongoUris({ NODE_ENV: 'production', MONGODB_URI: '', MONGODB_URI_LOCAL: LOCAL })).toEqual([
      LOCAL,
    ])
  })
})

describe('connectFirstAvailable', () => {
  it('returns the first target that answers without printing a second connection line', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const connect = vi.fn(async (uri: string) => client(uri))
    const result = await connectFirstAvailable([DEPLOYED, LOCAL], connect)
    expect(connect).toHaveBeenCalledTimes(1)
    expect(connect).toHaveBeenCalledWith(DEPLOYED)
    expect(result).toEqual(client(DEPLOYED))
    expect(log).not.toHaveBeenCalled()
  })

  it('uses the database the driver resolved in the fallback warning when the URI omits it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const uriWithoutDb = 'mongodb://atlas.example:27017'
    const connect = vi.fn(async (uri: string) => {
      if (uri === DEPLOYED) throw new Error('connect ECONNREFUSED')
      return { db: () => ({ databaseName: 'appdb' }) } as unknown as MongoClient
    })

    await connectFirstAvailable([DEPLOYED, uriWithoutDb], connect)

    expect(warn.mock.calls[1][0]).toContain('atlas.example:27017/appdb')
  })

  it('falls back to the next target and says which one it used', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const connect = vi.fn(async (uri: string) => {
      if (uri === DEPLOYED) throw new Error('connect ECONNREFUSED')
      return client(uri)
    })

    const result = await connectFirstAvailable([DEPLOYED, LOCAL], connect)

    expect(connect.mock.calls.map(([uri]) => uri)).toEqual([DEPLOYED, LOCAL])
    expect(result).toEqual(client(LOCAL))
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[0][0]).toContain(`unreachable, trying ${new URL(LOCAL).host}`)
    expect(warn.mock.calls[1][0]).toContain(`connected to the fallback ${new URL(LOCAL).host}`)
  })

  it('rethrows the last error when every target is unreachable', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const connect = vi.fn(async (uri: string) => {
      throw new Error(`unreachable: ${uri}`)
    })

    await expect(connectFirstAvailable([DEPLOYED, LOCAL], connect)).rejects.toThrow(
      `unreachable: ${LOCAL}`,
    )
    expect(connect).toHaveBeenCalledTimes(2)
    // One line naming every target that was tried, so a 500 in the browser is
    // explained in the terminal.
    expect(error.mock.calls[0][0]).toContain('no target answered')
    expect(error.mock.calls[0][0]).toContain(new URL(DEPLOYED).host)
    expect(error.mock.calls[0][0]).toContain(new URL(LOCAL).host)
  })

  it('reports a single target that fails without a fallback warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(
      connectFirstAvailable([DEPLOYED], async () => {
        throw new Error('connect ECONNREFUSED')
      }),
    ).rejects.toThrow('connect ECONNREFUSED')
    expect(warn).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledTimes(1)
    expect(error.mock.calls[0][0]).toContain(new URL(DEPLOYED).host)
  })
})

describe('mongoTargetLabel', () => {
  it('keeps the host and database and drops the credentials', () => {
    const label = mongoTargetLabel('mongodb://app:super-secret@atlas.example:27017/prod')
    expect(label).toBe('atlas.example:27017/prod')
    expect(label).not.toContain('super-secret')
  })

  it('uses the connected database name when the URI has no database path', () => {
    expect(mongoTargetLabel('mongodb://atlas.example:27017', 'appdb')).toBe('atlas.example:27017/appdb')
  })

  it('degrades to a generic label instead of echoing a malformed URI', () => {
    expect(mongoTargetLabel('not a uri')).toBe('the configured Mongo URI')
  })
})
