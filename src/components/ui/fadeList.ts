/**
 * The pure half of `FadeList`: which rows left the list between two renders,
 * and whether that is few enough to fade out.
 *
 * A filter or a page change usually drops every row at once. Holding all of
 * them on screen for the exit beat makes the page look like it doubled, so
 * past `limit` rows the removal stays instant.
 */
export const FADE_EXIT_LIMIT = 2

export interface DroppedEntry<T> {
  key: string
  item: T
}

export function droppedEntries<T>(
  before: Map<string, T>,
  after: Map<string, T>,
  limit: number = FADE_EXIT_LIMIT,
): DroppedEntry<T>[] {
  const dropped: DroppedEntry<T>[] = []
  before.forEach((item, key) => {
    if (!after.has(key)) dropped.push({ key, item })
  })
  if (dropped.length === 0 || dropped.length > limit) return []
  return dropped
}
