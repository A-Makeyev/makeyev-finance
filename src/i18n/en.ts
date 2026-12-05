import type { Translation } from './he'

/**
 * English locale. Strings marked in the migration checklist as "dormant
 * English branches" were transcribed verbatim from the legacy source
 * (contact.js modal copy, offline banner, submit labels, param fallbacks);
 * calculator translations are professional new copy (the legacy calculator
 * was Hebrew-only).
 */
export const en: { translation: Translation } = {
  translation: {
    meta: {
      homeTitle: 'Makeyev Finance',
      homeDescription:
        'Mortgage and financial advice: a mortgage calculator, articles and financial guidance.',
      servicesTitle: 'Our Services - Makeyev Finance',
      calculatorsTitle: 'Mortgage Calculator | Makeyev Finance',
      articlesTitle: 'Articles - Makeyev Finance',
      articlesDescription:
        'Articles and guides on mortgages and finance: prepayment penalties, track mixes and more.',
      articlesMovingChecklistDescription:
        'A moving checklist: electricity, water, arnona, gas and building committee accounts, photographing meters on moving day, the documents to gather, and returning deposits.',
      articlesPrepaymentDescription:
        'When the prepayment penalty applies: prime tracks are always exempt, rate-reset tracks have an exit point, fixed-rate tracks may be charged, and the discount grows after 3 and 5 years.',
      articlesTrackTypesDescription:
        'A guide to mortgage track types: prime, fixed non-indexed and variable, CPI indexation, Spitzer versus equal principal, and why a mix of tracks balances certainty against cost.',
      articlesMortgageDecisionsDescription:
        'Three practical mortgage questions: what each ready-made mix contains and what risk it carries, which track to prepay first, and Spitzer versus equal principal as a whole-loan decision.',
      contactTitle: 'Contact Us - Makeyev Finance',
      ratesTitle: 'Average Mortgage Rates | Makeyev Finance',
      ratesDescription:
        'Bank of Israel average rates on new mortgages by period to repayment, CPI-indexed and non-indexed.',
    },
    notFound: {
      metaTitle: 'Page not found | Makeyev Finance',
      title: 'Page not found',
      body: 'That address does not exist, or the page has moved somewhere else.',
      home: 'Back home',
      shop: 'Visit the shop',
    },
    nav: {
      home: 'Home',
      services: 'Our Services',
      calculators: 'Mortgage Calculator',
      tools: 'Mortgage tools',
      articles: 'Articles',
      shop: 'Shop',
      contact: 'Contact Us',
      switchLanguage: 'עברית',
      // Theme toggle labels describe the ACTION (what clicking switches to),
      // matching the sun/moon icon the user sees.
      darkMode: 'Dark mode',
      lightMode: 'Light mode',
    },
    offlineBanner: 'no internet connection',
    footer: {
      trademark: 'makeyev finance © {{year}}',
    },
    heroScrollCue: {
      aria: 'Scroll to the content below the banner',
    },
    home: {
      heroTitleLine1: 'Mortgage &',
      heroTitleLine2: 'Financial Advice',
      // Legacy parity: the hero underline stays Hebrew even in English
      // (the original index.html always rendered the Hebrew tagline there).
      heroSubtitle: 'ייעוץ משכנתאות ופיננסים',
      heroCta: 'Schedule a free consultation call',
      coursesTitle: 'Courses',
      sectionSubtitle: 'lorem ipsums sin omitt lorem ipsums sin omitt',
      courseIntermediate: 'intermediate',
      courseDegree: 'degree',
      coursePostGrad: 'post grad',
      courseBody:
        'asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd asd',
      campusTitle: 'Global campus',
      cityNewYork: 'new york',
      cityLondon: 'london',
      cityWashington: 'washington',
      facilitiesTitle: 'facilities',
      facilityLibrary: 'world class library',
      facilityPlayground: 'largest playground',
      facilityCafeteria: 'huge ass cafeteria',
      shortBody: 'asd asd asd asd asd asd asd asd asd asd asd asd asd asd',
      testimonialKriso: 'Kriso',
      testimonialEsterbon: 'Esterbon',
      actionTitle: 'Schedule a free call now',
      actionCta: 'contact us',
    },
    services: {
      title: 'Our Services',
      subtitle: 'Lorem ipsum sin omitt Lorem ipsum sin omitt',
      cardTitle: 'Lorem ipsum dolor sit amet consectetur',
      cardBody:
        'distinctio officiis tenetur hic repellat? Voluptate quasi, ipsa debitis iste sint tempora doloremque distinctio quos? distinctio officiis tenetur hic repellat? Voluptate quasi, ipsa debitis iste sint tempora doloremque distinctio quos? lorem epsium omitti baguette du omelette du fromage',
      explore: 'explore now',
    },
    articles: {
      title: 'Articles',
      subtitle: 'Lorem ipsum sin omitt Lorem ipsum sin omitt',
      listHeading: 'All articles',
      prepayment: {
        title: 'Mortgage prepayment penalties',
        summary:
          'Prime tracks are always exempt, tracks that reset more than once a year have an exit point, fixed-rate tracks may be charged, and the discount grows after 3 and 5 years.',
        cta: 'Read the article',
      },
      movingChecklist: {
        title: 'What to transfer when you move apartments',
        summary:
          'A moving checklist: electricity, water, arnona, gas and building committee accounts, photographing meters on moving day, the documents to gather, and returning deposits.',
        cta: 'Read the article',
      },
      trackTypes: {
        title: 'Mortgage track types',
        summary:
          'The difference between prime, fixed non-indexed and variable tracks, how CPI indexation works, what Spitzer versus equal principal changes, and why tracks get mixed.',
        cta: 'Read the article',
      },
      mortgageDecisions: {
        title: 'The mortgage mix, prepayment order and amortization',
        summary:
          'What each ready-made mix contains and how to choose between them, which track to prepay first, and Spitzer versus equal principal as a whole-loan decision.',
        cta: 'Read the article',
      },
    },
    /* General educational content, not tied to any calculation. Both the
       calculator's collapsible note and the article page read these keys, so
       the four facts are written once per language. */
    education: {
      movingChecklist: {
        intro:
          "Moving is where small forgotten things get expensive: accounts left in the previous resident's name, meters nobody photographed, deposits left with the landlord. This list gathers what actually needs transferring, and in what order.",
        documentsLead:
          'Before you start: gather the documents every provider will ask for up front, instead of chasing them one at a time. Usually required: a signed lease or purchase agreement, the ID of both the outgoing and incoming resident, and often a photocopy of the ID including the sefach (the ID attachment page).',
        sections: {
          municipalities: {
            title: 'Municipal tax (arnona)',
            items: [
              'Close the arnona (municipal tax) account of the apartment you are leaving and switch the account to the new payer, in both apartments.',
              'Ask for written confirmation that the account was updated, and keep it.',
              'Note: if previous residents left without transferring the account, arnona debts can land on the owner or the new resident. Do not assume the account is in order - check it.',
            ],
          },
          utilities: {
            title: 'Electricity, water, gas and the building committee',
            items: [
              'Electricity: close the account and switch it to the new payer.',
              'Water: close the account and switch it to the new payer (per your local provider).',
              'Gas: close the account and switch it to the new payer.',
              'Building committee (vaad bayit): close the account and switch it to the new payer, via the committee or the management company.',
            ],
          },
          meters: {
            title: 'Photograph the meters on moving day',
            items: [
              'Photograph the electricity meter and the water meter on move-in day and on move-out day, with a clear reading.',
              "Why it matters: without a dated photo of the reading, you can end up billed for the previous or next occupant's usage.",
              "Document the apartment's condition with photos and video on move-in and move-out day, next to the meter shots, to prevent damage disputes.",
            ],
            callout:
              'Property owners: if outgoing residents leave without transferring accounts into their own names, and new residents do not register in time, the debt can land on you as the owner. Make sure the accounts were actually updated, not just "in process".',
          },
          logistics: {
            title: 'Mail, communications and parking',
            items: [
              'Mail: update the address and names with the services that send you important mail.',
              'TV, internet and phone: depends on the tenant - close or transfer as needed.',
              'Parking (if there is one): get a proper walkthrough of the parking arrangement (robotic parking, a lift, or stacked spaces) and hand over the parking chip.',
            ],
          },
          deposits: {
            title: 'Deposits',
            items: [
              'After confirming that no debts remain, return the deposits to the previous tenant.',
            ],
          },
        },
        timing:
          'Transferring accounts usually takes a few business days once submitted. Start early enough before your move date so the accounts actually switch on move-in day.',
        disclaimer:
          'This information is general and is not advice. Some services are handled per municipality, and requirements and channels may change - check with the provider for your address.',
        backToArticles: 'Back to all articles',
      },
      prepaymentPenalty: {
        title: 'About prepayment penalties',
        lead: 'A prepayment penalty is what the bank charges for repaying the mortgage before the term ends, as compensation for the profit locked into the loan.',
        facts: {
          prime: {
            title: 'Prime tracks: always exempt',
            text: 'Under Bank of Israel rules, a prime track is exempt from the prepayment penalty. Its rate follows the Bank of Israel rate, so the bank has no locked-in future profit to be compensated for.',
          },
          reset: {
            title: 'Rate resets: an exit point at every reset',
            text: 'A track with a contractual rate reset has an exit point: at every rate reset you can repay it without the discounting penalty (עמלת היוון). A track that resets at least once a year is exempt throughout; a less frequent reset is exempt on the reset date itself. Small operational fees may still apply.',
          },
          fixed: {
            title: 'Fixed-rate tracks: no exemption',
            text: 'A fixed-rate track has no exit point. If market rates at repayment time are lower than the rate fixed in the agreement, the bank may charge the discounting penalty.',
          },
          loyalty: {
            title: 'Loyalty discount: 20% off after 3 years, 30% after 5 years',
            text: 'After 3 years from the start of the loan the penalty is reduced by 20%, and after 5 years by 30%.',
          },
        },
        whyPrime:
          'The difference comes from prime already tracking the Bank of Israel variable rate, so the bank has no future profit locked into the agreement that early repayment takes away. On a fixed-rate track the bank committed to a fixed rate for years, and repaying early when market rates have fallen takes away that gap.',
        timing:
          'Before repaying early, ask the bank for the fee breakdown in writing and check when the next rate reset of the track falls ~ sometimes waiting for the reset saves the whole penalty.',
        disclaimer:
          'This information is general, does not depend on your calculation, and is not advice or an offer. The penalty is set by the loan agreement and by Bank of Israel rules.',
        articleLink: 'Read the full article',
        backToArticles: 'Back to all articles',
      },
      trackTypes: {
        intro:
          'Banks offer several types of track, and each behaves differently over the years. The differences between them decide how much your monthly payment is likely to move, when you can leave a track without a fee, and what happens to the debt itself when inflation rises. This is the part that actually matters when choosing a mortgage, more than any single number.',
        blocks: {
          title: 'The three building blocks, and where indexation fits',
          prime: {
            title: 'Prime',
            text: 'A variable rate made up of the Bank of Israel rate plus a fixed margin of about 1.5% that the banks add. When the Bank of Israel raises or lowers its rate (up to eight decisions a year), the payment on this track follows. Prime carries no prepayment penalty, so you can leave it at any time without a fee.',
          },
          fixed: {
            title: 'Fixed non-indexed',
            text: 'The rate is locked for the whole loan term, and the monthly payment does not change even when the market moves. The price of that certainty is a higher starting rate than the variable options. There is no penalty-free exit point here.',
          },
          variable: {
            title: 'Variable (not prime)',
            text: 'The rate resets at fixed intervals - every two, three or five years, depending on the track. Until the next reset it behaves like a fixed rate, and each reset is a real exit point: you can repay that part without the discounting penalty, refinance or close the mortgage. Its rate is based on a reference rate the bank sets, not on prime.',
          },
          indexed: {
            title: 'CPI indexation',
            text: 'Any of the tracks above can also be linked to the Consumer Price Index. Indexation does not only affect future payments - it grows the outstanding principal itself with inflation. For example: 3% annual indexation grows the remaining balance by roughly 3% that year, on top of the interest and the payments you make. That is a materially different risk from a non-indexed track at the same nominal rate.',
          },
        },
        primePenaltyNote:
          'We cover the penalty on the other track types, and when an exemption exit point exists, in a separate article:',
        prepaymentLink: 'Mortgage prepayment penalties',
        methods: {
          title: 'Spitzer versus equal principal',
          spitzer:
            'Spitzer (the standard amortization schedule): the total monthly payment stays constant, but its make-up shifts - early payments are mostly interest, later ones mostly principal.',
          equalPrincipal:
            'Equal principal: the principal part of the payment is constant, so the total payment starts higher and declines over time, as interest is charged on a shrinking balance.',
          note: 'This is a secondary distinction next to the choice of track type: it changes the pace of repayment over the years, not the nature of the risk. In the calculator you can pick the repayment method for each track separately.',
          deeperNote:
            'For the choice between the schedules as a borrower-level, whole-loan decision, plus two more practical decisions - which ready-made mix to start from and which track to prepay first - we wrote a follow-up article:',
          deeperLink: 'The mortgage mix, prepayment order and amortization',
        },
        mix: {
          title: 'Why tracks are mixed (the mix)',
          body: 'One mortgage can be split across several tracks, up to three in the calculator. Blending a fixed track with a variable one balances the certainty of a fixed payment against the lower cost of variable tracks, and so the exposure to rate changes.',
          limit:
            'The regulation is built on the same idea: under Bank of Israel rules, the variable-rate part of the loan may not exceed 66.66% of the total mortgage, which means at least a third (33.33%) must sit in a track whose rate is not variable. The calculator enforces that ceiling and warns when it is crossed.',
        },
        choosing: {
          title: 'How to think about the choice',
          body: 'There is no single right answer - the question is how much uncertainty you can take. A fixed track suits someone who wants a predictable payment for the whole term, even at a higher rate; a prime or variable track suits someone who prefers the lower cost and can absorb a higher payment.',
          terms:
            'Another question is how long you expect to stay in this loan. If you plan to refinance or sell in a few years, a variable reset that only lands after those years may affect you less.',
          calculatorLead:
            'Once you have a candidate mix, the way to test it is to build it and read the numbers. The calculator takes up to three tracks and shows the first and highest monthly payment and the total cost, and lets you check a mix where rates rise:',
          calculatorLink: 'Go to the mortgage calculator',
        },
        disclaimer:
          'This information is general, does not depend on your calculation, and is not advice or an offer. Mortgage terms are set by the loan agreement and by Bank of Israel rules.',
        backToArticles: 'Back to all articles',
      },
      mortgageDecisions: {
        intro:
          'Once the track types are clear, three questions are where the real decisions happen: which ready-made mix to start from, which track to send prepayment money to, and which amortization schedule to run the loan on. This article walks through all three, and each mix links straight into the calculator where you can try it.',
        presets: {
          title: 'The four ready-made mixes in the calculator',
          lead: 'The calculator offers four ready-made mixes, and one button fills the tracks with each split. They are not a personal recommendation, they are starting points that demonstrate the risk scale: the larger the fixed share, the more predictable the payment and usually the higher the rate; the larger the prime and variable share, the lower the average historical cost, but the payment is exposed to rate moves and the indexed part of the debt grows with the index.',
          blocks: {
            basket1: {
              title: 'Mix 1: all fixed',
              text: 'A single fixed non-indexed track carrying 100% of the loan. Maximum predictability: the payment is known up front for the whole term and depends on neither the Bank of Israel rate nor inflation. The price: a higher opening rate than the variable tracks, and no prepayment-penalty exemption.',
            },
            basket2: {
              title: 'Mix 2: half fixed, half prime',
              text: 'Two tracks: 50% fixed non-indexed and 50% prime. Half the payment is locked for the whole term, and half moves with the Bank of Israel rate, up or down. Prime is exempt from the prepayment penalty, so there is always a flexible exit from half the loan.',
            },
            basket3: {
              title: 'Mix 3: three equal thirds',
              text: 'Three equal tracks: about 33% fixed non-indexed, about 33% prime, and about 33% variable indexed every 5 years. Adding the indexed track lowers the rate but introduces a new risk: that part of the debt grows with the Consumer Price Index, beyond the interest. Its rate reset date is also a penalty-free exit point.',
            },
            basket4: {
              title: 'Recommended mix: 40% prime, 34% fixed, 26% variable indexed',
              text: 'The blended composition of three tracks: 40% prime, 34% fixed non-indexed and 26% variable indexed every 5 years. The variable part (prime plus the indexed track) is larger than in mix 3, so the average cost is lower and the exposure to rate moves and inflation is higher. The calculator labels it the recommended mix, but here recommended means a common starting point, not a personal fit.',
            },
          },
          tryLabel: 'Try this mix in the calculator',
        },
        prepay: {
          title: 'Prepayment: which track to pay off first',
          lead: 'When you divert money to an early repayment, its return is the rate of the track being shrunk, and it is guaranteed: there is no safer gain than not paying interest you would otherwise pay. That yields a simple rule of thumb, with one important exception.',
          facts: {
            rateFirst: {
              title: 'The core rule: prepay the highest-rate track first',
              text: 'Every shekel prepaid saves the interest that would have accrued on it until the end of the term, so one shekel sent to a 6% track saves more than a shekel sent to a 3% track. This is a guaranteed return, not an estimated one, which is why it beats comparing against investments whose future return is unknown.',
            },
            penalty: {
              title: 'The exception: a prepayment penalty can tip the scales',
              text: 'A fixed-rate track may carry a discounting penalty if market rates have fallen below the rate locked in the agreement, while prime is always exempt and a variable track is exempt at its rate reset date. If the highest-rate track carries a significant penalty and a lower-rate penalty-free track exists, the decision is no longer automatic: subtract the penalty from the expected saving and compare the tracks.',
            },
          },
          ruleNote:
            'This is a rule of thumb, not personalized advice: the penalty is set by the loan agreement, and before a large prepayment it is worth asking the bank for the figures in writing. The full mechanism and the discounts are covered in the article:',
          prepaymentLink: 'Mortgage prepayment penalties',
        },
        methods: {
          title: 'Spitzer versus equal principal: a borrower decision, not a track decision',
          framing:
            'A common mistake is to think of the amortization schedule as a choice that fits "a specific track". The schedule defines the repayment structure of the whole loan: how every payment splits between principal and interest over the years. The meaningful decision is therefore the borrower\'s cash-flow situation, not a strategy of one schedule here and another there.',
          spitzer:
            "Spitzer (the standard schedule): the monthly payment stays constant for the whole track term (as long as the track's own rate does not reset), which makes budgeting easy. The price: in the early years most of the payment is interest, and the total interest over the life of the loan is higher.",
          equalPrincipal:
            'Equal principal: the payment starts noticeably higher and declines over the years, because the principal shrinks faster. At the same rate and term the total interest is lower. It suits someone who can afford a high payment today and prefers to cut the total cost even at the price of a demanding budget in the first years.',
          availability:
            'A note most guides skip: most Israeli banks do not offer equal principal at all. It is mainly associated with Bank Leumi and Mizrahi-Tefahot, so before building a plan around it, confirm with the specific bank that it is even available.',
          calculatorNote:
            'The calculator lets you set the amortization schedule per track, which makes it easy to compare both methods on the same numbers, but when it comes to the real decision it is worth choosing one consistent schedule for the whole loan. For the basics of the track types themselves, we wrote here:',
          trackTypesLink: 'Mortgage track types',
        },
        disclaimer:
          'This information is general, does not depend on your calculation, and is not advice or an offer. Mortgage terms, rates and fees are set by the loan agreement and by Bank of Israel rules.',
        backToArticles: 'Back to all articles',
      },
    },
    contact: {
      headerTitle: 'Free Consultation Call',
      formTitle: 'Leave your details',
      formSubtitle:
        "We'll save you money on a new or existing mortgage\non terms that fit you - not the bank",
      nameLabel: 'Name',
      phoneLabel: 'Number',
      emailLabel: 'Email',
      messageLabel: 'How can we help you',
      submit: 'Send',
      sending: 'Sending',
      callback: {
        label: 'When should we get back to you',
        emailLabel: 'Preferred callback time',
        morning: 'Morning',
        noon: 'Noon',
        evening: 'Evening',
        morningHours: '08:00–12:00',
        noonHours: '12:00–16:00',
        eveningHours: '16:00–20:00',
      },
      validation: {
        nameRequired: 'Please enter your name',
        nameInvalid: 'Name is not valid',
        phoneRequired: 'Please enter a phone number',
        phoneInvalid: 'Phone number is not valid',
        emailInvalid: 'Email address is not valid',
      },
      modal: {
        successTitle: 'message sent!',
        successUser: 'Thanks {{name}},',
        successBody: 'we will get back to you as soon as possible',
        failureTitle: 'Oops!',
        failureBodyPrefix:
          'there seems to be a problem with your internet connection, feel free to reach us at ~ ',
        failureBodySuffix: '',
        tooMany: 'Too many messages were sent. Please try again later',
        emailNotProvided: 'Was not included',
        defaultAdviceMessage: 'I would like some advice',
        backHome: 'Home',
        ourServices: 'Our Services',
        articles: 'Articles',
      },
      actionModal: {
        title: 'Leave your details',
        subtitle: "We'll get back to you soon",
      },
    },
    calculator: {
      panelHeading: 'Plan your monthly payment and total cost',
      reset: 'Reset data',
      resetConfirmTitle: 'Reset all data?',
      resetConfirmMessage: 'This will clear all entered data and cannot be undone',
      resetConfirm: 'Reset',
      resetCancel: 'Cancel',
      startingAmountLabel: 'Mortgage amount',
      termLabel: 'Mortgage term in years',
      termChangeTitle: 'Update all track terms?',
      termChangeBody: 'You have adjusted individual track terms. Set every track in this mix to {{years}} years? Cancel to keep the current terms.',
      termChangeApply: 'Update all tracks',
      showPayments: 'Show payments',
      purposeLabel: 'Purpose of purchase',
      purposeFirst: 'First home (75% financing)',
      purposeUpgrade: 'Home upgrade (70% financing)',
      purposeInvestment: 'Investment property (50% financing)',
      propertyValueLabel: 'Property value',
      capitalLabel: 'Initial capital',
      incomeLabel: 'Net monthly income',
      realtorPercentLabel: 'Realtor fee',
      lawyerPercentLabel: 'Lawyer fee',
      appraiserFeeLabel: 'Appraiser fee',
      openingFeeInfo: 'Opening case fee up to <0>360₪</0> not included in the displayed totals',
      renovationsLabel: 'Renovations',
      realtorAmountLabel: 'Realtor fee - amount incl. VAT',
      lawyerAmountLabel: 'Lawyer fee - amount incl. VAT',
      lawyerFloorNote: 'Minimum lawyer fee applies: {{amount}} (VAT included)',
      feeVatIncluded: 'Amounts include VAT',
      ptiThresholdLabel: 'Payment share of income',
      ptiThresholdSuffix: 'of income',
      ptiHint:
        'Suggested payment: the mortgage payment together with additional monthly expenses should not exceed {{threshold}}% of income.',
      approvalDateLabel: 'Pre-approval date',
      approvalDateFormat: 'dd/mm/yyyy',
      approvalDateFormatHint: 'Enter the date as day/month/year, for example 03/03/2020.',
      rateValidity: {
        valid: 'Rate valid until {{date}}',
        expiring: 'Rate expires soon, on {{date}}',
        expired: 'Rate validity ended on {{date}}',
      },
      expenseLabel: 'Expense description',
      expenseLabelAria: 'Description of the additional expense',
      expenseAmountLabel: 'Monthly payment',
      expenseOneTimeAmountLabel: 'One-time payment',
      otherExpensesAdd: 'Add expense',
      expenseRemove: 'Remove expense',
      presetHeading: 'Choose a mix',
      presetBasket1: 'Mix 1',
      presetBasket2: 'Mix 2',
      presetBasket3: 'Mix 3',
      presetBasket4: 'Recommended mix',
      sampleQuotes: {
        heading: 'Sample quote',
        note: 'Real quotes from the example set. Loading replaces the current mix.',
        replaceTitle: 'Load a sample quote?',
        replaceBody: 'The current mix has unsaved changes. Loading a quote will replace them.',
        replaceAction: 'Load quote',
        banks: {
          mizrahi: 'Mizrahi Tefahot',
          leumi: 'Leumi',
          discount: 'Discount',
        },
      },
      addTrack: 'Add track +',
      autofix: 'Auto-fix mix',
      noNeed: 'No need 🥳',
      regulatoryNote:
        'Variable rates can rise - the bank requires that at least one third of the mortgage remain at a fixed rate, for the stability of your payments.',
      disclaimer:
        'This calculation is a general estimate and does not include fees, insurance or future rate changes.',
      legalNotePart1: 'Data is for illustration only and is not an offer or approval of a loan.',
      legalNoteLink: 'Rates and forecasts may change; approval is subject to bank terms.',
      legalNoteLinkUrl:
        'https://www.boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/campaigns/boi-equalizer/',
      legalNoteRisk:
        'Failure to meet payments may incur late-payment interest and collection proceedings.',
      feeLabels: {
        realtor: 'realtor',
        lawyer: 'lawyer',
        appraiser: 'appraiser',
        expense: 'expense',
        renovations: 'renovations',
      },
      track: {
        legend: 'Track {{index}}',
        removeAria: 'Remove track',
        typeLabel: 'Track type',
        resetLabel: 'Rate update',
        resetMonths12: 'Every 12 months',
        resetMonths18: 'Every 18 months',
        resetMonths24: 'Every 24 months (2+2)',
        resetMonths30: 'Every 30 months (2.5 years)',
        resetMonths36: 'Every 36 months (3 years)',
        resetMonths48: 'Every 48 months (4 years)',
        resetMonths60: 'Every 60 months (5 years)',
        resetMonths84: 'Every 84 months (7 years)',
        resetMonths120: 'Every 120 months (10 years)',
        amountLabel: 'Amount',
        yearsLabel: 'Term',
        yearsSuffix: 'years',
        rateLabel: 'Rate',
        marginLabel: 'Market margin',
        methodLabel: 'Amortization',
        methodSpitzer: 'Spitzer',
        methodEqualPrincipal: 'Equal principal',
        graceMonthsLabel: 'Grace period',
        graceMonthsSuffix: 'months',
        graceModeLabel: 'Grace type',
        graceModeInterestOnly: 'Interest only',
        graceModeFullDeferral: 'Full deferral (principal and interest)',
      },
      help: {
        readMore: 'Read more',
        trackTypeAria: 'More about the track types',
        resetCadenceAria: 'More about the rate-update cadence',
        resetCadence:
          'The rate-update cadence is how often the bank reprices this variable track. 2+2 means an update every 24 months. Between updates the track behaves like a fixed rate, and every update is a penalty-free exit point. The track type name is a default; this field sets the actual cadence.',
        graceAria: 'More about the grace period',
        grace:
          'A grace period is the opening months of a track in which no principal is repaid. Interest-only grace pays the interest each month; full deferral pays nothing and adds the interest to the balance. The payment used for the income check is the first payment after grace ends.',
        trackTypes: {
          // Each body opens with the track's own select label (the test below
          // guards it), so the tip reads "<name> is..." and never forces the
          // reader to match the tip back to the select.
          prime:
            'Prime is the Bank of Israel rate plus a fixed margin. It moves with every rate decision, and you can leave the track at any time without a penalty.',
          fixed:
            'Fixed non-indexed locks the rate and payment for the whole term. That certainty starts at a higher rate, and there is no penalty-free exit.',
          variable5y:
            'Variable every 5 years non-indexed is a bank-set reference rate that updates every 5 years and acts like a fixed rate in between. Each update is a penalty-free exit point.',
          variable:
            'Variable yearly non-indexed is a bank-set reference rate that updates yearly and acts like a fixed rate in between. Each update is a penalty-free exit point.',
          fixedIndexed:
            'Fixed CPI-indexed locks the rate for the whole term and indexes the debt to CPI: inflation grows the principal itself, not just the payment.',
          variableIndexed5y:
            'Variable indexed every 5 years combines a rate that updates every 5 years with CPI indexation: inflation grows the principal while the rate updates every 5 years.',
          variableIndexed:
            'Variable indexed yearly combines a yearly-updated rate with CPI indexation: inflation grows the principal while the rate updates yearly.',
        },
        marginAria: 'More about the market margin',
        margin:
          'The market margin is the gap between the track rate and its reference rate ~ on a prime track, the prime rate. It is display-only and does not change the calculation. On a prime track it is suggested from the rate entered minus prime, and while the rate still equals prime it shows a typical recent market margin; on other tracks, enter it from the bank offer.',
        methodAria: 'More about the amortization schedule',
        method:
          'Spitzer keeps the payment constant; equal principal starts higher, declines over time and saves on total interest. This is a whole-loan decision based on your cash flow, not a separate choice per track.',
        termAria: 'More about the mortgage term',
        term: 'The slider shows the longest track term. Each track can have its own term. Moving the slider changes all tracks together; if you have customized any track term, you will be asked to confirm first.',
        presetAria: 'More about the ready-made mixes',
        preset:
          'A ready-made mix fills the tracks with a fixed split between fixed, prime and variable-indexed tracks, as a starting point to tweak. The article explains what each mix contains.',
        approvalDateAria: 'More about how long a pre-approval rate holds',
        approvalDate:
          'Per the Bank of Israel, a rate in a pre-approval holds for 24 days from issue. The date is saved with the mix and drives the rate-validity calculation.',
      },
      trackTypes: {
        prime: 'Prime',
        fixed: 'Fixed non-indexed',
        variable5y: 'Variable every 5 years non-indexed',
        variable: 'Variable yearly non-indexed',
        fixedIndexed: 'Fixed CPI-indexed',
        variableIndexed5y: 'Variable indexed every 5 years',
        variableIndexed: 'Variable indexed yearly',
      },
      counts: {
        one: 'one track',
        two: 'two tracks',
        three: 'three tracks',
        many: '{{count}} tracks',
      },
      results: {
        highestPaymentDefault: 'Highest estimated monthly payment',
        highestCaption: 'Largest payment across the whole term, per indexation',
        highestCaptionWithYear: 'The payment reaches its peak in year {{year}}',
        totalInterestCard: 'Total interest',
        interestCaption: 'Extra cost of borrowing beyond the principal',
        totalPaymentCaption: 'Everything repaid: principal plus interest',
        totalPaymentCaptionIndexed: 'Everything repaid: principal, indexation and interest',
        totalForYearsPrefix: 'Total payments over ',
        totalForYearsSuffix: ' years',
        totalOneYear: 'Total payments for one year',
        defaultPaymentNote: 'Assuming a fixed rate for the entire term',
        overpayCard: 'Total cost of credit',
        overpayCaption: 'How much extra you repay on top of the principal',
        avgPaymentCard: 'Average payment',
        avgPaymentCaption: 'Total cost divided evenly across every month of the term',
        firstPaymentNote: 'First monthly payment: {{payment}}',
        interestShareCard: 'Interest of first payment',
        interestShareCaption: 'Early annuity payments go mostly to interest, not principal',
        balance5yCard: 'Balance after 5 years',
        balance5yCaption: 'Debt still owed after 5 years ~ for refinance or sale',
        rateUpCard: 'If rates rise by 1%',
        rateUpCaption: 'First payment with every variable rate +1 point (+{{delta}}%)',
        rateUpCaptionFixed: 'No variable-rate tracks ~ your payment is locked for the whole term',
        rateDownCard: 'If rates drop by 1%',
        rateDownCaption: 'First payment with every variable rate −1 point ({{delta}}%)',
        rateDownCaptionFixed: 'No variable-rate tracks ~ your payment is locked for the whole term',
        fiveYInterestCard: 'Interest of the first 5 years',
        fiveYInterestCaption: 'Share of interest in the first 5 years of payments',
        per100kCard: 'Payment per ₪100k',
        per100kCaption: 'Monthly cost scaled to ₪100k ~ compare offers fairly',
        principalDeclineCard: 'Total principal repaid',
        principalDeclineCaption: 'The principal paid back over the whole term',
        principalDeclineCaptionIndexed:
          'The principal repaid plus {{indexation}} of indexation',
        marketMarginLine: 'Market margin: {{percent}}%',
        avgRateCard: 'Average interest rate',
        avgRateCaption: 'Simple average of track rates; loan-weighted: {{weighted}}%',
        avgPaybackCard: 'Average payback ratio',
        avgPaybackCaption: 'Total repaid per shekel borrowed, interest included',
        effRateCard: 'Effective annual rate',
        effRateCaption: 'True yearly cost, monthly compounding of {{nominal}}% nominal',
        paybackPerTrackTitle: 'Payback ratio per track',
        showAll: 'Show all',
        showLess: 'Show less',
        gotIt: 'Got it',
        details: {
          totalInterest:
            'The total amount you pay the bank beyond the principal ~ the interest accrued on the loan over the whole term. Higher rates or longer terms mean more total interest. To reduce it: raise your down payment, shorten the term, or get a better rate.',
          totalPayment:
            'All payments over the life of the mortgage ~ principal and interest combined. This is the number that matters when comparing offers: a low monthly payment over a long term can still add up to a higher total cost.',
          rateUp:
            'What would happen to your first monthly payment if every variable-rate track rose by 1%. It is a stress mix showing how sensitive your payment is to rate increases. Fixed-rate tracks are unaffected.',
          rateDown:
            'What would happen to your first monthly payment if every variable-rate track dropped by 1%. It shows the upside of variable rates: when market rates fall, so does your monthly payment.',
          highestPayment:
            'The highest monthly payment expected over the whole term. With CPI-indexed tracks the payment can rise with inflation, so the peak is not necessarily the first month. Make sure this payment still fits comfortably in your budget.',
          avgPayment:
            'All payments over the term divided by the number of months. A useful average for quick comparisons between mixes ~ but remember the actual payment varies month to month.',
          overpayPercent:
            'How much you repay beyond the principal, as a percentage of the loan amount. For example, 50% means you repay ₪1.50 for every ₪1 you borrowed. The lower the percentage, the cheaper the loan.',
          avgPayback:
            'The ratio of total repayment to the loan amount. A ratio of 1.5 means you repay ₪1.50 for every shekel borrowed, interest included. A handy metric for quickly comparing different offers.',
          avgRate:
            'The simple average of the rates across your tracks. The rate you actually pay may differ because each track is weighted by its loan amount. For precision, check the effective rate.',
          effRate:
            'The true annual cost of the loan, accounting for monthly compounding. It is always slightly higher than the nominal rate, because interest accrues on itself every month. This is the right number for comparing offers.',
          interestShare:
            'The share of your first monthly payment that goes to interest rather than principal. With a Spitzer schedule, early payments are almost all interest ~ the principal is repaid mainly toward the end of the term.',
          fiveYInterest:
            'The share of interest in all payments during the first five years. Useful when planning an early refinance or sale: early payments are mostly interest, so the debt shrinks slowly at first.',
          balance5y:
            'The debt still owed after five years of payments. Early payments go mostly to interest, so a large share of the principal remains after five years. Key figure for refinancing or selling.',
          per100k:
            'Your monthly payment scaled to every ₪100,000 of the loan. This removes loan size from the equation, letting you fairly compare bank offers with different rates and terms.',
          principalDecline:
            'The total principal your payments give back over the term. On an indexed track, indexation makes the debt grow every month, so this sum is larger than the original loan ~ the difference is the indexation. On a non-indexed track it is exactly the loan amount.',
        },
        links: {
          guide: {
            label: 'Bank of Israel – mortgage rates, tracks and total cost',
            url: 'https://www.boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/campaigns/boi-equalizer/',
          },
          interest: {
            label: 'Bank of Israel – effective vs nominal interest rate',
            url: 'https://www.boi.org.il/en/information-and-service-to-the-public/tools-and-calculators/nominal-effective-interest-rate-calculator/',
          },
          compare: {
            label: 'Bank of Israel – mortgage rate comparison',
            url: 'https://www.boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/campaigns/boi-equalizer/',
          },
          rates: {
            label: 'Average rates on new mortgages',
            url: '/rates',
          },
          cpi: {
            label: 'Consumer Price Index - Israel Central Bureau of Statistics',
            url: 'https://www.cbs.gov.il/en/subjects/Pages/consumer-price-index.aspx',
          },
        },
      },
      charts: {
        amortAria: 'Amortization chart: principal and interest per period with the loan balance',
        mixAria: 'Track-mix donut chart',
        netPrincipalLabel: 'Net principal',
        costAria: 'Principal, indexation and interest over the full term',
        perTrackAria: 'Per-track balance comparison over the term',
        graceLabel: 'Grace',
        mixTotalLabel: 'Total mortgage',
        costCenterLabel: 'interest',
        costSliceLine: '{{label}}: {{amount}}, {{percent}}%',
        costTotalLine: 'Total repayments: {{amount}}',
        yearLabel: 'Year {{year}}',
        monthLabel: 'Month {{month}}',
        axisPayment: 'Annual payment',
        axisMonthlyPayment: 'Monthly payment',
        axisBalance: 'Balance',
        axisYear: 'Year',
      },
      prepayment: {
        heading: 'Early-repayment fee',
        lead:
          'An estimate of the discounting fee the bank would charge to repay the mortgage on the date you pick, track by track, using the Bank of Israel formula. Every figure comes from the amortization schedule above.',
        prepayYearsLabel: 'Repayment date',
        yearsSuffix: 'years',
        yearsHint: 'Up to year {{max}}',
        marketRateLabel: 'Annual comparison rate',
        marketRatePlaceholder: 'From the BOI table',
        marketRateManual: 'Your own rate, for every track',
        marketRateSuggestedNote: 'Suggested comparison rate from the latest BOI table: {{rate}}.',
        partialLabel: 'Partial prepayment amount',
        exitStation: 'Repaid at an exit station',
        exitStationHint: '(rate-reset date)',
        table: {
          track: 'Track',
          balance: 'Outstanding principal',
          marketRate: 'Comparison rate',
          fee: 'Discounting fee',
          rateAddition: 'Rate addition for comparison',
        },
        totalLabel: 'Total discounting fee',
        stats: {
          total: 'Total discounting fee',
          balance: 'Balance to repay',
          share: 'Fee of the balance',
        },
        discount: {
          title: 'The loyalty discount at this date',
          gross: 'Fee before the discount',
          amount: 'Loyalty discount ({{percent}}%)',
          after: 'Discounting fee after the discount',
          hint: 'The reduction follows the age of the loan: 20% from year 3, 30% from year 5.',
        },
        extras: {
          title: 'Fees charged on top of the discounting fee',
          lead: 'The other components the bank may charge on the same prepayment. The handling fee and no-notice rate are caps.',
          operational: 'Handling fee, up to {{cap}} per track',
          operationalHint: 'Charged once for each track being repaid.',
          noNotice: 'No-notice fee (0.1%)',
          noNoticeHint: 'When the request is made less than 10 days before the repayment.',
          cpi: 'CPI compensation',
          cpiHint: 'On the indexed part, when the repayment falls on days 1-15 of the month.',
          total: 'Total including fees',
          note: 'Upper bounds, not a quote: the bank sets the actual amount. The CPI part uses the calculator’s inflation assumption.',
        },
        rateAdditionTiny: '<0.01%',
        noFeeAtMarket:
          'At the current comparison rate no track carries a discounting fee. Enter a lower rate to see what a fee would look like.',
        mixLine_one: 'The mix being priced: 1 track, {{balance}} to repay',
        mixLine_two: 'The mix being priced: 2 tracks, {{balance}} to repay',
        mixLine_other: 'The mix being priced: {{count}} tracks, {{balance}} to repay',
        orderFirst: 'Repay first',
        orderPerThousand: 'Fee per ₪1,000: {{amount}}',
        orderAllocateAria: 'Amount to repay from the {{track}} track',
        orderNoAmount: 'With no amount there is no partial prepayment - the list shows only the ranking.',
        zeroWhy:
          'Prime and tracks that reset at least once a year are always exempt. A less frequent reset is exempt on its reset date, and when the comparison rate is not below the track rate there is no fee to pay.',
        noFee: 'No fee',
        noFeeWhy:
          'The comparison rate is not below this track’s rate, so early repayment carries no discounting fee here.',
        capped: 'Capped',
        chartTitle: 'Discounting fee by repayment date',
        chartLead:
          'Later in the schedule the balance is smaller and the fee falls; each contractual rate reset of a variable track steps it down. An exempt track stays on zero all the way.',
        chartRateNote:
          'The bank charges a discounting fee only when the market rate falls below the loan rate, so when the two are close the chart stays flat on zero. Current comparison rate: {{rate}}%.',
        chartCaption: 'Click the chart to pick a repayment date',
        chartAria: 'Discounting fee per track by repayment year',
        chartAxisFee: 'Discounting fee',
        chartTableSummary: 'Show the data as a table',
        chartTableAria: 'Discounting fee per track by repayment year',
        chartTableYear: 'Year',
        orderTitle: 'Cheapest payoff order: how much from each track',
        orderLead:
          'The total above spreads from the cheapest track to the dearest. Editing a row moves money between tracks without changing the total, and one click fills any remainder.',
        orderAmount: 'Amount',
        orderFee: 'Fee',
        orderTotalLabel: 'Total prepayment',
        orderRemaining: 'Still unallocated from the total: {{amount}}',
        orderFillRemaining: 'Fill the remainder cheapest first',
        exempt: {
          prime: 'Exempt',
          frequentReset: 'Exempt (annual rate reset)',
          exitStation: 'Exempt (exit station)',
        },
        marketRateSource:
          'The comparison rate comes from the Bank of Israel average-rate table for {{date}} and is converted to a monthly rate on an effective annual basis.',
        marketRateFallback: 'The Bank of Israel average rate could not be loaded, so the estimate uses {{rate}}%.',
        marketRateLink: 'The average-rate table',
        capFieldLabel: 'Origination-rate cap: {{track}}',
        capRateLabel: 'Origination average rate',
        capRatePlaceholder: 'Not known',
        capStatusActive: 'Applied: {{fee}}',
        capStatusIdle: 'Not below the track rate',
        note: 'The estimate is for the date you choose, using the Bank of Israel formula. It covers the discounting (היוון) component only: an operational fee, a no-notice fee (up to 0.1% of the amount repaid) and a CPI compensation fee on index-linked tracks are charged on top. The section 3(4) cap applies only when you enter the average rate on the origination date; with no value it is left off, so the estimate may be higher than the actual fee. Your bank decides the actual fee.',
        emptyTitle: 'Nothing left to repay on that date',
        empty:
          'By year {{years}} no track still carries a balance: the mortgage ends before that, and the last date with something to repay is year {{last}}.',
        emptyAction: 'Set the date to year {{years}}',
        emptyMix: 'Add a track to the mortgage to estimate the early-repayment fee.',
        outcomes: {
          title: 'What the amount does',
          lead:
            'The amount is spread across the tracks in proportion to their balances. One way finishes earlier; the other keeps the end date and lowers the monthly payment.',
          shortenTitle: 'Finish earlier',
          shortenPayment: 'Payment after: {{amount}}',
          shortenTerm: 'Term: {{from}} to {{to}}',
          lowerTitle: 'Lower the payment',
          lowerPayment: 'Payment after: {{amount}}',
          lowerWas: 'Instead of {{amount}}',
          lowerTerm: 'Term stays {{term}}',
          interestLeft: 'Interest left: {{amount}}',
          note: 'The fee above is not included. The model continues at the current rate and the calculator’s CPI assumption; actual rate resets and index changes will move the result.',
          termYear: '1 year',
          termYears: '{{years}} years',
          termMonth: '1 month',
          termMonths: '{{months}} months',
          termJoin: ', ',
          termNow: 'now',
        },
      },
      forecast: {
        heading: 'Rate and CPI forecast',
        resetHeading: 'Monthly payment by rate scenario',
        resetLead: 'The monthly payment at the start of each year; vertical lines mark the resets.',
        resetYears: 'Rate resets in years {{years}}',
        costCaption: 'Indexation is shown at a flat {{cpi}}% CPI a year',
        noReset:
          'No rate reset falls inside the loan term, so all scenarios are identical. Only a track with a contractual reset cadence has a reset date.',
        costHeading: 'Cumulative interest and indexation',
        costLead:
          "Each year's interest and indexation as bars, with the running total as a line. Base rate path.",
        noIndexation:
          "The mix has no CPI-indexed track, so there is no indexation to show. The bars show each year's interest and the line the running total.",
        tableYear: 'Year',
        tableInterest: 'Cumulative interest',
        tableIndexation: 'Cumulative indexation',
        resetTableAria: 'Monthly payment by year and rate scenario',
        costTableAria: 'Cumulative interest and indexation by year',
        scenarios: {
          base: 'No change',
          up: '+{{step}} pp',
          down: '-{{step}} pp',
        },
        series: {
          interest: 'Cumulative interest',
          indexation: 'Cumulative indexation',
          annualInterest: 'Annual interest',
          annualIndexation: 'Annual indexation',
          cumulativeTotal: 'Running total',
        },
        yearLabel: 'Year {{year}}',
        axisPayment: 'Monthly payment',
        axisAnnual: 'Annual cost',
        axisCumulative: 'Cumulative amount',
        chartResetAria: 'Monthly payment by rate scenario, with reset dates marked',
        chartCostAria: 'Interest and indexation by year, with the running total',
        disclaimer:
          'The forecast is an illustration only, not a forecast of rates or the CPI. Assumptions: at every reset of a variable track the rate moves by ±{{step}} percentage point (pp) in each scenario, and the CPI rises at a flat {{cpi}}% a year. The actual rate, reset dates and CPI may differ, and the monthly payment is recalculated at every reset. It is not financial advice.',
      },
      dynamicNotes: {
        indexedLabel: 'Highest payment',
        indexedNote: 'Includes future CPI indexation',
        equalPrincipalLabel: 'First monthly payment ',
        equalPrincipalNote: 'With equal principal, the payment decreases over the years',
        variableLabel: 'Current monthly payment',
        variableFiveYearNote:
          'Variable rates are guaranteed only until their next reset date',
        variableNote: 'Assumes rates stay unchanged (in practice they may change)',
        fixedLabel: 'Fixed monthly payment',
        fixedNote: 'A non-indexed Spitzer mix keeps the payment constant throughout',
      },
      emptyNote: 'Add a track to get started',
      errors: {
        termRange: 'The loan term must be between 1 and 30 years.',
        positiveAmounts: 'Please enter a positive amount in each track',
        variableCapLine1:
          'Per Bank of Israel, variable-rate tracks marked below cannot exceed 66.66% of the total mortgage',
        variableCapLine2: ' Reduce a marked track or increase a fixed-rate track',
      },
      warnings: {
        capital: 'Capital is <0>{{percent}}%</0> of the property value',
        capitalLtvOk:
          'Capital is <0>{{capitalPercent}}%</0> of the property value ~ within the limit for a {{purpose}} (up to <1>{{limit}}%</1>)',
        capitalShortfall:
          'Capital is below the required share ~ at least <0>{{required}}</0> (<1>{{requiredPercent}}%</1>) is needed',
        capitalPercentRequired:
          'Capital of <0>{{percent}}%</0> of the property value ~ at least <1>{{required}}</1> (<2>{{requiredPercent}}%</2>) required',
        purchaseTaxNone:
          'Purchase tax is not applicable for a {{purpose}} up to a value of <0>{{threshold}}</0>',
        purchaseTax: 'Purchase tax ({{purpose}}): <0>{{amount}}</0> (<1>{{percent}}%</1>)',
        purchaseTaxFirst: 'first home',
        purchaseTaxUpgrade: 'home improver',
        purchaseTaxInvestment: 'second home and beyond',
        ltv: 'The financing ratio (<0>{{percent}}%</0>) exceeds the Bank of Israel limit for a {{purpose}} (up to <1>{{limit}}%</1>)',
        ltvMaxLoan:
          'You can get a mortgage up to <0>{{maxLoan}}</0> with initial capital of <1>{{requiredCapital}}</1> for a property at this value',
        ltvOk:
          'The financing ratio (<0>{{percent}}%</0>) is within the limit for a {{purpose}} (up to <1>{{limit}}%</1>)',
        // English CLDR uses one/other; _two duplicates _other because Hebrew
        // (the reference key set) requires the key to exist (see parity test).
        requiredPayment_one:
          'The monthly payment for a <0>{{term}}</0>-year term will be <1>{{payment}}</1>',
        requiredPayment_two:
          'The monthly payment for a <0>{{term}}</0>-year term will be <1>{{payment}}</1>',
        requiredPayment_other:
          'The monthly payment for a <0>{{term}}</0>-year term will be <1>{{payment}}</1>',
        monthlyAllowanceOk:
          'The monthly payment of <0>{{payment}}</0> is below the recommended ceiling of <1>{{allowed}}</1> a month (<2>{{percent}}%</2> of income of <3>{{income}}</3> minus <4>{{liabilities}}</4>)',
        monthlyAllowanceOkNoLiabilities:
          'The monthly payment of <0>{{payment}}</0> is below the recommended ceiling of <1>{{allowed}}</1> a month (<2>{{percent}}%</2> of income of <3>{{income}}</3>)',
        monthlyAllowanceOver:
          'The income is not enough for the expected monthly payment of <0>{{payment}}</0> (<1>{{percent}}%</1> of <2>{{income}}</2> minus <3>{{liabilities}}</3>) - at least <4>{{minIncome}}</4> is needed',
        monthlyAllowanceOverNoLiabilities:
          'The income is not enough for the expected monthly payment of <0>{{payment}}</0> (<1>{{percent}}%</1> of <2>{{income}}</2>) - at least <3>{{minIncome}}</3> is needed',
        monthlyAllowanceNone_one:
          'No room for a mortgage payment over a <0>{{term}}</0>-year term: the monthly payments (<1>{{liabilities}}</1>) already cover the income (<2>{{income}}</2>)',
        monthlyAllowanceNone_two:
          'No room for a mortgage payment over a <0>{{term}}</0>-year term: the monthly payments (<1>{{liabilities}}</1>) already cover the income (<2>{{income}}</2>)',
        monthlyAllowanceNone_other:
          'No room for a mortgage payment over a <0>{{term}}</0>-year term: the monthly payments (<1>{{liabilities}}</1>) already cover the income (<2>{{income}}</2>)',
        feeAboveNormItem:
          'Payment of <0>{{percent}}%</0> for {{fee}} is above the market norm of <1>{{normPercent}}%</1> (<2>{{normAmount}}</2>)',
        transactionCosts: 'Expected transaction fees: {{items}}',
        upfrontTotal: 'Total capital recommended to complete the deal: <0>{{total}}</0>',
        purposeFirst: 'first home',
        purposeUpgrade: 'home upgrade',
        purposeInvestment: 'investment property',
        rateExpiring:
          'The pre-approval rate is about to lapse (until {{date}}). Consider asking the bank for an updated approval.',
        rateExpired:
          'The pre-approval rate has lapsed ({{date}}). Ask the bank for an updated rate.',
      },
      taxBreakdown: {
        title: 'Purchase tax breakdown',
        rateHeader: 'Bracket',
        rangeHeader: 'Range',
        taxableHeader: 'Taxable amount',
        taxHeader: 'Tax due',
        rangeUpTo: 'up to <0>{{to}}</0>',
        rangeBetween: '<0>{{from}}</0> ~ <1>{{to}}</1>',
        rangeAbove: '<0>{{from}}</0> and above',
        total: 'Total tax due',
        current: 'Current bracket',
        notReached: '-',
      },
      schedule: {
        heading: 'Expected payments table',
        viewToggleAria: 'Switch between total and per-track',
        viewTotal: 'Total',
        viewSeparate: 'Per track',
        granularityToggleAria: 'Switch between monthly and yearly rows',
        granularityMonthly: 'Monthly',
        granularityYearly: 'Yearly',
        monthHeader: 'Year · Month',
        monthPaymentHeader: 'Monthly payment',
        yearHeader: 'Year',
        paymentHeader: 'Payment',
        principalHeader: 'Principal',
        indexationHeader: 'Indexation',
        interestHeader: 'Interest',
        annualPaymentHeader: 'Annual payment',
        balanceHeader: 'Balance',
        asideTitle: 'First annual payment',
        asideCaption: 'Sum of payments in the first 12 months',
        paybackHeader: 'Payback ratio',
        paybackRatioLabel: 'Payback ratio',
        trackTableAria: 'Payment schedule · {{track}}',
        emptyTitle: 'No repayment schedule yet',
        emptyBody: 'Enter a mortgage amount to see the expected payments.',
        expandToYears: 'Show breakdown for {{years}} years',
        collapseToFifteen: 'Show first 15 years',
      },
    },
    compare: {
      metaTitle: 'Mortgage comparison | Makeyev Finance',
      heading: 'Mortgage mix comparison',
      backToCalculator: 'Back to the mortgage calculator',
      openFromCalculator: 'Compare mixes',
      // Shared inputs (describing the buyer and the property, entered once).
      sharedInputsHeading: 'Mortgage mixes',
      purposeLabel: 'Purpose of purchase',
      propertyValueLabel: 'Property value',
      capitalLabel: 'Initial capital',
      incomeLabel: 'Net monthly income',
      // Scenario column/section headers, under the user-facing name "mix"
      // (the same word the Hebrew side uses: תמהיל). The key names and the
      // code stay on the English word "scenario".
      scenarioLabelAria: 'Mix name',
      scenarioUntitle: 'Mix {{index}}',
      scenarioRemove: 'Remove mix',
      scenarioDuplicate: 'Duplicate mix',
      scenarioAdd: 'Add mix +',
      scenarioCapReached: 'You can compare up to 3 mixes. Remove one to add another.',
      scenarioTermLabel: 'Term',
      scenarioTermSuffix: 'years',
      trackAdd: 'Add track +',
      trackLegend: 'Track {{index}}',
      trackRemoveAria: 'Remove track',
      trackAmountLabel: 'Amount',
      trackRateLabel: 'Rate',
      trackTypeLabel: 'Track type',
      trackMethodLabel: 'Amortization',
      // Comparison table: metric rows (vocabulary mirrors calculator.results).
      metricAvgPayment: 'Average monthly payment',
      metricRecommendedIncome: 'Recommended net income',
      metricTotalPayment: 'Total payments over {{years}} years',
      metricTotalPaymentGeneric: 'Total payments',
      metricTotalInterest: 'Total interest',
      metricWeightedRate: 'Weighted average rate',
      metricOverpay: 'Total cost of credit',
      metricPayback: 'Average payback ratio',
      metricTerm: 'Term',
      metricTermValue: '{{years}} years',
      metricMix: 'Track mix',
      metricUpfront: 'Total capital recommended to complete the deal',
      metricLoan: 'Total mortgage',
      // Regulatory status per scenario.
      statusHeading: 'Regulatory status',
      statusLtvOk: 'Financing within limit',
      statusLtvOver: 'Financing above the limit ({{percent}}% over {{limit}}%)',
      statusDtiOk: 'Income sufficient (DTI)',
      statusDtiOver: 'DTI: income of at least {{minIncome}} required',
      statusPtiOk: 'Payment within the recommended ceiling',
      statusPtiOver: 'Above the {{threshold}}%-of-income payment ceiling',
      statusEmpty: 'Add tracks to see figures',
      statusErrorPositive: 'Enter a positive amount and a 1-30 year term in every track',
      statusErrorVariableCap: 'Exceeds the Bank of Israel two-thirds variable-rate cap',
      // Mobile stacked view.
      scenarioSwitcherAria: 'Switch between mixes',
      bestBadge: 'Best',
      bestMixBadge: 'Best-value mix: lowest cost of credit',
      chartsHeading: 'Payments over time',
      paymentTrendTitle: 'Monthly payment over time',
      paymentCompositionTitle: 'Monthly payment composition: principal, indexation and interest',
      totalPaymentsTitle: 'Total payments accumulated',
      remainingBalanceTitle: 'Remaining balance over time',
      cumulativeInterestTitle: 'Cumulative interest over time',
      cumulativeIndexationTitle: 'Cumulative indexation over time',
      prepaymentFeeTitle: 'Early-repayment fee over time',
      prepaymentFeeEmpty:
        'None of the compared mixes owes an early-repayment fee within its term, so there is no fee to show over the years.',
      chartAria: '{{mode}} chart by year',
      chartsEmpty: 'Add tracks to see charts',
      trendLegendAria: 'Mixes',
      trendSeriesLine: '{{label}}: from {{from}} to {{to}}',
      axisTotalPaid: 'Total paid',
      axisCumulativeInterest: 'Cumulative interest',
      axisCumulativeIndexation: 'Cumulative indexation',
      axisPrepaymentFee: 'Discounting fee',
      rateScenariosTitle: 'Monthly payment by rate scenario',
      rateScenariosAria:
        'Monthly payment by rate scenario for every mix, with a shaded scenario range and reset dates marked',
      rateScenarioRange: 'Range: ±{{step}} pp',
      rateResetListAria: 'Rate reset years by mix',
      rateMixResetYears: 'Rate resets: {{years}}',
      rateMixNoReset: 'No rate reset',
      rateScenarioPartialNote:
        'The range is shown only for mixes with a track that has a contractual reset. A mix without one stays a single line, even if it is CPI-indexed.',
      rateScenarioNoResetNote:
        'No rate reset falls inside the term, so every scenario is identical and each mix draws a single line.',
      rateSeriesLabel: '{{mix}}: {{scenario}}',
      rateTableAria: 'Monthly payment by year and rate scenario for {{mix}}',
      cashFlowHeading: 'Cash-flow comparison against the baseline',
      cashFlowLead:
        'The baseline is {{baseline}}. The comparison covers {{years}} years ({{months}} months) shared by both mixes. A positive value means the compared mix is better on that measure.',
      cashFlowBaselineTitle: 'Current mix (baseline): {{baseline}}',
      cashFlowBaselineFirstPayment: 'First monthly payment',
      cashFlowBaselineInterest: 'Interest through the comparison point',
      cashFlowBaselineIndexation: 'CPI indexation through the comparison point',
      cashFlowBaselineFees: 'One-time costs',
      cashFlowBaselineBalance: 'Remaining balance at the comparison point',
      cashFlowBaselineOutlay: 'Total paid through the comparison point',
      cashFlowFirstPayment: 'Difference in the first monthly payment',
      cashFlowInterest: 'Difference in interest through the comparison point',
      cashFlowIndexation: 'Difference in CPI indexation',
      cashFlowFees: 'Difference in one-time costs',
      cashFlowBalance: 'Difference in remaining balance at the comparison point',
      cashFlowNet: 'Cumulative net cash flow',
      cashFlowBreakEvenImmediate: 'Break-even: the compared mix costs less from the first month',
      cashFlowBreakEvenMonth: 'Break-even: month {{month}} (year {{year}})',
      cashFlowBreakEvenNever: 'Break-even: not reached within the horizon',
      cashFlowNote:
        'The comparison includes monthly payments and one-time costs only. The remaining balance is shown separately and is not part of the cash flow, so a longer term does not read as savings.',
      scheduleTitle: 'Payments schedule',
      disclaimer:
        'This comparison uses the same calculations as the main calculator and is a general estimate only - not an offer or loan approval.',
    },
    refinance: {
      metaTitle: 'Mortgage refinancing | Makeyev Finance',
      heading: 'Mortgage refinancing',
      openLink: 'Refinance',
      backToCompare: 'Back to the comparison',
      loadingSavedPlan: 'Loading the refinance plan...',
      intro:
        'Compare the existing mortgage with a new proposal. The calculation uses the balance, remaining payments and rate you enter; future rate changes use each track\'s recorded reset date and the change you enter, and indexed tracks use the system CPI assumption.',
      existingLabel: 'Existing mortgage',
      proposedLabel: 'New proposal',
      existingHeading: 'The existing mortgage',
      existingLead: 'Enter the figures from the payoff statement. A field left blank stays unknown and is not replaced with a guess.',
      proposedHeading: 'The new proposal',
      proposedLead: 'Principal includes the balances and any capitalized fee.',
      proposalsAria: 'Refinance proposals',
      proposalDefault: 'Proposal {{index}}',
      addProposal: 'Add proposal',
      removeProposal: 'Remove proposal',
      removeProposalTitle: 'Remove proposal',
      removeProposalBody: 'This proposal and the data entered for it will be removed from the page.',
      removeProposalConfirm: 'Remove',
      cancel: 'Cancel',
      activeProposalIncomplete:
        'Complete this proposal to see it in the comparison. Other completed proposals are already shown.',
      proposalComparisonHeading: 'Proposal comparison',
      bestProposalBadge: 'Best-value proposal',
      proposalComparisonLead:
        'Every proposal is priced against the same existing mortgage. A positive value means that proposal costs less on that measure.',
      trackLabel: 'Track {{index}}',
      typeLabel: 'Track type',
      balanceLabel: 'Current principal balance',
      rateLabel: 'Current annual rate',
      remainingLabel: 'Remaining payments',
      balloonLabel: 'Balloon at maturity',
      methodLabel: 'Repayment schedule',
      unknownOption: 'Unknown',
      missingLine: 'Missing: {{fields}}',
      missing: {
        balance: 'principal balance',
        rate: 'rate',
        type: 'track type',
        method: 'repayment schedule',
        remainingMonths: 'remaining payments',
        invalid: 'the proposal details',
        empty: 'a track',
        share: 'principal share',
        shares: 'track shares',
        term: 'term',
        tooMany: 'the number of tracks',
        asOf: 'the calculation date',
        resetStep: 'the rate-change assumption',
        balloon: 'the balloon percentage',
        balloonGrace: 'a balloon combined with grace',
        draw: 'draw details',
        drawAmount: 'a draw over the approved amount',
        drawBalloon: 'draws with a partial balloon',
      },
      nextResetLabel: 'Next rate reset date',
      nextResetHint:
        'The date stated on the payoff statement. Without it the projection assumes one full reset cycle from today.',
      resetHeading: 'Rate-change assumption',
      resetHint:
        'Updates use the recorded date and cadence; each reset compounds both sides, 0 = flat.',
      balloonHint:
        'Percent of the principal deferred to one payment at maturity. Blank or 0 means no balloon; a balloon cannot be combined with a grace period.',
      resetStepLabel: 'Change per reset',
      resetStepSuffix: 'pp',
      resetStepInvalid: 'The change must be between -100 and 100 percentage points.',
      addTrack: 'Add track',
      removeTrack: 'Remove track',
      newTermLabel: 'New term',
      newRateLabel: 'Annual rate',
      shareLabel: 'Share of principal',
      proposedAmount: 'Track principal',
      loadMixError: 'Loading your mixes failed. Try again.',
      feeLabel: 'Verified payoff fee',
      feeHint: 'The amount stated by the payoff statement, not a system estimate. A capitalized fee increases the principal once and is not charged again in cash.',
      drawsHeading: 'Staged draws',
      drawsHint:
        'Draw the principal in stages. A draw lands at the start of its month, and interest and indexation apply only to what has been drawn. With no draws, the full principal is drawn in month 1. The payment card shows the payment after the last draw.',
      addDraw: 'Add draw',
      removeDraw: 'Remove draw',
      drawTrack: 'Track',
      drawMonth: 'Draw month',
      drawMonthSuffix: 'month',
      drawAmount: 'Draw amount',
      drawTotals: 'Approved {{approved}} · Drawn {{drawn}} · Remaining {{remaining}}',
      drawErrorMonth: 'The month must be between 1 and {{max}}.',
      drawErrorAmount: 'Enter a draw amount greater than zero.',
      drawErrorTrack: 'The selected track no longer exists.',
      drawErrorOverApproved: "This draw exceeds the track's approved amount ({{approved}}).",
      drawErrorBalloon: 'Draws cannot be combined with a partial balloon.',
      feeInvalid: 'The fee is outside the supported range. Check the amount on the payoff statement.',
      feeModeLabel: 'How is the fee paid?',
      feeCash: 'In cash',
      feeCapitalized: 'Capitalized into the loan',
      totalBalance: 'Total balances',
      proposedPrincipal: 'New loan principal',
      yearsSuffix: 'years',
      monthsSuffix: 'months',
      termLabel: 'Term',
      monthsValue: '{{months}} months',
      balloonDue: 'Balloon due at maturity',
      balloonComparisonNote:
        'At least one side includes a balloon. The balloon payment is not part of the monthly cash flow the break-even is based on, so it is not a full-payoff figure.',
      existingPayment: 'Current monthly payment',
      existingInterest: 'Remaining interest',
      proposedPayment: 'New monthly payment',
      proposedInterest: 'Interest in the proposal',
      comparisonHeading: 'Cash-flow comparison',
      comparisonLead:
        'The baseline is the existing mortgage. A positive value means the new proposal costs less on that measure.',
      comparisonNote:
        'The comparison includes monthly payments and the one-time fee only. The remaining balance at the end of the horizon is reported separately, and a longer new term is not savings just because the payment is lower.',
      metricsHeading: 'Cost metrics',
      metricsLead:
        'Both sides are priced from the same dated cash flow, so the cost can be compared and not only the payment.',
      metricsCostLabel: 'Effective annual cost (IRR)',
      metricsDurationLabel: 'Weighted duration',
      metricsUnavailable: 'Not available',
      metricsDefinition:
        'The effective cost is the internal rate of return of the dated cash flow: the principal is received at its draw month (or the current balance today) and every payment leaves in its own month, including CPI indexation and a balloon. The payoff fee is paid at closing whether it was paid in cash or capitalized into the loan. Weighted duration is the average repayment time in months, weighted by each payment\'s present value at that rate. The metrics are shown only when the cash flow changes direction once; a plan with later draws may not have a single rate.',
      incomplete: 'Complete the missing fields to see the comparison: {{fields}}.',
      unsavedTitle: 'Leave the refinance page?',
      unsavedBody: 'This page has unsaved changes. Leave anyway?',
      unsavedSave: 'Save changes',
      unsavedSignIn: 'Sign in and save',
      unsavedStay: 'Stay',
      unsavedLeave: 'Leave',
      disclaimer:
        'This is an estimate from the figures entered, not a bank offer, approval or commitment. The payoff fee must come from an official statement; the system never invents a missing fee.',
    },
    shop: {
      metaTitle: 'Shop | Makeyev Finance',
      heading: 'Shop',
      intro:
        'The Makeyev Finance shirt collection. Secure checkout through PayPal, and card details never reach this site.',
      nav: {
        all: 'All designs',
        wishlist: 'Wishlist',
        bag: 'Cart',
      },
      hero: {
        eyebrow: 'The collection',
        title: 'Wear the market',
        cta: 'Browse the collection',
      },
      catalogueHeading: 'All designs',
      catalogueIntro: 'Pick a design, a size and a quantity. Every shirt is the same price.',
      designCount: '{{count}} designs',
      filters: {
        title: 'Filter designs',
        colour: 'Colour',
        theme: 'Print theme',
        all: 'All',
        clear: 'Reset filters',
        showing: 'Showing {{count}} of {{total}} designs',
        empty: 'No designs found',
        emptyHint: 'Try another colour or theme, or reset the filters.',
        searchLabel: 'Search designs',
        searchPlaceholder: 'Search by design name',
        clearSearch: 'Clear search',
        sortLabel: 'Sort order',
        sortCurated: 'Curated order',
        sortName: 'By name',
        page: 'Page {{page}} of {{pages}}',
        previousPage: 'Previous page',
        nextPage: 'Next page',
        paginationLabel: 'Design pages',
      },
      colours: {
        black: 'Black',
        charcoal: 'Charcoal',
        cream: 'Cream',
        green: 'Green',
        navy: 'Navy',
        burgundy: 'Burgundy',
      },
      themes: {
        'bulls-bears': 'Bulls & Bears',
        bagholders: 'Bagholders',
        'wojak-pepe': 'Wojak & Pepe',
        'trader-life': 'Trader Life',
        slogans: 'Slogans',
      },
      themesLabel: 'Print theme',
      themePages: {
        'bulls-bears': {
          title: 'Bulls & Bears',
          intro:
            'The market swings between optimism and panic. These designs celebrate both sides of the same coin.',
          metaTitle: 'Bulls & Bears T-shirts | Makeyev Finance',
          metaDescription:
            'The Bulls & Bears collection: prints about rising markets, falling markets and everything in between.',
        },
        bagholders: {
          title: 'Bagholders',
          intro:
            'For anyone who held too long. Designs about hoping the price comes back, and what happens when it does not.',
          metaTitle: 'Bagholders T-shirts | Makeyev Finance',
          metaDescription:
            'The Bagholders collection: prints about positions left open and the hope that the price comes back.',
        },
        'wojak-pepe': {
          title: 'Wojak & Pepe',
          intro: 'The memes that became the language of the market, printed on a shirt.',
          metaTitle: 'Wojak & Pepe T-shirts | Makeyev Finance',
          metaDescription:
            'The Wojak & Pepe collection: the trading-culture memes everyone knows, printed on cotton T-shirts.',
        },
        'trader-life': {
          title: 'Trader Life',
          intro: 'Screens, charts and the routine of living the market even after the close.',
          metaTitle: 'Trader Life T-shirts | Makeyev Finance',
          metaDescription:
            'The Trader Life collection: prints about long trading days, charts and the fatigue of open positions.',
        },
        slogans: {
          title: 'Slogans',
          intro: 'Short lines that sum up what everyone thinks about the market.',
          metaTitle: 'Slogans T-shirts | Makeyev Finance',
          metaDescription: 'The Slogans collection: short, sharp market lines printed on cotton T-shirts.',
        },
      },
      productType: 'Cotton T-shirt',
      designs: {
        'are-you-gonna-short-that': {
          description: 'The question every short seller hears at the worst possible moment, in bold type across the chest.',
        },
        'bear-annihilator': {
          description: 'A bull\'s answer to every red candle: the bear does not survive the print.',
        },
        'bear-extinction': {
          description: 'The bull\'s dream scenario, printed for everyone who has ever called for zero bears.',
        },
        'bear-inside': {
          description: 'A bear that moved into the portfolio and has no intention of paying rent.',
        },
        'bets': {
          description: 'For the part of the portfolio that is honest about being a bet.',
        },
        'bidens-market': {
          description: 'A warm welcome to the market\'s newest analyst, whoever is holding the chart.',
        },
        'bought-sold': {
          description: 'The full trade, from the confident buy to the reluctant sell, printed in two words.',
        },
        'bought-the-dip': {
          description: 'For the buyer who caught the falling knife and is still smiling about it.',
        },
        'buffett-quote': {
          description: 'The Oracle\'s calm voice, printed for a portfolio that could use it.',
        },
        'bull-and-bear': {
          description: 'The two permanent residents of Wall Street, finally face to face.',
        },
        'bull-liquidator': {
          description: 'A bull on a liquidation spree, for anyone who has watched a short squeeze from the wrong side.',
        },
        'bull-vs-bear': {
          description: 'The oldest matchup in finance, printed in full colour.',
        },
        'bulls': {
          description: 'A herd of optimists, printed for the next green open.',
        },
        'buy-high-sell-low': {
          description: 'The trading strategy nobody admits to, illustrated with perfect confidence.',
        },
        'buy-low-sell-lower': {
          description: 'For the investor whose entry was early and whose exit was even earlier.',
        },
        'buy-the-dip': {
          description: 'The eternal instruction for buyers everywhere, printed while the price was still falling.',
        },
        'community-member': {
          description: 'Promoted from bagholder to community member, with all the rights and none of the gains.',
        },
        'daddy-jensen': {
          description: 'The leather-jacket portrait of the man selling shovels for the AI gold rush.',
        },
        'dead-bear-bounce': {
          description: 'A dead bear taking one last bounce, printed for the believers who called the bottom early.',
        },
        'diamond-hands': {
          description: 'A grip so strong the chart gave up and left the room.',
        },
        'do-nothing': {
          description: 'The most profitable strategy nobody can stick to, printed as a daily reminder.',
        },
        'extreme-fear': {
          description: 'When the fear index needs its own warning label, printed across the chest.',
        },
        'fafo': {
          description: 'The shortest summary of every reckless trade: find out the hard way.',
        },
        'fries-bag': {
          description: 'A demand from the bag that has waited long enough for its fries.',
        },
        'fuck-your-portfolio': {
          description: 'A short review of the portfolio, printed for anyone who has checked their balance this month.',
        },
        'green-candle': {
          description: 'One candle, one hopium, one shirt for the believers in a market that closes green.',
        },
        'healthy-pullback': {
          description: 'The optimistic name for a drop that has not finished dropping.',
        },
        'how-is-trading': {
          description: 'A polite question for a portfolio that is clearly not answering.',
        },
        'how-it-started': {
          description: 'The optimistic screenshot, printed before the rest of the story happened.',
        },
        'i-thought-stonks-only-go-up': {
          description: 'The lesson every new investor learns after their first green week, printed without the hindsight.',
        },
        'inverse-cramer': {
          description: 'Whatever the call was, this shirt takes the other side.',
        },
        'investing-is-easy': {
          description: 'Market open, eyes closed: the daily routine of buying first and reading later.',
        },
        'its-fucking-over': {
          description: 'A short market review for the end of a very long cycle.',
        },
        'its-over': {
          description: 'The bear\'s face after the rally, the rate cut and the earnings beat.',
        },
        'jensun-reborn': {
          description: 'The comeback nobody asked for, back on a shirt where it belongs.',
        },
        'leopold-griffin': {
          description: 'A tribute to the fund manager who discovered leverage at precisely the wrong time.',
        },
        'load-bearing-stocks': {
          description: 'When your portfolio is a structural support for the entire market, wear the warning.',
        },
        'meowbe': {
          description: 'A reminder that long-term investing also means long-term waiting, printed on cotton.',
        },
        'money-come-back': {
          description: 'A message for the money that left the account and never sent a postcard back.',
        },
        'monke': {
          description: 'One monkey, one mission: get the money back, preferably before the next candle.',
        },
        'my-bags-are-getting-heavy': {
          description: 'Hauling the PLTR bag: for the portfolio that got heavier than the original plan.',
        },
        'no-crying-in-the-casino': {
          description: 'A house rule for every gambler dressed as an investor: leave the tears outside.',
        },
        'no-crying-in-the-casino-pepe': {
          description: 'The same house rule, now with a frog who is definitely not crying.',
        },
        'not-a-loss-if-you-dont-sell': {
          description: 'Not a loss until you sell, a sentence printed to make the red numbers easier to read.',
        },
        'nuclear-weapon': {
          description: 'A print with maximum conviction and no risk management department.',
        },
        'one-day-dark': {
          description: 'One day the chart turns, printed for the patient ones.',
        },
        'one-day-light': {
          description: 'The same promise in a lighter colourway, for the same patient ones.',
        },
        'panic-sell': {
          description: 'The fastest button in the app, printed for the moment it gets pressed.',
        },
        'pepe-green-candle': {
          description: 'One green candle on an otherwise red screen, celebrated at full volume.',
        },
        'red-light': {
          description: 'A red-light session for the market, prescribed with total confidence.',
        },
        'revenge-trader': {
          description: 'The comeback trade that starts right after the last one ends badly.',
        },
        'scared-bear': {
          description: 'A bear that has seen the next candle and would like to leave.',
        },
        'see-chart-below': {
          description: 'No explanation needed, just a polite instruction to look at the chart below.',
        },
        'sell': {
          description: 'One word every position eventually hears, usually a little too late.',
        },
        'short-squeeze': {
          description: 'A tiny gain with a very large candle, for the short who stayed too long.',
        },
        'shorted-bitcoin': {
          description: 'For the trader who shorted Bitcoin and learned exactly how that usually ends.',
        },
        'situational-unawareness': {
          description: 'A trader completely unaware of the risk, which is usually when the fun starts.',
        },
        'stonks-only-go-up': {
          description: 'The chart that only points one way, or at least that is how it felt at the top.',
        },
        'stop-loss': {
          description: 'The line you promised yourself you would respect, printed where you can see it.',
        },
        'take-profit': {
          description: 'The rarest button in trading, printed before you talk yourself out of pressing it.',
        },
        'tariff': {
          description: 'A price tag for the trade war, printed with the confidence of a headline.',
        },
        'the-trader': {
          description: 'A portrait of the trader who reads every headline and sleeps through every candle.',
        },
        'to-the-moon-charcoal': {
          description: 'The moon promise in charcoal, for a slightly more restrained kind of optimist.',
        },
        'to-the-moon-cream': {
          description: 'A cream canvas for the oldest promise in trading: the moon is close, this time.',
        },
        'uncle-mojtaba': {
          description: 'A family portrait of the uncle who bought the top and never mentioned it again.',
        },
        'wall-st-bull-and-bear': {
          description: 'The most famous statue in finance, flanked by both sides of the trade.',
        },
        'wall-street': {
          description: 'The street where every bubble is born and every thesis goes to die.',
        },
        'we-are-bagholders': {
          description: 'A collage of everyone still holding: portraits from the most loyal bagholding community in the market.',
        },
        'we-had-a-good-thing': {
          description: 'A quiet tribute to the position that used to look so good on paper.',
        },
        'what-are-your-moves': {
          description: 'The question that ends every quiet evening and starts every bad idea.',
        },
        'wsb': {
          description: 'The homepage of the internet\'s most disciplined trading community, allegedly.',
        },
        '999-amc': {
          description: 'A tribute to the ticker that refused every forecast, straight from the meme portfolio.',
        },
        'a-good-time': {
          description: 'The social battery of every market gathering, printed as a question.',
        },
        'babe-im-already-getting-fucked': {
          description: 'A two-line comic about holding too hard to something that already dropped.',
        },
        'bagholder': {
          description: 'A quiet portrait of the investor who bought the top and made it a lifestyle.',
        },
      },
      viewProduct: 'View product',
      viewProductNamed: 'View {{design}}',
      gallery: {
        front: 'Front',
        back: 'Back',
        detail: 'Print close-up',
        open: 'Open the full-size image',
        close: 'Close the image',
        openModal: 'Open larger view',
        clickToZoom: 'Click to zoom',
        lensHint: 'Move the pointer to magnify',
        next: 'Next image',
        previous: 'Previous image',
        counter: '{{current}} of {{total}}',
        label: 'Image {{current}} of {{total}}',
      },
      chooseSizeCta: 'Choose a size',
      badges: {
        bestseller: 'Bestseller',
        new: 'New',
        limited: 'Limited edition',
      },
      relatedTitle: 'More designs',
      backToShop: 'Back to the shop',
      sizeLabel: 'Size',
      chooseSize: 'Choose a size',
      quantityLabel: 'Quantity',
      decreaseQuantity: 'Decrease quantity',
      increaseQuantity: 'Increase quantity',
      priceLabel: 'Price',
      shippingLabel: 'Shipping',
      shippingFree: 'Free',
      shippingFreeLabel: 'Free shipping',
      shippingAtCheckout: 'Shipping {{amount}} per order',
      totalLabel: 'Total',
      subtotalLabel: 'Subtotal',
      discount: {
        label: 'Discount code',
        placeholder: 'Enter a code',
        apply: 'Apply',
        applied: 'Code applied:',
        remove: 'Remove code',
        invalidCode: 'A code uses letters, digits and hyphens, 2 to 32 characters.',
        discountLabel: 'Discount',
        errors: {
          not_found: 'That code was not found.',
          inactive: 'That code is not active.',
          not_started: 'That code is not active yet.',
          expired: 'That code has expired.',
          min_subtotal: 'That code needs a larger order.',
          exhausted: 'That code has reached its limit.',
          per_user_limit: 'This account has already used that code.',
          invalid: 'That code is not valid.',
          unavailable: 'Checking the code failed. Try again.',
        },
      },
            checkoutForm: {
        title: 'Delivery details',
        intro: 'The order ships to this address, and the receipt goes to this email.',
        email: 'Email address',
        fullName: 'Full name',
        phone: 'Phone',
        street: 'Street and number',
        apartment: 'Apartment or floor (optional)',
        city: 'City',
        postalCode: 'Postal code',
        country: 'We currently ship inside Israel only.',
        error: 'Fill in a full name, phone, street, city, valid postal code and email.',
        savedAddress: 'Saved address',
        savedAddressPlaceholder: 'Choose a saved address (optional)',
      },
      itemsLabel: 'Items',
      each: 'each',
      inStock: 'In stock',
      lowStock: 'Low stock',
      addToBag: 'Add to cart',
      addedToBag: 'Added to cart',
      buyNow: 'Buy now',
      payWith: 'Pay with',
      payWithPayPal: 'Pay with PayPal',
      processing: 'Taking you to PayPal...',
      share: 'Share',
      shareCopied: 'Link copied',
      shareFailed: 'Could not copy the link',
      trust: {
        secure: 'Secure payment through PayPal',
        shipping: 'Ships nationwide',
      },
      wishlistAdd: 'Add to wishlist',
      wishlistRemove: 'Remove from wishlist',
      wishlistTitle: 'Wishlist',
      wishlistEmpty: 'You have not saved any designs yet.',
      wishlistEmptyHint: 'Tap the heart on any design to save it here.',
      wishlistEmptyCta: 'Browse the collection',
      stockNotify: {
        title: 'Back-in-stock alerts',
        intro:
          'Choose a sold-out size and we will email you after it is restocked. We send one confirmation email first; nothing is sent until you confirm.',
        designLabel: 'Design',
        sizeLabel: 'Size',
        emailLabel: 'Email',
        emailPlaceholder: 'you@example.com',
        consent:
          'I agree to receive a confirmation email and one alert when this size is back in stock. I can unsubscribe at any time.',
        submit: 'Email me when it is back',
        sending: 'Sending...',
        checkEmail:
          'Check your inbox and confirm the alert. Nothing is sent until you do.',
        inStock: 'That size is back in stock already. You can order it now.',
        error: 'Could not set up the alert. Try again in a moment.',
        unavailable: 'Back-in-stock email is not available right now.',
        confirmed:
          'Your alert is confirmed. We will email you when this size is back in stock.',
        unsubscribed: 'You are unsubscribed from that alert.',
        invalid: 'That link is invalid or has expired.',
        noSoldOut: 'None of your saved designs is sold out right now.',
      },
      profileShopTitle: 'My shop',
      profileShopIntro: 'Your saved designs and cart stay in this browser and are linked here.',
      profileWishlistLink: 'Wishlist',
      profileBagLink: 'Cart',
      profileWishlistCount: '{{count}} saved designs',
      profileWishlistEmpty: 'No saved designs yet.',
      profileBagCount: '{{count}} items in the cart',
            profileBagEmpty: 'The cart is empty.',
      addresses: {
        title: 'Shipping addresses',
        intro:
          'Save addresses for reuse. The address marked as default is filled in the cart automatically, and you can change it before checkout.',
        empty: 'No saved addresses yet.',
        add: 'Add address',
        label: 'Address label',
        labelHint: 'For example: home or work',
        fullName: 'Full name',
        phone: 'Phone',
        postalCode: 'Postal code',
        street: 'Street and number',
        apartment: 'Apartment or floor (optional)',
        city: 'City',
        makeDefault: 'Use this address as the default',
        countryHint: 'Shipping within Israel only.',
        save: 'Save',
        edit: 'Edit',
        delete: 'Delete',
        deleteConfirm: 'Delete this address?',
        setDefault: 'Set as default',
        defaultBadge: 'Default',
        messages: {
          created: 'Address saved.',
          saved: 'Changes saved.',
          deleted: 'Address deleted.',
          defaulted: 'Address set as default.',
          forbidden: 'Sign in to save addresses.',
          invalid_address: 'Enter a full name, phone, street, city and valid postal code.',
          limit: 'You can save up to 10 addresses.',
          not_found: 'Address not found.',
          error: 'Could not save. Try again.',
        },
      },
      bagTitle: 'Your cart',
      bagEmpty: 'Your cart is empty.',
      bagEmptyHint: 'Add a design to get started.',
      bagEmptyCta: 'Browse the collection',
      bagSuggestions: 'Popular designs',
      bagCount: 'Items: {{count}}',
      bagCountOne: 'One item',
      remove: 'Remove',
      cartShippingNote: 'Shipping is charged once per order.',
      checkout: 'Checkout',
      continueShopping: 'Continue shopping',
      close: 'Close',
      priceUnavailable: 'Price not set',
      priceWas: 'Was:',
      priceNow: 'Now:',
      percentOff: '{{percent}}% off',
      soldOut: 'Sold out',
      soldOutError: 'One size in your cart just sold out. Update the quantity and try again.',
      soldOutSizes: 'These sizes just sold out: {{sizes}}. Update the quantity and try again.',
      checkoutUnavailable: 'Checkout is not available right now.',
      chooseSizeFirst: 'Choose a size to continue.',
      orderError: 'Could not start the payment. Try again in a moment.',
      rateLimited: 'Too many attempts. Try again later.',
      canceled: 'The payment was cancelled and nothing was charged.',
      sizeGuide: {
        title: 'Size guide',
        caption: 'Shirt measurements in centimetres',
        intro: 'Every design is printed on the same cotton tee. Measurements are taken flat.',
        size: 'Size',
        chest: 'Chest width',
        length: 'Body length',
        unit: 'cm',
        fit: 'Regular fit. If you are between two sizes, choose the larger one.',
        tolerance: 'Measurements are approximate and may vary by up to {{value}} cm.',
      },
      returns: {
        title: 'Returns and exchanges',
        body: 'You can cancel an order within 14 days of receiving it, under the Consumer Protection Law. The shirt must be unworn, unwashed and with its tags. Contact us and return it at your own cost; if the item is faulty or not what you ordered, we cover the return. We refund within 14 days of the cancellation notice and charge no cancellation fee. For a different size, contact us to arrange an exchange.',
      },
      details: {
        shipping: {
          title: 'Shipping',
          body: 'The order ships to the address you give PayPal. We email you a receipt when the payment is confirmed. Orders ship 3-7 business days after payment, subject to stock, and we email you when the order ships.',
        },
        care: {
          title: 'Care',
          body: 'Machine wash cold at 30 degrees, do not tumble dry.',
        },
      },
      checkoutDescription: 'Makeyev Finance order',
      thankYou: {
        metaTitle: 'Thank you for your order | Makeyev Finance',
        title: 'Thank you for your order',
        paidBody:
          'Payment received. We email you a receipt, and the order ships to the address you gave PayPal.',
        failedTitle: 'The payment was not completed',
        failedBody:
          'PayPal did not confirm a payment, so nothing was charged. Go back to the shop and try again.',
        back: 'Back to the shop',
        viewBag: 'View cart',
        steps: {
          title: 'What happens next',
          payment: 'Payment received and confirmed by PayPal.',
          receipt: 'We email you a receipt.',
          shipping: 'The order ships to the address you gave PayPal.',
        },
      },
      admin: {
        profileLink: 'Manage shop',
        products: {
          metaTitle: 'Manage products | Makeyev Finance',
          title: 'Manage products',
          intro:
            'The live shop catalogue. Add a design, edit its name, colour, badge, copy and photos, or archive it without deleting it from existing orders.',
          add: 'Add a design',
          edit: 'Edit design',
          save: 'Save',
          archive: 'Archive',
          restore: 'Restore to shop',
          archiveConfirm:
            'Archive this design? It leaves the shop but stays on existing orders.',
          name: 'Design name',
          slug: 'URL slug',
          slugHint: 'for example: bull-run-shirt',
          colour: 'Shirt colour',
          theme: 'Print series',
          badge: 'Badge',
          noBadge: 'No badge',
          descriptionHe: 'Hebrew description',
          descriptionEn: 'English description',
          backImage: 'Back image',
          frontImage: 'Front image (optional)',
          replaceBack: 'Replace back image',
          replaceFront: 'Replace front image',
          removeFront: 'Remove the front image',
          featured: 'Featured design',
          price: 'Shirt price (ILS)',
          priceFromEnv: 'Server default',
          salePrice: 'Sale price (ILS)',
          saleEndsAt: 'Sale ends',
          salePriceShort: 'On sale: {{price}} ILS',
          imageHint: 'PNG, JPEG or WebP, up to 8MB.',
          archived: 'Archived',
          activeCount: 'Active designs ({{count}})',
          archivedCount: 'Archived designs ({{count}})',
          backToOrders: 'Back to orders',
          messages: {
            created: 'The design was added to the catalogue.',
            saved: 'Your changes were saved.',
            archived: 'The design was archived.',
            restored: 'The design is back in the shop.',
            invalid_name: 'The name must be 2 to 80 characters.',
            invalid_slug:
              'The slug may contain lowercase English letters, digits and hyphens only.',
            invalid_colour: 'Unknown colour.',
            invalid_theme: 'Unknown print series.',
            invalid_badge: 'Unknown badge.',
            invalid_description:
              'Add a Hebrew and an English description, up to 400 characters each.',
            invalid_price: 'The price must be a positive amount with at most two decimals.',
            invalid_sale_price: 'The sale price must be below the regular price.',
            invalid_sale_end: 'The sale end date is not valid.',
            missing_back: 'A back image is required.',
            image_too_large: 'The image is too large. The limit is 8MB.',
            invalid_image: 'The file must be PNG, JPEG or WebP.',
            duplicate_slug: 'That slug already exists.',
            not_found: 'The design was not found.',
            forbidden: 'You are not allowed to do that.',
            error: 'Saving failed. Try again.',
          },
        },
        discounts: {
          metaTitle: 'Discount codes | Makeyev Finance',
          title: 'Discount codes',
          intro:
            'One code per order, applied after sale prices. A percent or fixed code reduces the subtotal; a free-shipping code waives shipping only. You can cap the total uses and how many times one account may use a code.',
          add: 'New code',
          save: 'Create code',
          code: 'Code',
          kind: 'Discount type',
          kinds: {
            percent: 'Percent of subtotal',
            fixed: 'Amount in ILS',
            free_shipping: 'Free shipping',
          },
          value: 'Discount value',
          valueHint: 'A whole percent or an amount in ILS',
          minSubtotal: 'Minimum subtotal (ILS)',
          startsAt: 'Starts on',
          endsAt: 'Ends on',
          maxRedemptions: 'Total uses',
          perUserLimit: 'Uses per account',
          noLimit: 'No limit',
          createHint: 'A free-shipping code does not need a value.',
          usage: 'Used {{count}} times',
          usageOfMax: 'of {{max}}',
          minimumShort: 'Over {{amount}}',
          perUserShort: 'Up to {{count}} per account',
          always: 'Active with no dates.',
          dates: 'From {{start}} to {{end}}',
          now: 'now',
          noEnd: 'no end date',
          paused: 'Paused',
          pause: 'Pause',
          resume: 'Resume',
          count: 'Codes ({{count}})',
          empty: 'No codes yet.',
          backToOrders: 'Back to orders',
          percentValue: '{{percent}}% off',
          fixedValue: '{{amount}} off',
          messages: {
            created: 'Code created.',
            paused: 'Code paused.',
            resumed: 'Code resumed.',
            forbidden: 'You do not have permission for this action.',
            invalid_code: 'A code uses letters, digits and hyphens, 2 to 32 characters.',
            invalid_kind: 'Unknown discount type.',
            invalid_value: 'The value must be a whole percent from 1 to 100, or a positive amount.',
            invalid_min_subtotal: 'The minimum subtotal is not valid.',
            invalid_dates: 'The dates are invalid, or the end is before the start.',
            invalid_limit: 'Limits must be positive whole numbers.',
            duplicate_code: 'That code already exists.',
            not_found: 'That code was not found.',
            error: 'The action failed. Try again.',
          },
        },
        metaTitle: 'Shop orders | Makeyev Finance',
        title: 'Shop orders',
        intro:
          'Paid orders, newest first. You can update the fulfilment status of each order. Marking an order shipped emails the buyer when mail is configured on the server.',
        empty: 'No paid orders yet.',
        searchLabel: 'Search orders',
        searchPlaceholder: 'Order reference or buyer email',
        statusFilter: 'Fulfilment status',
        allStatuses: 'All statuses',
        searchAction: 'Search',
        clearSearch: 'Clear',
        results: 'Showing {{count}} of {{total}} orders',
        noResults: 'No orders match this search.',
        paginationLabel: 'Order pages',
        pagination: 'Page {{page}} of {{pages}}',
        previousPage: 'Previous page',
        nextPage: 'Next page',
        reference: 'Order reference',
        items: 'Items',
        total: 'Total',
        buyer: 'Buyer',
        guest: 'Guest',
        paidAt: 'Paid',
        shipTo: 'Shipping address',
        noAddress: 'PayPal did not provide a shipping address.',
        fulfillment: 'Fulfilment status',
        carrierLabel: 'Carrier',
        carrierHint: 'Optional',
        trackingLabel: 'Tracking number',
        trackingHint: 'Optional; shown in the buyer email and on this card',
        save: 'Save status',
        updatedAt: 'Last updated: {{date}}',
        notifiedAt: 'Buyer notified by email: {{date}}',
        history: 'Fulfilment history',
        historyEmpty: 'The status has not been updated yet.',
        historyBy: 'by {{email}}',
        refundTitle: 'Refund',
        refundIntro:
          'Refunds the full captured amount through PayPal. Stock is not changed; add returned items back with the stock form above.',
        refundConfirm: 'I understand this refunds the full amount and cannot be undone',
        refundAction: 'Refund full amount',
        refundedBadge: 'Refunded',
        refundAmount: 'Refunded {{amount}}',
        refundedAt: 'Refunded {{date}}',
        refundedBy: 'by {{email}}',
        refundStatus: 'PayPal status: {{status}}',
        statuses: {
          unfulfilled: 'Unfulfilled',
          packed: 'Packed',
          shipped: 'Shipped',
        },
        analytics: {
          title: 'Shop analytics',
          intro:
            'Aggregate counts for the last {{days}} days, in UTC. The shop stores no visitor data; these are the same counters the public shop writes.',
          views: 'Product views',
          addToBag: 'Added to bag',
          checkouts: 'Checkout starts',
          purchases: 'Purchases',
          topDesigns: 'Top designs',
          design: 'Design',
          noActivity: 'No shop activity in this period.',
          unavailable: 'Analytics are unavailable right now.',
          rangeLabel: 'Date range',
          range7: '7 days',
          range30: '30 days',
          range90: '90 days',
          conversionTitle: 'Conversion rates',
          conversionIntro: 'Percentage of the previous step. A dash means there is not enough data yet.',
          viewToBag: 'View to add to bag',
          bagToPurchase: 'Add to bag to purchase',
          viewToPurchase: 'View to purchase',
          exportCsv: 'Export CSV',
          exportEmpty: 'No data to export in this range.',
        },
        stock: {
          title: 'Stock',
          intro:
            'Adding units increases the current stock. The starting stock comes from the server configuration and is seeded once, so this is the only way to return items to stock.',
          size: 'Size',
          available: 'In stock',
          low: 'Low stock',
          lowSummary: 'Restock needed: {{sizes}}',
          addLabel: 'How many to add',
          add: 'Add to stock',
          unavailable: 'Stock has not been configured on the server.',
        },
      },
      email: {
        shipped: {
          subject: 'Your order has shipped | Makeyev Finance',
          heading: 'Your order has shipped',
          intro: 'Order {{reference}} is on its way.',
          itemLabel: 'Item',
          sizeLabel: 'Size',
          quantityLabel: 'Quantity',
          carrierLabel: 'Carrier',
          trackingLabel: 'Tracking number',
          closing: 'Thank you for shopping with Makeyev Finance.',
        },
        stockConfirm: {
          subject: 'Confirm your back-in-stock alert | Makeyev Finance',
          heading: 'Confirm your back-in-stock alert',
          intro:
            'Confirm that you want an email when {{design}} in size {{size}} is back in stock.',
          confirmLabel: 'Confirm the alert',
          confirmHint:
            'This link expires in 7 days. If you did not ask for this alert, ignore this email and nothing will be sent.',
          unsubscribeLabel: 'Unsubscribe',
          unsubscribeHint: 'You can unsubscribe from this alert at any time.',
        },
        stockBack: {
          subject: '{{design}} is back in stock | Makeyev Finance',
          heading: 'Back in stock',
          intro: '{{design}} in size {{size}} is back in stock at Makeyev Finance.',
          productLabel: 'View the design',
          productHint: 'Stock is limited. The size is not reserved for you.',
          unsubscribeLabel: 'Unsubscribe from this alert',
          unsubscribeHint:
            'You are receiving this because you confirmed a back-in-stock alert.',
        },
        receipt: {
          subject: 'Order {{reference}} confirmed | Makeyev Finance',
          heading: 'Thank you for your order',
          intro: 'We received your payment for order {{reference}}.',
          itemLabel: 'Item',
          sizeLabel: 'Size',
          quantityLabel: 'Qty',
          priceLabel: 'Price',
                    subtotalLabel: 'Subtotal',
          discountLabel: 'Discount',
          shippingLabel: 'Shipping',
          freeShipping: 'Free',
          totalLabel: 'Total',
          closing:
            'We email you again when the order ships. Thank you for shopping with Makeyev Finance.',
        },
      },
    },
    indexesBar: {
      monthlyChange: 'Monthly change',
      yearlyChange: 'Yearly change',
      ariaLabel: 'Price indexes',
      // Short English labels for the CBS index names (the CBS feed only
      // publishes Hebrew names).
      shortNames: {
        cpi: 'CPI',
        residentialConstruction: 'Residential input',
        commercialConstruction: 'Commercial input',
      },
      // Hover-tooltip copy for each index row (see IndexesBar's FeedAnchor):
      // what the index measures, then (below) how it reaches a mortgage.
      descriptions: {
        cpi: 'The consumer price index tracks how the prices households pay for a basket of goods and services change',
        residentialConstruction:
          'The residential construction input index tracks the cost of materials and labour for residential building',
        commercialConstruction:
          'The commercial and office construction input index tracks input costs for that sector',
      },
      // The tooltip's second clause: how each index reaches a mortgage or loan.
      mortgageEffects: {
        cpi: 'CPI is the index used to link mortgage tracks to inflation, so its rise grows the linked balance and the monthly payment',
        residentialConstruction: 'It drives the cost of building a new home, so it feeds new-build prices rather than a mortgage payment',
        commercialConstruction: 'It drives building costs for commercial and office property rather than a mortgage payment',
      },
    },
    marketTracker: {
      ariaLabel: 'Market prices',
      proxyOf: 'Tracks {{proxy}}',
      indexPoints: 'Index level in points',
      futuresNote: 'COMEX front-month futures, above the spot price',
      staleTooltip: 'Cached data, may be out of date',
      assets: {
        sp500: 'SPY',
        nasdaq: 'QQQ',
        ta35: 'TA-35',
        gold: 'GOLD',
        bitcoin: 'BTC',
        usdils: 'USD/ILS',
      },
    },
    rates: {
      title: 'Average rates',
      subtitle: 'Average mortgage rates',
      intro:
        'The Bank of Israel publishes a monthly effective average rate on new housing loans, by period to repayment. The tables show the official data, including the last 12 months.',
      indexedTitle: 'CPI-indexed mortgages',
      nonIndexedTitle: 'Non-indexed mortgages',
      indexedNote: 'Effective rates on new CPI-indexed housing loans, by period to repayment.',
      nonIndexedNote:
        'Effective rates on new loans in the non-indexed shekel sector, by period to repayment.',
      current: 'Current rate',
      currentBadge: 'Latest',
      validFrom: 'Rate valid from {{date}}',
      historyTitle: 'Monthly history',
      historyCaption: 'The last 12 months. The first row is the current rate.',
      historyHint: 'Scroll the table sideways',
      month: 'Valid from',
      average: 'Average',
      loading: 'Loading Bank of Israel data...',
      errorTitle: 'Could not load the average rates',
      errorBody: 'Try again, or open the official table on the Bank of Israel site.',
      retry: 'Try again',
      retrying: 'Retrying...',
      empty: 'No data was published for this period.',
      unavailable: 'The data is not available right now. Try again later.',
      stale: 'Showing the last data we had, which could not be refreshed. It may be out of date.',
      source: 'Source: Bank of Israel',
      sourceLink: 'The official table on the Bank of Israel site',
      sourceUrl: 'https://www.boi.org.il/en/information/interestrates/mortgage/',
      buckets: {
        over25: 'More than 25 years',
        '20to25': '20-25 years',
        '15to20': '15-20 years',
        '10to15': '10-15 years',
        '5to10': '5-10 years',
        '1to5': '1-5 years',
        upTo5: 'Up to 5 years',
        upTo1: 'Up to 1 year',
      },
      footnotes: {
        periods: 'Periods include their upper bound.',
        upTo1:
          'The "up to 1 year" period also includes loans whose rate-reset date is not known in advance.',
        source:
          'These are the effective average rates the Bank of Israel publishes for early-repayment-fee calculations. They are not an offer or a bank commitment.',
      },
    },
    wishlist: {
      save: 'Save topic',
      saved: 'Saved',
      badge: 'Saved topics · {{count}}',
      badgeAria: 'Open your saved topics',
      panelTitle: 'Your saved topics',
      panelHint: 'Saved topics are attached to the message you send through the contact form',
      send: 'Send via the contact form',
      removeAria: 'Remove {{title}} from the list',
      addedToast: 'Topic added to your saved topics',
      removedToast: 'Topic removed from your saved topics',
      formTitle: 'Your saved topics',
      emailTopicsTitle: 'Topics saved from the calculator',
      emailQuestion: 'Topic {{number}}',
      emailSnapshotTitle: 'Calculator details',
    },
    comments: {
      title: 'Comments',
      empty: 'No comments yet. Be the first to write one.',
      loading: 'Loading comments...',
      loadError: 'Loading the comments failed. Please try again.',
      signInPrompt: 'Sign in to comment',
      placeholder: 'Write a comment...',
      submit: 'Post comment',
      reply: 'Reply',
      replyTo: 'Replying to {{name}}',
      cancel: 'Cancel',
      edit: 'Edit',
      saveEdit: 'Save changes',
      edited: 'edited',
      // A comment whose author's account has since been deleted keeps the name
      // it was posted under and gains this beside it (the parentheses are added
      // in the markup, like the "edited" marker).
      deletedAuthor: 'deleted account',
      deleted: 'This comment was removed',
      delete: 'Delete',
      deleteConfirmTitle: 'Delete comment',
      deleteConfirmBody: 'The comment will be removed. Its replies will stay.',
      deleteFailed: 'Deleting failed. Please try again.',
      deletedToast: 'Comment deleted',
      showMore: 'Show more comments',
      showMoreReplies_one: 'Show 1 more reply',
      // English has no "two" plural category, so this duplicates _other; the key
      // exists because both language files must carry the same set (Hebrew is
      // the one that actually selects it).
      showMoreReplies_two: 'Show {{count}} more replies',
      showMoreReplies_other: 'Show {{count}} more replies',
      collapseReplies: 'Collapse replies',
      expandReplies: 'Expand replies',
      blocked: 'Your comment contains language that is not allowed, so it was not posted.',
      rateLimited: 'Too many comments. Please try again in a minute.',
      genericError: 'Posting failed. Please try again.',
    },
    replies: {
      title: 'Replies to you',
      empty: 'No replies to your comments yet.',
      loadError: 'Loading the replies failed. Please try again.',
      // Same rule as the article thread: a reply from an account that has since
      // been deleted keeps its name and says so.
      deletedAuthor: 'deleted account',
      view: 'View in the article',
    },
    savedMixes: {
      saveAction: 'Save this mix',
      saving: 'Saving...',
      saveTitle: 'Save this mix',
      labelLabel: 'Name',
      labelPlaceholder: 'e.g. First home mix',
      defaultLabel: 'Mix',
      confirm: 'Save',
      cancel: 'Cancel',
      signIn: 'Sign in to save',
      saved: 'Mix saved',
      saveError: 'Saving failed. Please try again.',
      capReached: 'You can save up to 4 mixes. Remove one to add another.',
      profileTitle: 'My saved mixes',
      empty: 'You have not saved any mixes yet.',
      loading: 'Loading...',
      loadError: 'Loading your mixes failed. Please try again.',
      load: 'Load in calculator',
      myMixesLink: 'My mixes',
      delete: 'Delete',
      deleteConfirmTitle: 'Delete mix',
      deleteConfirmBody: 'This mix will be deleted permanently.',
      deleteError: 'Deleting failed. Please try again.',
      total: 'Mortgage amount',
      monthlyPayment: 'Monthly payment',
      propertyPrice: 'Property price',
      capital: 'Equity',
      income: 'Net monthly income',
      purpose: 'Purpose',
      termFor_one: 'For a term of 1 year',
      termFor_two: 'For a term of 2 years',
      termFor_other: 'For a term of {{count}} years',
      unsavedTitle: 'Unsaved changes',
      unsavedBody: 'This mix is not saved. It stays in this browser until you refresh or close it. Leave anyway?',
      unsavedLeave: 'Leave',
      unsavedStay: 'Stay',
      savedState: 'Saved',
      unsavedSave: 'Save',
      editingMix: 'Editing mix',
      newMix: 'New mix',
      newMixConfirmTitle: 'Start a new mix',
      newMixConfirmBody:
        'Your current mix has unsaved changes. Starting a new mix clears the calculator and stops editing the loaded mix.',
      newMixConfirmAction: 'Start new mix',
      duplicateName: 'You already have a mix with this name. Choose a different name.',
      loadOtherMixTitle: 'Load another mix?',
      loadOtherMixBody:
        'The current mix has unsaved changes. Loading another mix will discard them.',
      loadOtherMixAction: 'Load mix',
    },
    savedComparisons: {
      profileTitle: 'My saved comparisons',
      empty: 'You have not saved any comparisons yet.',
      loading: 'Loading...',
      loadError: 'Loading comparisons failed. Try again.',
      myComparisonsLink: 'My comparisons',
      loadOtherTitle: 'Load another comparison?',
      loadOtherBody:
        'The current comparison has unsaved changes. Loading another comparison will discard them.',
      loadOtherAction: 'Load comparison',
      open: 'Open comparison',
      rename: 'Rename',
      duplicate: 'Duplicate',
      delete: 'Delete',
      deleteConfirmTitle: 'Delete comparison',
      deleteConfirmBody: 'The comparison will be deleted permanently.',
      deleteError: 'Delete failed. Try again.',
      cancel: 'Cancel',
      renameTitle: 'Rename comparison',
      renameConfirm: 'Save',
      labelLabel: 'Comparison name',
      labelPlaceholder: 'For example: First home, two mixes',
      saveTitle: 'Save comparison',
      saveAction: 'Save comparison',
      saving: 'Saving...',
      signIn: 'Sign in to save',
      signInAndSave: 'Sign in and save',
      savedState: 'Comparison saved',
      defaultLabel: 'Comparison',
      confirm: 'Save',
      capReached: 'You can save up to 4 comparisons.\nRemove one to add another.',
      capRemoveHint: 'Remove one comparison, then you can save this one.',
      removeOne: 'Remove',
      duplicateName: 'A comparison with this name already exists. Choose another name.',
      saveError: 'Saving failed. Try again.',
      mixes: 'Mixes',
      loan: 'Mortgage amount',
      property: 'Property value',
      updated: 'Updated {{when}}',
      copyName: '{{label}} (copy)',
      unsavedTitle: 'Leave this comparison?',
      unsavedBody:
        'This comparison has unsaved changes. You can save them, leave without saving, or go back to the comparison.',
      unsavedBodySignedOut:
        'This comparison has unsaved changes. Sign in to save them, or leave without saving.',
      unsavedSave: 'Save changes',
      unsavedDiscard: 'Leave without saving',
      unsavedStay: 'Back to comparison',
    },
    savedRefinances: {
      profileTitle: 'Saved refinance plans',
      empty: 'You have not saved any refinance plans yet.',
      loading: 'Loading...',
      loadError: 'Loading your proposals failed. Try again.',
      myPlansLink: 'My plans',
      loadOtherTitle: 'Load another plan?',
      loadOtherBody:
        'The current plan has unsaved changes. Loading another plan will discard them.',
      loadOtherAction: 'Load plan',
      saveAndLoad: 'Save and load',
      open: 'Open in refinance',
      delete: 'Delete',
      deleteConfirmTitle: 'Delete plan',
      deleteConfirmBody: 'The plan will be deleted permanently.',
      deleteError: 'Delete failed. Try again.',
      cancel: 'Cancel',
      saveTitle: 'Save refinance proposal',
      savePlanTitle: 'Save refinance plan',
      saveNewTitle: 'Save a new plan',
      saveAsNew: 'Save as new plan',
      copySuffix: '(copy)',
      planHint: 'All {{count}} offers will be saved together as one plan.',
      saveAction: 'Save proposal',
      savePlanAction: 'Save plan',
      saving: 'Saving...',
      signIn: 'Sign in to save',
      saved: 'Proposal saved',
      savedPlan: 'Plan saved',
      defaultLabel: 'Refinance proposal',
      defaultPlanLabel: 'Refinance plan',
      labelLabel: 'Proposal name',
      planLabelLabel: 'Plan name',
      labelPlaceholder: 'For example: First home refinance',
      confirm: 'Save',
      capReached: 'You can save up to 4 plans.\nRemove one to add another.',
      capRemoveHint: 'Remove one plan, then you can save this one.',
      removeOne: 'Remove',
      duplicateName: 'A proposal with this name already exists. Choose another name.',
      planDuplicateName: 'A plan with this name already exists. Choose another name.',
      saveError: 'Saving failed. Try again.',
      existingTracks: 'Existing tracks',
      proposedTracks: 'Proposed tracks',
      proposals: 'Offers in plan',
      balance: 'Total balances',
      updated: 'Updated {{when}}',
    },
    auth: {
      account: 'Account',
      loginLink: 'Sign in',
      signOut: 'Sign out',
      profileItem: 'Profile',
      pageTitle: 'Sign in or register',
      tabSignIn: 'Sign in',
      tabSignUp: 'Register',
      emailLabel: 'Email address',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Confirm password',
      passwordMismatch: 'The passwords do not match',
      nameLabel: 'Full name',
      signInAction: 'Sign in',
      signUpAction: 'Create account',
      submitting: 'Sending...',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      errorInvalidCredentials: 'Wrong email address or password',
      errorEmailInUse: 'That email address is already registered',
      errorPasswordLength: 'The password must be at least 8 characters',
      errorGeneric: 'Something went wrong. Please try again',
      errorAccountNotLinked:
        'This address is already registered with a password that was not verified. Verify it, then sign in with Google',
      errorSocialFailed: 'Google sign-in failed. Please try again',
      errorSocialExpired: 'The sign-in attempt expired or was blocked. Please try again',
      errorSocialLinkStuck:
        'This Google account is linked to an account that no longer exists. Contact us to release the link',
      errorDeleteSignInRequired:
        'Sign in first to finish deleting the account, then open the link in the message again',
      verifyRequired: 'Verify your email address before signing in',
      // The panel never claims the account exists before the address is
      // verified. It states only that the mail went out, and the sentence leads
      // into the masked address shown as a chip beneath it (user-requested).
      verifyTitle: 'The verification email has been sent to',
      resend: 'Resend the verification email',
      resendSent: 'We sent another verification email',
      backToSignIn: 'Back to sign in',
      forgotPassword: 'Forgot password?',
      resetTitle: 'Reset your password',
      resetRequestHint: 'We will email you a 4-digit code to reset your password',
      resetRequestAction: 'Send the code',
      resetSent: 'We sent a 4-digit code to this address:',
      resetCodeLabel: '4-digit code',
      resetCodeHint: 'The code expires 5 minutes after it is sent',
      resetNewPasswordLabel: 'New password',
      resetAction: 'Reset password',
      resetVerifyAction: 'Verify code',
      resetResend: 'Send a new code',
      resetResendSent: 'We sent a new code. The previous one is no longer valid',
      resetResendIn: 'Send a new code in {{seconds}}s',
      resetResendExhausted: 'Three codes were sent. If none arrived, request a new code from the sign-in form',
      resetDone: 'Your password has been updated. You can now sign in with the new password',
      resetInvalidCode: 'The code is wrong or has expired',
      resetTooManyAttempts: 'Too many attempts. Request a new code and try again',
      otpErrorTooManyRequests: 'Too many requests. Please wait a minute and try again',
      socialGoogle: 'Google',
      orEmail: 'or sign in with email',
      signedInAs: 'Signed in as {{email}}',
      advisorTitle: 'Advisor area',
      advisorBody: 'This page is available to advisors and admins only',
      clientTitle: 'Client area',
      clientBody: 'This page is available to signed-in users only',
      profileTitle: 'Profile',
      profileRoleLabel: 'Account type',
      roleClient: 'Client',
      roleAdvisor: 'Advisor',
      roleAdmin: 'Admin',
      profileAccountTitle: 'Account',
      profileChangePasswordTitle: 'Change password',
      profileCurrentPasswordLabel: 'Current password',
      profileRevokeOtherSessions: 'Sign out of all other devices',
      profileChangePasswordAction: 'Update password',
      profilePasswordChanged: 'Your password has been updated',
      profileErrorInvalidPassword: 'The current password is wrong',
      profileSignOutAll: 'Sign out of all devices',
      // An account created through Google has no password at all, so the same
      // button and modal set a first one instead of changing it.
      profileSetPasswordTitle: 'Set a password',
      profileSetPasswordHint:
        'This account has no password, it signs in with Google. Once a password is set you can sign in with email and password too',
      profileSetPasswordAction: 'Save the password',
      profileSetPasswordDone: 'Password set. You can now sign in with email and password too',
      profileSetPasswordHasPassword:
        'This account already has a password. Use change password instead',
      profileSetPasswordTooManyAttempts: 'Too many attempts. Please wait a minute and try again',
      profileDeleteAccount: 'Delete account',
      profileDeleteTitle: 'Delete account',
      profileDeleteWarning:
        'The account will be deleted permanently, including your saved mixes. Comments you already wrote stay on the articles, shown under the name you posted with and marked "(deleted account)". Registering again with the same verified email attaches those comments and every reply to you to the new account. The account cannot be restored',
      profileDeleteConfirmLabel: 'To confirm, type {{word}}',
      profileDeleteConfirmWord: 'DELETE',
      profileDeleteConfirmMismatch: 'The word you typed does not match',
      // The password the account proves itself with. Better Auth checks it
      // before the deletion code is mailed, so a typo is answered rather than
      // ignored.
      profileDeletePasswordHint: 'The password is checked before the deletion code is sent',
      profileDeletePasswordRequired: 'Enter your password',
      // The first button mails the code; the account goes when that code is
      // typed into the modal's second step.
      profileDeleteSendCode: 'Send a code',
      profileDeleteAction: 'Delete',
      profileDeleting: 'Deleting...',
      profileDeleteSessionExpired: 'This action needs a fresh sign-in. Sign in again and retry',
      // The second step: the mailed code is the last thing between the account
      // and its deletion.
      profileDeleteCodeTitle: 'Enter the deletion code',
      profileDeleteCodeSentTo: 'We sent a deletion code to',
      profileDeleteCodeLabel: 'Deletion code',
      profileDeleteCodeHint: 'The code has letters and numbers, and is valid for 30 minutes',
      profileDeleteInvalidCode: 'The code is wrong or has expired',
      profileDeleteResendCode: 'Send a new code',
      profileDeleteResendSent: 'A new code was sent',
      profileDeleteTooManyAttempts: 'Too many requests. Please wait a minute and try again',
      emails: {
        subject: 'Verify your email address',
        heading: 'Verify your email address',
        greetingPrefix: 'Hello',
        greetingGeneric: 'Hello,',
        body: 'To finish creating your account, please verify your email address',
        cta: 'Verify email',
        ignore: 'If you did not request this account, you can ignore this message',
        otpSubject: 'Your password reset code',
        otpHeading: 'Reset your password',
        otpBody: 'Enter this code in the password reset form:',
        otpExpiry: 'The code is valid for 5 minutes',
        otpIgnore:
          'If you did not ask to reset your password, you can ignore this message. Your password stays unchanged',
        deleteSubject: 'Your account deletion code',
        deleteHeading: 'Delete your account',
        deleteBody:
          'To delete the account permanently, enter this code in the delete-account window on your profile page. The account and your saved mixes will be deleted. Comments you already wrote stay on the articles',
        deleteExpiry: 'The code is valid for 30 minutes',
        deleteIgnore:
          'If you did not ask to delete the account, you can ignore this message. The account will not be deleted',
        signature: 'Makeyev Finance',
      },
    },
  },
}
