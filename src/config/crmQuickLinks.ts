/**
 * Curated quick links for the advisor workspace: regulator, government and
 * official bank mortgage portals. Only well-known public entry pages belong
 * here; no internal tooling, affiliate links or lead forms. Labels live in
 * i18n under `crm.quickLinks.<id>`.
 */

export type CrmQuickLinkKind = 'regulator' | 'government' | 'bank'

export interface CrmQuickLink {
  id: string
  labelKey: string
  url: string
  kind: CrmQuickLinkKind
}

export const CRM_QUICK_LINKS: readonly CrmQuickLink[] = [
  {
    id: 'boiMortgage',
    labelKey: 'crm.quickLinks.boiMortgage',
    url: 'https://www.boi.org.il/information/interestrates/mortgage/',
    kind: 'regulator',
  },
  {
    id: 'boiCalculator',
    labelKey: 'crm.quickLinks.boiCalculator',
    url: 'https://www.boi.org.il/en/information-and-service-to-the-public/tools-and-calculators/nominal-effective-interest-rate-calculator/',
    kind: 'regulator',
  },
  {
    id: 'govFamilyMortgage',
    labelKey: 'crm.quickLinks.govFamilyMortgage',
    url: 'https://www.gov.il/he/pages/old_and_new_family_mortgage',
    kind: 'government',
  },
  {
    id: 'govMortgageHelp',
    labelKey: 'crm.quickLinks.govMortgageHelp',
    url: 'https://www.gov.il/he/Departments/General/mortgage_help_individuals',
    kind: 'government',
  },
  {
    id: 'leumiMortgage',
    labelKey: 'crm.quickLinks.leumiMortgage',
    url: 'https://mortgage.leumi.co.il/',
    kind: 'bank',
  },
  {
    id: 'hapoalimMortgage',
    labelKey: 'crm.quickLinks.hapoalimMortgage',
    url: 'https://www.bankhapoalim.co.il/mortgage',
    kind: 'bank',
  },
  {
    id: 'discountMortgage',
    labelKey: 'crm.quickLinks.discountMortgage',
    url: 'https://mortgage.discountbank.co.il/',
    kind: 'bank',
  },
]
