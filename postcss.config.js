const inlineLocalImports = require('./scripts/postcss-inline-imports.cjs')

module.exports = {
  plugins: [
    inlineLocalImports,
    require('tailwindcss')(),
    require('autoprefixer')(),
  ],
}
