# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/refinanceProposal.spec.ts >> proposal layout 1440 en light
- Location: e2e/tests/ui/refinanceProposal.spec.ts:657:11

# Error details

```
Error: expect(received).toBeLessThanOrEqual(expected)

Expected: <= 1
Received:    137
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - generic "Price indexes" [ref=e3]:
      - generic [ref=e5]:
        - link "CPI 106 hiddentext Monthly change +0.4% ⭡ Yearly change +3.5% ⭡ The consumer price index tracks how the prices households pay for a basket of goods and services change · CPI is the index used to link mortgage tracks to inflation, so its rise grows the linked balance and the monthly payment" [ref=e6] [cursor=pointer]:
          - /url: https://google.com/search?q=מדד+המחירים+לצרכן
          - text: CPI 106
          - generic: hiddentext
          - generic [ref=e7]: Monthly change
          - text: +0.4% ⭡
          - generic [ref=e8]: Yearly change
          - text: +3.5% ⭡
          - generic [ref=e9]: The consumer price index tracks how the prices households pay for a basket of goods and services change · CPI is the index used to link mortgage tracks to inflation, so its rise grows the linked balance and the monthly payment
        - link "Residential input 106 hiddentext Monthly change +0.4% ⭡ Yearly change +3.5% ⭡ The residential construction input index tracks the cost of materials and labour for residential building · It drives the cost of building a new home, so it feeds new-build prices rather than a mortgage payment" [ref=e10] [cursor=pointer]:
          - /url: https://google.com/search?q=תשומה+בבניין+מגורים
          - text: Residential input 106
          - generic: hiddentext
          - generic [ref=e11]: Monthly change
          - text: +0.4% ⭡
          - generic [ref=e12]: Yearly change
          - text: +3.5% ⭡
          - generic [ref=e13]: The residential construction input index tracks the cost of materials and labour for residential building · It drives the cost of building a new home, so it feeds new-build prices rather than a mortgage payment
        - link "Commercial input 106 hiddentext Monthly change +0.4% ⭡ Yearly change +3.5% ⭡ The commercial and office construction input index tracks input costs for that sector · It drives building costs for commercial and office property rather than a mortgage payment" [ref=e14] [cursor=pointer]:
          - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
          - text: Commercial input 106
          - generic: hiddentext
          - generic [ref=e15]: Monthly change
          - text: +0.4% ⭡
          - generic [ref=e16]: Yearly change
          - text: +3.5% ⭡
          - generic [ref=e17]: The commercial and office construction input index tracks input costs for that sector · It drives building costs for commercial and office property rather than a mortgage payment
    - generic "Market prices" [ref=e18]:
      - generic [ref=e20]:
        - generic [ref=e21]:
          - generic [ref=e22]: TA-35
          - generic [ref=e23]:
            - generic [ref=e24]: 4,259.45
            - generic [ref=e25]: +0.95% ⭡
          - generic [ref=e26]: "TA-35: 4,259.45 (+0.95%) · Index level in points"
        - generic [ref=e27]:
          - generic [ref=e28]: GOLD
          - generic [ref=e29]:
            - generic [ref=e30]: $3,650.40
            - generic [ref=e31]: "-2.25% ⭣"
          - generic [ref=e32]: "GOLD: $3,650.40 (-2.25%) · COMEX front-month futures, above the spot price"
        - generic [ref=e33]:
          - generic [ref=e34]: USD/ILS
          - generic [ref=e35]:
            - generic [ref=e36]: ₪3.3641
            - generic [ref=e37]: "-0.43% ⭣"
          - generic [ref=e38]: "USD/ILS: ₪3.3641 (-0.43%)"
    - navigation [ref=e39]:
      - checkbox
      - link "Home" [ref=e41] [cursor=pointer]:
        - /url: /en
      - generic [ref=e42]:
        - list [ref=e43]:
          - listitem [ref=e44]:
            - link "Home" [ref=e45] [cursor=pointer]:
              - /url: /en
          - listitem [ref=e46]:
            - link "Our Services" [ref=e47] [cursor=pointer]:
              - /url: /en/services
          - listitem [ref=e48]:
            - button "Mortgage tools" [ref=e49] [cursor=pointer]
          - listitem [ref=e53]:
            - link "Articles" [ref=e54] [cursor=pointer]:
              - /url: /en/articles
          - listitem [ref=e55]:
            - link "Shop" [ref=e56] [cursor=pointer]:
              - /url: /en/shop
          - listitem [ref=e57]:
            - link "Contact Us" [ref=e58] [cursor=pointer]:
              - /url: /en/contact
          - generic [ref=e59]:
            - listitem [ref=e60]:
              - link [ref=e61] [cursor=pointer]:
                - /url: tel:0527729974
            - listitem [ref=e64]:
              - link [ref=e65] [cursor=pointer]:
                - /url: https://wa.me/972527729974?text=What's%20up%3F
            - listitem [ref=e68]:
              - link [ref=e69] [cursor=pointer]:
                - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
            - listitem [ref=e72]:
              - link [ref=e73] [cursor=pointer]:
                - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - list [ref=e76]:
          - listitem [ref=e77]:
            - link "Wishlist" [ref=e78] [cursor=pointer]:
              - /url: /en/shop/wishlist
            - link "Cart" [ref=e81] [cursor=pointer]:
              - /url: /en/shop/bag
          - listitem [ref=e86]:
            - button "Account" [ref=e88] [cursor=pointer]
    - main [ref=e92]:
      - main [ref=e93]:
        - generic [ref=e94]:
          - generic [ref=e95]:
            - link "Back to the comparison" [ref=e96] [cursor=pointer]:
              - /url: /en/compare
              - generic [aria-hidden] [ref=e97]: ←
              - text: Back to the comparison
            - heading "Mortgage refinancing" [level=1] [ref=e98]
            - paragraph [ref=e99]: Compare the existing mortgage with a new proposal. The calculation uses the balance, remaining payments and rate you enter; future rate changes use each track's recorded reset date and the change you enter, and indexed tracks use the system CPI assumption.
          - generic [ref=e101]:
            - tablist "Refinance proposals" [ref=e102]:
              - tab "Proposal 1 Dec 18, 2026" [selected] [ref=e103] [cursor=pointer]:
                - generic [ref=e104]: Proposal 1
                - generic [ref=e105]: Dec 18, 2026
              - button "Add proposal" [ref=e106] [cursor=pointer]
            - button "Sign in to save" [ref=e110] [cursor=pointer]
          - generic [ref=e113]:
            - generic [ref=e114]:
              - generic [ref=e116]:
                - heading "The existing mortgage" [level=2] [ref=e118]
                - link "Upload document" [ref=e119] [cursor=pointer]:
                  - /url: /en/login?next=/refinance
              - generic [ref=e121]:
                - generic [ref=e122]:
                  - generic [ref=e123]: Rate-change assumption
                  - button "More about the rate-change assumption" [ref=e125] [cursor=pointer]:
                    - generic [aria-hidden] [ref=e126]: "?"
                - generic [ref=e127]:
                  - textbox "Rate-change assumption More about the rate-change assumption pp" [ref=e128]: "0"
                  - generic [ref=e129]: pp
              - generic [ref=e130]:
                - group "Track 1" [ref=e131]:
                  - generic [ref=e133]:
                    - generic [ref=e134]:
                      - text: Track type
                      - combobox "Track type" [ref=e136] [cursor=pointer]:
                        - option "Unknown"
                        - option "Prime"
                        - option "Fixed non-indexed" [selected]
                        - option "Variable every 5 years non-indexed"
                        - option "Variable yearly non-indexed"
                        - option "Fixed CPI-indexed"
                        - option "Variable indexed every 5 years"
                        - option "Variable indexed yearly"
                    - generic [ref=e137]:
                      - text: Current principal balance
                      - generic [ref=e138]:
                        - textbox "Current principal balance ₪" [ref=e139]: 100,000
                        - generic [ref=e140]: ₪
                    - generic [ref=e141]:
                      - generic [ref=e142]:
                        - generic [ref=e143]: Balloon at maturity
                        - button "More about the balloon" [ref=e145] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e146]: "?"
                      - generic [ref=e147]:
                        - textbox "Balloon at maturity More about the balloon %" [ref=e148]
                        - generic [ref=e149]: "%"
                    - generic [ref=e150]:
                      - text: Current annual rate
                      - generic [ref=e151]:
                        - textbox "Current annual rate %" [ref=e152]: "6"
                        - generic [ref=e153]: "%"
                    - generic [ref=e154]:
                      - text: Remaining payments
                      - generic [ref=e155]:
                        - textbox "Remaining payments months" [ref=e156]: "120"
                        - generic [ref=e157]: months
                    - generic [ref=e158]:
                      - text: Repayment schedule
                      - combobox "Repayment schedule" [ref=e160] [cursor=pointer]:
                        - option "Unknown"
                        - option "Spitzer" [selected]
                        - option "Equal principal"
                  - button "Remove track" [ref=e161] [cursor=pointer]
                - group "Track 2" [ref=e164]:
                  - generic [ref=e166]:
                    - generic [ref=e167]:
                      - text: Track type
                      - combobox "Track type" [ref=e169] [cursor=pointer]:
                        - option "Unknown"
                        - option "Prime"
                        - option "Fixed non-indexed" [selected]
                        - option "Variable every 5 years non-indexed"
                        - option "Variable yearly non-indexed"
                        - option "Fixed CPI-indexed"
                        - option "Variable indexed every 5 years"
                        - option "Variable indexed yearly"
                    - generic [ref=e170]:
                      - text: Current principal balance
                      - generic [ref=e171]:
                        - textbox "Current principal balance ₪" [ref=e172]
                        - generic [ref=e173]: ₪
                    - generic [ref=e174]:
                      - generic [ref=e175]:
                        - generic [ref=e176]: Balloon at maturity
                        - button "More about the balloon" [ref=e178] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e179]: "?"
                      - generic [ref=e180]:
                        - textbox "Balloon at maturity More about the balloon %" [ref=e181]
                        - generic [ref=e182]: "%"
                    - generic [ref=e183]:
                      - text: Current annual rate
                      - generic [ref=e184]:
                        - textbox "Current annual rate %" [ref=e185]
                        - generic [ref=e186]: "%"
                    - generic [ref=e187]:
                      - text: Remaining payments
                      - generic [ref=e188]:
                        - textbox "Remaining payments months" [ref=e189]
                        - generic [ref=e190]: months
                    - generic [ref=e191]:
                      - text: Repayment schedule
                      - combobox "Repayment schedule" [ref=e193] [cursor=pointer]:
                        - option "Unknown"
                        - option "Spitzer" [selected]
                        - option "Equal principal"
                  - status [ref=e194]: "Missing: principal balance"
                  - button "Remove track" [ref=e195] [cursor=pointer]
              - button "Add track" [active] [ref=e199] [cursor=pointer]
            - tabpanel "Proposal 1 Dec 18, 2026" [ref=e202]:
              - generic [ref=e206]:
                - heading "The new proposal" [level=2] [ref=e207]
                - button "More about the proposal principal" [ref=e209] [cursor=pointer]:
                  - generic [aria-hidden] [ref=e210]: "?"
              - generic [ref=e211]:
                - generic [ref=e212]:
                  - generic [ref=e213]:
                    - generic [ref=e214]:
                      - generic [ref=e215]: Verified payoff fee
                      - button "More about the payoff fee" [ref=e217] [cursor=pointer]:
                        - generic [aria-hidden] [ref=e218]: "?"
                    - generic [ref=e219]:
                      - textbox "Verified payoff fee More about the payoff fee" [ref=e220]
                      - generic [aria-hidden] [ref=e221]: ₪
                  - group "How is the fee paid?" [ref=e222]:
                    - generic [ref=e224]:
                      - generic [ref=e225]:
                        - radio "In cash" [checked] [ref=e226]
                        - text: In cash
                      - generic [ref=e227]:
                        - radio "Capitalized into the loan" [ref=e228]
                        - text: Capitalized into the loan
                - generic [ref=e230]:
                  - heading "Staged draws More about staged draws" [level=3] [ref=e232]:
                    - generic [ref=e233]:
                      - generic [ref=e234]: Staged draws
                      - button "More about staged draws" [ref=e236] [cursor=pointer]:
                        - generic [aria-hidden] [ref=e237]: "?"
                  - button "Add draw" [ref=e238] [cursor=pointer]
              - generic [ref=e241]:
                - group "Track 1" [ref=e242]:
                  - generic [ref=e244]:
                    - generic [ref=e245]:
                      - text: Track type
                      - combobox "Track type" [ref=e247] [cursor=pointer]:
                        - option "Prime"
                        - option "Fixed non-indexed" [selected]
                        - option "Variable every 5 years non-indexed"
                        - option "Variable yearly non-indexed"
                        - option "Fixed CPI-indexed"
                        - option "Variable indexed every 5 years"
                        - option "Variable indexed yearly"
                    - generic [ref=e248]:
                      - text: Share of principal
                      - generic [ref=e249]:
                        - textbox "Share of principal %" [ref=e250]: "50"
                        - generic [ref=e251]: "%"
                    - generic [ref=e252]:
                      - text: Annual rate
                      - generic [ref=e253]:
                        - textbox "Annual rate %" [ref=e254]: "5"
                        - generic [ref=e255]: "%"
                    - generic [ref=e256]:
                      - generic [ref=e257]:
                        - generic [ref=e258]: Balloon at maturity
                        - button "More about the balloon" [ref=e260] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e261]: "?"
                      - generic [ref=e262]:
                        - textbox "Balloon at maturity More about the balloon %" [ref=e263]
                        - generic [ref=e264]: "%"
                    - generic [ref=e265]:
                      - text: New term
                      - generic [ref=e266]:
                        - textbox "New term years" [ref=e267]: "20"
                        - generic [ref=e268]: years
                    - generic [ref=e269]:
                      - text: Repayment schedule
                      - combobox "Repayment schedule" [ref=e271] [cursor=pointer]:
                        - option "Spitzer" [selected]
                        - option "Equal principal"
                  - paragraph [ref=e272]: "Track principal: ‏50,000 ‏₪"
                  - button "Remove track" [ref=e273] [cursor=pointer]
                - group "Track 2" [ref=e276]:
                  - generic [ref=e278]:
                    - generic [ref=e279]:
                      - text: Track type
                      - combobox "Track type" [ref=e281] [cursor=pointer]:
                        - option "Prime"
                        - option "Fixed non-indexed" [selected]
                        - option "Variable every 5 years non-indexed"
                        - option "Variable yearly non-indexed"
                        - option "Fixed CPI-indexed"
                        - option "Variable indexed every 5 years"
                        - option "Variable indexed yearly"
                    - generic [ref=e282]:
                      - text: Share of principal
                      - generic [ref=e283]:
                        - textbox "Share of principal %" [ref=e284]: "50"
                        - generic [ref=e285]: "%"
                    - generic [ref=e286]:
                      - text: Annual rate
                      - generic [ref=e287]:
                        - textbox "Annual rate %" [ref=e288]: "5"
                        - generic [ref=e289]: "%"
                    - generic [ref=e290]:
                      - generic [ref=e291]:
                        - generic [ref=e292]: Balloon at maturity
                        - button "More about the balloon" [ref=e294] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e295]: "?"
                      - generic [ref=e296]:
                        - textbox "Balloon at maturity More about the balloon %" [ref=e297]
                        - generic [ref=e298]: "%"
                    - generic [ref=e299]:
                      - text: New term
                      - generic [ref=e300]:
                        - textbox "New term years" [ref=e301]: "20"
                        - generic [ref=e302]: years
                    - generic [ref=e303]:
                      - text: Repayment schedule
                      - combobox "Repayment schedule" [ref=e305] [cursor=pointer]:
                        - option "Spitzer" [selected]
                        - option "Equal principal"
                  - paragraph [ref=e306]: "Track principal: ‏50,000 ‏₪"
                  - button "Remove track" [ref=e307] [cursor=pointer]
              - button "Add track" [ref=e311] [cursor=pointer]
          - paragraph [ref=e314]: This is an estimate from the figures entered, not a bank offer, approval or commitment. The payoff fee must come from an official statement; the system never invents a missing fee.
    - contentinfo [ref=e315]:
      - generic [ref=e316]:
        - generic [ref=e317]: makeyev finance © 2026
        - generic [ref=e318]:
          - paragraph [ref=e319]:
            - link "Home" [ref=e320] [cursor=pointer]:
              - /url: /en
          - text: ·
          - paragraph [ref=e321]:
            - link "Our Services" [ref=e322] [cursor=pointer]:
              - /url: /en/services
          - text: ·
          - paragraph [ref=e323]:
            - link "Mortgage Calculator" [ref=e324] [cursor=pointer]:
              - /url: /en/calculators
          - text: ·
          - paragraph [ref=e325]:
            - link "Articles" [ref=e326] [cursor=pointer]:
              - /url: /en/articles
          - text: ·
          - paragraph [ref=e327]:
            - link "Contact Us" [ref=e328] [cursor=pointer]:
              - /url: /en/contact
      - generic [ref=e329]:
        - link [ref=e330] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link [ref=e333] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link [ref=e336] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link [ref=e339] [cursor=pointer]:
          - /url: tel:0527729974
  - alert [ref=e342]
```

# Test source

```ts
  107 |   get saved() { return this.page.getByTestId('save-refinance-saved') }
  108 |   /** Saved mixes render as one button each, labelled with the mix name. */
  109 |   loadMixButton(id: string) { return this.page.getByTestId(`refinance-load-mix-${id}`) }
  110 |   get addExistingTrack() { return this.page.getByTestId('refinance-add-track') }
  111 |   get addProposed() { return this.page.getByTestId('refinance-add-proposed-track') }
  112 |   get addProposalPlan() { return this.page.getByTestId('refinance-add-proposal') }
  113 |   /** The proposed-side editor panel, shared by every offer. */
  114 |   get proposedPanel() { return this.page.locator('#refinance-proposal-panel') }
  115 |   /** The comparison grid's cards, one per ready offer. */
  116 |   get proposalResults() { return this.page.locator('[data-testid^="refinance-proposal-result-"]') }
  117 |   /** Cards currently carrying the best-value marker (the attribute is on the card). */
  118 |   get proposalBestBadges() {
  119 |     return this.page.locator('[data-testid^="refinance-proposal-result-"][data-best-proposal="true"]')
  120 |   }
  121 |   get existingTotalBalance() { return this.page.getByTestId('refinance-existing-total-balance') }
  122 |   get activeProposalResult() { return this.page.getByTestId('refinance-active-proposal-result') }
  123 |   get activeProposedPayment() { return this.page.getByTestId('refinance-active-proposed-payment') }
  124 |   get activeProposedInterest() { return this.page.getByTestId('refinance-active-proposed-interest') }
  125 |   /** Wait for the staggered card entrance, so geometry is measured settled. */
  126 |   async waitForResultMotion() {
  127 |     await this.page.getByTestId('refinance-proposal-comparison').evaluate(async (section) => {
  128 |       await Promise.all(
  129 |         section
  130 |           .getAnimations({ subtree: true })
  131 |           .map((animation) => animation.finished.catch(() => undefined)),
  132 |       )
  133 |     })
  134 |   }
  135 | 
  136 |   async proposalResultBoxes() {
  137 |     return this.proposalResults.evaluateAll((elements) =>
  138 |       elements.map((element) => {
  139 |         const box = element.getBoundingClientRect()
  140 |         return { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width) }
  141 |       }),
  142 |     )
  143 |   }
  144 |   proposalTabName(index: number) { return this.page.getByTestId(`refinance-proposal-name-${index}`) }
  145 |   proposalTabDate(index: number) { return this.page.getByTestId(`refinance-proposal-date-${index}`) }
  146 |   get proposalTabs() { return this.page.getByTestId('refinance-proposal-tabs') }
  147 |   get feeLabel() { return this.page.getByTestId('refinance-fee-label') }
  148 |   get feeModeLabel() { return this.page.getByTestId('refinance-fee-mode-label') }
  149 |   /**
  150 |    * The proposal row's boxes in one synchronous read. Reading them with
  151 |    * separate boundingBox calls let a page scroll land between measurements and
  152 |    * made controls on one line look misaligned.
  153 |    */
  154 |   async proposalRowBoxes(index: number) {
  155 |     return this.page.evaluate((tabIndex) => {
  156 |       const rect = (testId: string) => {
  157 |         const box = document.querySelector(`[data-testid="${testId}"]`)!.getBoundingClientRect()
  158 |         return { x: box.x, y: box.y, width: box.width, height: box.height }
  159 |       }
  160 |       return {
  161 |         remove: rect(`refinance-remove-proposal-${tabIndex}`),
  162 |         tab: rect(`refinance-proposal-tab-${tabIndex}`),
  163 |         name: rect(`refinance-proposal-name-${tabIndex}`),
  164 |         date: rect(`refinance-proposal-date-${tabIndex}`),
  165 |       }
  166 |     }, index)
  167 |   }
  168 |   proposalTab(index: number) { return this.page.getByTestId(`refinance-proposal-tab-${index}`) }
  169 |   proposalResult(index: number) { return this.page.getByTestId(`refinance-proposal-result-${index}`) }
  170 |   removeProposal(index: number) { return this.page.getByTestId(`refinance-remove-proposal-${index}`) }
  171 |   get existingPayment() { return this.page.getByTestId('refinance-existing-payment') }
  172 |   get existingInterest() { return this.page.getByTestId('refinance-existing-interest') }
  173 |   get resetStep() { return this.page.getByTestId('refinance-reset-step') }
  174 |   get resetLabel() { return this.page.locator('label[for="refinance-reset-step"] .label-help-row') }
  175 |   get feeLabelRow() { return this.feeLabel.locator('xpath=..') }
  176 |   get feeModeOptions() { return this.page.getByTestId('refinance-fee-mode-options') }
  177 |   get existingType() { return this.page.getByTestId('refinance-type-1') }
  178 |   get nextReset() { return this.page.getByTestId('refinance-next-reset-1') }
  179 |   get existingBalloon() { return this.page.getByTestId('refinance-balloon-1') }
  180 |   get proposedBalloon() { return this.page.getByTestId('refinance-proposed-balloon-1') }
  181 |   get existingBalloonDue() { return this.page.getByTestId('refinance-existing-balloon') }
  182 |   get proposedBalloonDue() { return this.page.getByTestId('refinance-proposed-balloon-due') }
  183 |   get balloonNote() { return this.page.getByTestId('refinance-balloon-note') }
  184 |   /** Document-relative box of the existing add-track control, so a click that
  185 |    *  scrolls the page does not read as movement in a before/after comparison. */
  186 |   async addExistingTrackDocumentBox() {
  187 |     return this.addExistingTrack.evaluate((element) => {
  188 |       const rect = element.getBoundingClientRect()
  189 |       return { y: rect.y + window.scrollY }
  190 |     })
  191 |   }
  192 |   async addExisting() {
  193 |     await this.page.getByTestId('refinance-track-1').locator('xpath=ancestor::section').getByRole('button', { name: /^(הוסף מסלול|Add track)$/ }).click()
  194 |   }
  195 |   async removeExisting(index: number) {
  196 |     await this.page.getByTestId(`refinance-track-${index}`).getByRole('button').click()
  197 |   }
  198 |   existingBalance(index: number) { return this.page.getByTestId(`refinance-balance-${index}`) }
  199 |   async expectAlignedTracks() {
  200 |     // The existing column reserves a row for the saved-mixes chips while they
  201 |     // load; measuring before it settles compared a loading column against a
  202 |     // loaded one and read as track misalignment.
  203 |     await expect(this.page.getByTestId('refinance-mix-skeleton')).toHaveCount(0)
  204 |     for (const index of [1, 2]) {
  205 |       const existing = await this.page.getByTestId(`refinance-track-${index}`).boundingBox()
  206 |       const proposed = await this.page.getByTestId(`refinance-proposed-track-${index}`).boundingBox()
> 207 |       expect(Math.abs(existing!.y - proposed!.y)).toBeLessThanOrEqual(1)
      |                                                   ^ Error: expect(received).toBeLessThanOrEqual(expected)
  208 |     }
  209 |     await expect(this.page.getByTestId('refinance-load-mix-empty')).toHaveCount(0)
  210 |   }
  211 |   /** Both sides' track cards keep the column's full width even when one list is
  212 |    *  longer. A shorter list used to spawn an implicit second grid column, which
  213 |    *  narrowed its tracks and pushed its add control to the far edge. */
  214 |   async expectTrackCardWidthsMatch() {
  215 |     const existing = await this.page.getByTestId('refinance-track-1').boundingBox()
  216 |     const proposed = await this.page.getByTestId('refinance-proposed-track-1').boundingBox()
  217 |     expect(Math.abs(existing!.width - proposed!.width)).toBeLessThanOrEqual(1)
  218 |   }
  219 |   /** Each add-track control follows its own column's last track, not the
  220 |    *  other column's count. */
  221 |   async expectAddControlsUnderLists(existingCount: number, proposedCount: number) {
  222 |     const lastExisting = await this.page.getByTestId(`refinance-track-${existingCount}`).boundingBox()
  223 |     const lastProposed = await this.page
  224 |       .getByTestId(`refinance-proposed-track-${proposedCount}`)
  225 |       .boundingBox()
  226 |     const existing = await this.addExistingTrack.boundingBox()
  227 |     const proposed = await this.addProposed.boundingBox()
  228 | 
  229 |     expect(existing!.y).toBeGreaterThan(lastExisting!.y + lastExisting!.height - 1)
  230 |     // "Just below": one row gap, not a stack of empty shared rows.
  231 |     expect(existing!.y - (lastExisting!.y + lastExisting!.height)).toBeLessThanOrEqual(40)
  232 |     expect(proposed!.y).toBeGreaterThan(lastProposed!.y + lastProposed!.height - 1)
  233 |     // The longer column's button is the lower one; the shorter one does not move.
  234 |     expect(existing!.y).toBeLessThan(proposed!.y - 1)
  235 |   }
  236 |   /** The reset assumption and the payoff fee start on the same desktop line. */
  237 |   async expectFooterFieldsAligned() {
  238 |     const reset = await this.resetStep.boundingBox()
  239 |     const fee = await this.fee.boundingBox()
  240 |     expect(Math.abs(reset!.y - fee!.y)).toBeLessThanOrEqual(1)
  241 |   }
  242 |   /** Each offer card is a two-line block: name above, creation date below. */
  243 |   async expectOfferCard(index = 1) {
  244 |     const name = await this.proposalTabName(index).boundingBox()
  245 |     const date = await this.proposalTabDate(index).boundingBox()
  246 |     expect(date!.y).toBeGreaterThan(name!.y + name!.height - 1)
  247 |     await expect(this.proposalTabName(index)).not.toHaveText('')
  248 |     await expect(this.proposalTabDate(index)).not.toHaveText('')
  249 |     const card = await this.proposalTab(index).boundingBox()
  250 |     expect(card!.height).toBeGreaterThanOrEqual(60)
  251 |   }
  252 |   /** The reset and fee labels sit on the same desktop line at the same height. */
  253 |   async expectFooterLabelsAligned() {
  254 |     const reset = await this.resetLabel.boundingBox()
  255 |     const fee = await this.feeLabelRow.boundingBox()
  256 |     expect(Math.abs(reset!.y - fee!.y)).toBeLessThanOrEqual(1)
  257 |     expect(Math.abs(reset!.height - fee!.height)).toBeLessThanOrEqual(1)
  258 |   }
  259 |   /** The fee-mode question shares the fee label's line and type size, while
  260 |    *  the radio row is vertically centred on the fee amount field. */
  261 |   async expectFeeModeOptionsCenteredOnFeeInput() {
  262 |     const feeLabel = await this.feeLabel.boundingBox()
  263 |     const modeLabel = await this.feeModeLabel.boundingBox()
  264 |     expect(Math.abs(feeLabel!.y - modeLabel!.y)).toBeLessThanOrEqual(1)
  265 |     const centers = await this.page.evaluate(() => {
  266 |       const box = (selector: string) =>
  267 |         document.querySelector(selector)!.getBoundingClientRect()
  268 |       const input = box('[data-testid="refinance-fee"]')
  269 |       const options = box('[data-testid="refinance-fee-mode-options"]')
  270 |       return {
  271 |         input: input.y + input.height / 2,
  272 |         options: options.y + options.height / 2,
  273 |       }
  274 |     })
  275 |     expect(Math.abs(centers.input - centers.options)).toBeLessThanOrEqual(1)
  276 |     const sizes = await this.page.evaluate(() => {
  277 |       const fee = document.querySelector('[data-testid="refinance-fee-label"]')!
  278 |       const mode = document.querySelector('[data-testid="refinance-fee-mode-label"]')!
  279 |       return [getComputedStyle(fee).fontSize, getComputedStyle(mode).fontSize]
  280 |     })
  281 |     expect(sizes[0]).toBe(sizes[1])
  282 |   }
  283 |   get metrics() { return this.page.getByTestId('refinance-cost-metrics') }
  284 |   get metricExistingCost() { return this.page.getByTestId('refinance-metric-existing-cost') }
  285 |   get metricProposedCost() { return this.page.getByTestId('refinance-metric-proposed-cost') }
  286 |   get metricExistingDuration() { return this.page.getByTestId('refinance-metric-existing-duration') }
  287 |   get metricProposedDuration() { return this.page.getByTestId('refinance-metric-proposed-duration') }
  288 |   proposalCost(index: number) { return this.page.getByTestId(`refinance-proposal-cost-${index}`) }
  289 |   proposalDuration(index: number) { return this.page.getByTestId(`refinance-proposal-duration-${index}`) }
  290 |   get drawsPanel() { return this.page.getByTestId('refinance-draws') }
  291 |   get addDraw() { return this.page.getByTestId('refinance-add-draw') }
  292 |   get drawTotals() { return this.page.getByTestId('refinance-draw-totals') }
  293 |   get drawRows() { return this.page.locator('[data-testid^="refinance-draw-row-"]') }
  294 |   drawTrack(index: number) { return this.page.getByTestId(`refinance-draw-track-${index}`) }
  295 |   drawMonth(index: number) { return this.page.getByTestId(`refinance-draw-month-${index}`) }
  296 |   drawAmount(index: number) { return this.page.getByTestId(`refinance-draw-amount-${index}`) }
  297 |   drawRemove(index: number) { return this.page.getByTestId(`refinance-draw-row-${index}`).getByRole('button') }
  298 |   drawError(index: number) { return this.page.getByTestId(`refinance-draw-error-${index}`) }
  299 |   async addStagedDraw(month: string, amount: string) {
  300 |     await this.addDraw.click()
  301 |     const index = await this.drawRows.count()
  302 |     await this.drawMonth(index).fill(month)
  303 |     await this.drawAmount(index).fill(amount)
  304 |     await this.drawAmount(index).blur()
  305 |   }
  306 |   proposedShare(index: number) { return this.page.getByTestId(`refinance-proposed-share-${index}`) }
  307 |   proposedAmount(index: number) { return this.page.getByTestId(`refinance-proposed-amount-${index}`) }
```