/**
 * Inline local CSS @import rules before Tailwind runs.
 *
 * Tailwind appends variant utilities (hover:, focus:, responsive prefixes)
 * to the end of the PostCSS root that contains its directives. If Next
 * resolves split CSS files after PostCSS, those variants land before the
 * imported legacy rules and their cascade order changes. Inlining the local
 * entry imports here keeps one PostCSS root and the original cascade.
 *
 * Only plain local imports at the top of a file are supported (the form used
 * by src/styles/globals.css). External URLs, media queries and layer imports
 * are left untouched for the bundler.
 */
const fs = require('node:fs')
const path = require('node:path')
const postcss = require('postcss')

function inlineFile(file, seen) {
  const resolved = path.resolve(file)
  if (seen.has(resolved)) return []
  seen.add(resolved)

  const root = postcss.parse(fs.readFileSync(resolved, 'utf8'), { from: resolved })
  inlineImports(root, path.dirname(resolved), seen)
  return root.nodes
}

function inlineImports(root, dir, seen) {
  root.walkAtRules('import', (rule) => {
    const match = /^['"](.+\.css)['"]$/.exec(rule.params.trim())
    if (!match) return
    const target = path.resolve(dir, match[1])
    if (!fs.existsSync(target)) return
    rule.replaceWith(inlineFile(target, seen))
  })
}

const plugin = {
  postcssPlugin: 'makeyev-inline-local-css-imports',
  Once(root, { result }) {
    const from = result.opts.from
    if (!from) return
    const resolved = path.resolve(from)
    const seen = new Set([resolved])
    inlineImports(root, path.dirname(resolved), seen)
  },
}

module.exports = plugin
