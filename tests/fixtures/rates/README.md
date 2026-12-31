# Rate workbook fixtures

Pinned snapshots of the Bank of Israel's official mortgage-rate workbooks.

## Average-rate tables (downloaded 2026-10-19)

- `pribmash-2026-10-19.xls` - CPI-indexed mortgages
  (`https://www.boi.org.il/boi_files/Pikuah/pribmash.xls`)
- `mashfix-2026-10-19.xls` - non-indexed mortgages
  (`https://www.boi.org.il/boi_files/Pikuah/mashfix.xls`)

`tests/unit/ratesParse.test.ts` asserts the exact current row and bucket values
from these files, so a parser change that silently reads the wrong column fails
before the page can show a wrong rate.

## Track-type default-rate tables (downloaded 2026-12-31)

- `n11a-2026-11.xls` - CPI-indexed mortgages, reporting month 2026-11 (sheet
  `L11.1`, `https://www.boi.org.il/boi_files/Pikuah/n11a.xls`)
- `n11b-2026-11.xls` - unindexed mortgages, reporting month 2026-11 (sheet
  `L11.2`, `https://www.boi.org.il/boi_files/Pikuah/n11b.xls`)

Source page (updated monthly):
`https://www.boi.org.il/roles/statistics/banking/housing_cred/xls_report`.
`tests/unit/trackDefaultRates.test.ts` asserts the exact fixed and variable
defaults from these files: fixed 4.78, variable 4.37, fixedIndexed 3.35,
variableIndexed 3.26.

These are real BIFF8 workbooks and are never fetched by tests. To refresh them,
download the two live files and update the reporting month in the file names and
in the parser test. Check the new header row and column positions first: if the
BOI changes the layout, the fixture should stay on the known-good version until
the parser and UI are updated.
