import { describe, expect, it } from 'vitest'
import { droppedEntries, FADE_EXIT_LIMIT } from '@/components/ui/fadeList'

function map<T>(entries: [string, T][]): Map<string, T> {
  return new Map(entries)
}

describe('droppedEntries', () => {
  it('returns nothing when no row left', () => {
    const before = map([
      ['a', 1],
      ['b', 2],
    ])
    expect(droppedEntries(before, before)).toEqual([])
  })

  it('returns the one row that left, with its item', () => {
    const before = map([
      ['a', 1],
      ['b', 2],
    ])
    const after = map([['a', 1]])
    expect(droppedEntries(before, after)).toEqual([{ key: 'b', item: 2 }])
  })

  it('fades out exactly the limit and stays instant one row past it', () => {
    const before = map([
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ])
    expect(droppedEntries(before, map([['a', 1]]))).toHaveLength(FADE_EXIT_LIMIT)
    expect(droppedEntries(before, map([]))).toEqual([])
  })

  it('ignores rows that were added', () => {
    const before = map([['a', 1]])
    const after = map([
      ['a', 1],
      ['b', 2],
    ])
    expect(droppedEntries(before, after)).toEqual([])
  })

  it('is empty when the list starts empty', () => {
    expect(droppedEntries(map([]), map([]))).toEqual([])
  })
})
