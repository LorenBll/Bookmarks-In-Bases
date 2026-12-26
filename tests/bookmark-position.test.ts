import { describe, expect, it } from 'vitest'
import type { App } from 'obsidian'
import { NullValue, NumberValue, TFile } from 'obsidian'
import { getBookmarkValues } from '../src/bookmarks'
import { registerBookmarkFormulas } from '../src/formulas'
import type { BasesInstanceFunc, BookmarkNode } from '../src/types'

function createApp(items: BookmarkNode[]): App {
  return {
    internalPlugins: {
      getPluginById: (id: string) => (id === 'bookmarks' ? { instance: { items } } : null),
    },
    vault: {
      getAbstractFileByPath: () => null,
    },
  } as unknown as App
}

const highlighter = { highlightBookmark: async () => {} }

describe('getBookmarkValues', () => {
  it('returns matching bookmarks in Bookmarks-panel order with zero-based positions', () => {
    const items: BookmarkNode[] = [
      {
        type: 'group',
        title: 'Group',
        items: [
          { type: 'file', path: 'a.md', title: 'Second' },
          { type: 'file', path: 'b.md', title: 'Other' },
        ],
      },
      { type: 'file', path: 'c.md', title: 'Third' },
      { type: 'file', path: 'a.md', title: 'Fourth' },
    ]
    const app = createApp(items)
    const file = new TFile('a.md')

    const values = getBookmarkValues(app, file, highlighter)

    expect(values.map((v) => v.finalTitle)).toEqual(['Second', 'Fourth'])
    expect(values.map((v) => v.position)).toEqual([0, 3])
  })

  it('counts non-file bookmark entries when assigning positions', () => {
    const items: BookmarkNode[] = [
      { type: 'search', title: 'Search' },
      { type: 'folder', path: 'Folder' },
      { type: 'file', path: 'a.md', title: 'Note' },
    ]
    const app = createApp(items)
    const file = new TFile('a.md')

    const values = getBookmarkValues(app, file, highlighter)

    expect(values).toHaveLength(1)
    expect(values[0]?.position).toBe(2)
  })

  it('deduplicates by full path, keeping the first occurrence and position', () => {
    const items: BookmarkNode[] = [
      {
        type: 'group',
        title: 'Group',
        items: [
          { type: 'file', path: 'a.md', title: 'Note' },
          { type: 'file', path: 'a.md', title: 'Note' },
        ],
      },
    ]
    const app = createApp(items)
    const file = new TFile('a.md')

    const values = getBookmarkValues(app, file, highlighter)

    expect(values.map((v) => v.position)).toEqual([0])
  })

  it('exposes bookmark.position() as a numeric value or null for non-bookmarks', () => {
    const app = createApp([{ type: 'file', path: 'a.md', title: 'Note' }])
    const registrations: Array<{ type: unknown; func: BasesInstanceFunc }> = []
    registerBookmarkFormulas(
      {
        registerInstanceFunc: (type: unknown, func: BasesInstanceFunc) => {
          registrations.push({ type, func })
        },
      },
      app,
    )
    const positionFunc = registrations.find((entry) => entry.func.name === 'position')?.func
    expect(positionFunc).toBeDefined()

    const value = getBookmarkValues(app, new TFile('a.md'), highlighter)[0]
    const result = positionFunc?.applyWithContext({}, value)
    expect(result).toBeInstanceOf(NumberValue)
    expect((result as NumberValue).value).toBe(0)
    expect(positionFunc?.applyWithContext({}, NullValue.value)).toBe(NullValue.value)
  })
})
