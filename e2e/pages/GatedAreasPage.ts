import { type Download, type Locator, type Page } from '@playwright/test'

/**
 * Page object for the signed-in admin, advisor and client areas used by the
 * signed-in browser specs. Selectors live here, never inline in a spec.
 */
export class GatedAreasPage {
  readonly page: Page
  readonly adminQuestionsTitle: Locator
  readonly adminInboxTitle: Locator
  readonly adminInbox: Locator
  readonly adminInboxQuestions: Locator
  readonly adminSubscribersTitle: Locator
  readonly adminSubscribersTabPrice: Locator
  readonly adminSubscribersTabMarketing: Locator
  readonly adminMarketingActive: Locator
  readonly adminMarketingPending: Locator
  readonly adminMarketingWithdrawn: Locator
  readonly adminMarketingForm: Locator
  readonly adminMarketingConfirm: Locator
  readonly adminMarketingList: Locator
  readonly adminMarketingSubject: Locator
  readonly adminMarketingMessageInput: Locator
  readonly adminMarketingImage: Locator
  readonly adminMarketingImagePreview: Locator
  readonly adminSubscribersMessage: Locator
  readonly adminOrdersTitle: Locator
  readonly adminProductsTitle: Locator
  readonly adminDiscountsTitle: Locator
  readonly adminShippingTitle: Locator
  readonly adminShippingCreate: Locator
  readonly adminShippingList: Locator
  readonly adminShippingCountry: Locator
  readonly adminShippingRate: Locator
  readonly adminShippingMessage: Locator
  readonly adminReviewsTitle: Locator
  readonly adminSalesTitle: Locator
  readonly adminAnalytics: Locator
  readonly adminNavQuestions: Locator
  readonly adminNavInbox: Locator
  readonly adminAnalyticsRangeLinks: Locator
  readonly adminProductReviewLinks: Locator
  readonly advisorWorkspace: Locator
  readonly advisorTaskDashboard: Locator
  readonly advisorReports: Locator
  readonly crmPipeline: Locator
  readonly documentLibrary: Locator
  readonly adminPartners: Locator
  readonly crmCaseList: Locator
  readonly crmCaseItem: Locator
  readonly crmCasesEmpty: Locator
  readonly crmDetailPrompt: Locator
  readonly crmCaseDetail: Locator
  readonly crmCaseDeal: Locator
  readonly crmCaseNotes: Locator
  readonly crmCaseTasks: Locator
  readonly crmCaseDocuments: Locator
  readonly crmCaseBankLetters: Locator
  readonly crmCaseSurveys: Locator
  readonly documentEmpty: Locator
  readonly documentAddToggle: Locator
  readonly documentTitleInput: Locator
  readonly documentSubmit: Locator
  readonly documentItems: Locator
  readonly documentTitles: Locator
  readonly documentStatuses: Locator
  readonly documentUploadInput: Locator
  readonly documentGeneralUpload: Locator
  readonly documentFilenames: Locator
  readonly documentDownloadLinks: Locator
  readonly documentVerifyButtons: Locator
  readonly documentNotice: Locator
  readonly bankLettersEmpty: Locator
  readonly bankLetterLocale: Locator
  readonly bankLetterCreate: Locator
  readonly bankLetterCards: Locator
  readonly bankLetterSubjects: Locator
  readonly bankLetterMissing: Locator
  readonly bankLetterRecipient: Locator
  readonly bankLetterSubjectInput: Locator
  readonly bankLetterBodyInput: Locator
  readonly bankLetterSave: Locator
  readonly bankLetterNotice: Locator
  readonly bankLetterApprove: Locator
  readonly bankLetterDownload: Locator
  readonly bankLetterApprovedCards: Locator
  readonly bankSubmissionsEmpty: Locator
  readonly bankSubmissionLetter: Locator
  readonly bankSubmissionReference: Locator
  readonly bankSubmissionNote: Locator
  readonly bankSubmissionSubmit: Locator
  readonly bankSubmissionEvents: Locator
  readonly bankSubmissionDeleteButtons: Locator
  readonly caseNoteInput: Locator
  readonly caseNoteAdd: Locator
  readonly caseNoteRows: Locator
  readonly caseNoteBodies: Locator
  readonly caseNoteEditButtons: Locator
  readonly caseNoteEditInput: Locator
  readonly caseNoteSaveButtons: Locator
  readonly caseNoteDeleteButtons: Locator
  readonly caseNoteDeleteConfirm: Locator
  readonly caseNotesEmpty: Locator
  readonly crmTaskAddToggle: Locator
  readonly crmTaskTitleInput: Locator
  readonly crmTaskSubmit: Locator
  readonly crmTaskRows: Locator
  readonly crmTaskTitles: Locator
  readonly crmTaskCompleteButtons: Locator
  readonly crmTaskReopenButtons: Locator
  readonly crmTaskDeleteButtons: Locator
  readonly documentNeedsCorrection: Locator
  readonly documentNoteInput: Locator
  readonly documentCorrectionSave: Locator
  readonly documentFileDelete: Locator
  readonly documentDelete: Locator
  readonly bankLetterRegenerate: Locator
  readonly bankLetterDelete: Locator
  readonly bankLetterPreview: Locator
  readonly bankLetterPreviewFrame: Locator
  readonly bankLetterPreviewBody: Locator
  readonly documentLibraryItems: Locator
  readonly documentLibraryTitles: Locator
  readonly documentLibraryMeta: Locator
  readonly documentLibraryAddToggle: Locator
  readonly documentLibraryTitleInput: Locator
  readonly documentLibraryPublisherInput: Locator
  readonly documentLibraryUrlInput: Locator
  readonly documentLibraryVersionInput: Locator
  readonly documentLibrarySubmit: Locator
  readonly documentLibraryNotice: Locator
  readonly adminPartnerAdd: Locator
  readonly adminPartnerModal: Locator
  readonly adminPartnerNameInput: Locator
  readonly adminPartnerEmailInput: Locator
  readonly adminPartnerSpecialtyInput: Locator
  readonly adminPartnerEnabledInput: Locator
  readonly adminPartnerSubmit: Locator
  readonly adminPartnerCards: Locator
  readonly adminReferralCards: Locator
  readonly adminReferralStatusContacted: Locator
  readonly partnerCards: Locator
  readonly partnerRequestModal: Locator
  readonly partnerRequestPhone: Locator
  readonly partnerRequestNote: Locator
  readonly partnerRequestConsent: Locator
  readonly partnerRequestSubmit: Locator
  readonly partnerReferralCards: Locator
  readonly partnerWithdrawDialog: Locator
  readonly partnerWithdrawConfirm: Locator
  readonly surveyCreateToggle: Locator
  readonly surveyTitleInput: Locator
  readonly surveyQuestionPrompt: Locator
  readonly surveyQuestionRows: Locator
  readonly surveyCreateSubmit: Locator
  readonly surveyItems: Locator
  readonly surveyResponseCount: Locator
  readonly surveyDeleteConfirm: Locator
  readonly clientSurveyItems: Locator
  readonly clientSurveyClosedNotes: Locator
  readonly surveyAnswerForms: Locator
  readonly surveySubmittedNote: Locator
  readonly adminClientEmail: Locator
  readonly adminLoadMixes: Locator
  readonly adminClientFound: Locator
  readonly adminMixSelect: Locator
  readonly adminAdvisorEmail: Locator
  readonly adminCreateSubmit: Locator
  readonly adminCreateSuccess: Locator
  readonly dealWorkspace: Locator
  readonly dealOverview: Locator
  readonly dealPropertyValue: Locator
  readonly caseNotes: Locator
  readonly advisorSharePanel: Locator
  readonly advisorShareStatuses: Locator
  readonly advisorShareRevokeButtons: Locator
  readonly clientTasks: Locator
  readonly clientDocuments: Locator
  readonly clientBankLettersPanel: Locator
  readonly clientSurveys: Locator
  readonly supportTickets: Locator
  readonly partnerDirectory: Locator
  readonly gatedArea: Locator

  constructor(page: Page) {
    this.page = page
    this.adminQuestionsTitle = page.getByTestId('admin-questions-title')
    this.adminInboxTitle = page.getByTestId('admin-inbox-title')
    this.adminInbox = page.getByTestId('admin-inbox')
    this.adminInboxQuestions = page.getByTestId('admin-inbox-unansweredQuestions')
    this.adminSubscribersTitle = page.getByTestId('admin-subscribers-title')
    this.adminSubscribersTabPrice = page.getByTestId('admin-subscribers-tab-price')
    this.adminSubscribersTabMarketing = page.getByTestId('admin-subscribers-tab-marketing')
    this.adminMarketingActive = page.getByTestId('admin-marketing-active')
    this.adminMarketingPending = page.getByTestId('admin-marketing-pending')
    this.adminMarketingWithdrawn = page.getByTestId('admin-marketing-withdrawn')
    this.adminMarketingForm = page.getByTestId('admin-marketing-form')
    this.adminMarketingConfirm = page.getByTestId('admin-marketing-confirm')
    this.adminMarketingList = page.getByTestId('admin-marketing-list')
    this.adminMarketingSubject = page.getByTestId('admin-marketing-subject')
    this.adminMarketingMessageInput = page.getByTestId('admin-marketing-message-input')
    this.adminMarketingImage = page.getByTestId('admin-marketing-image')
    this.adminMarketingImagePreview = page.getByTestId('admin-marketing-image-preview')
    this.adminSubscribersMessage = page.getByTestId('admin-subscribers-message')
    this.adminOrdersTitle = page.getByTestId('admin-orders-title')
    this.adminProductsTitle = page.getByTestId('admin-products-title')
    this.adminDiscountsTitle = page.getByTestId('admin-discounts-title')
    this.adminShippingTitle = page.getByTestId('admin-shipping-title')
    this.adminShippingCreate = page.getByTestId('admin-shipping-create')
    this.adminShippingList = page.getByTestId('admin-shipping-list')
    this.adminShippingCountry = page.getByTestId('admin-shipping-country')
    this.adminShippingRate = page.getByTestId('admin-shipping-rate')
    this.adminShippingMessage = this.adminShippingCreate.getByTestId('admin-shipping-message')
    this.adminReviewsTitle = page.getByTestId('admin-reviews-title')
    this.adminSalesTitle = page.getByTestId('admin-sales-title')
    this.adminAnalytics = page.getByTestId('admin-analytics')
    this.adminNavQuestions = page.locator('[data-testid="admin-nav-questions"]:visible')
    this.adminNavInbox = page.locator('[data-testid="admin-nav-inbox"]:visible')
    this.adminAnalyticsRangeLinks = page.locator('[data-testid^="admin-analytics-range-"]')
    this.adminProductReviewLinks = page.locator('[data-testid^="admin-product-reviews-"]')
    this.advisorWorkspace = page.getByTestId('advisor-crm-workspace')
    this.advisorTaskDashboard = page.getByTestId('crm-task-dashboard')
    this.advisorReports = page.getByTestId('advisor-reports')
    this.crmPipeline = page.getByTestId('crm-pipeline')
    this.documentLibrary = page.getByTestId('document-library')
    this.adminPartners = page.getByTestId('admin-partners')
    this.crmCaseList = page.getByTestId('crm-case-list')
    this.crmCaseItem = page.getByTestId('crm-case-item').first()
    this.crmCasesEmpty = page.getByTestId('crm-cases-empty')
    this.crmDetailPrompt = page.getByTestId('crm-detail-prompt')
    this.crmCaseDetail = page.getByTestId('crm-case-detail')
    this.crmCaseDeal = page.getByTestId('crm-case-deal')
    this.crmCaseNotes = page.getByTestId('crm-case-notes')
    this.crmCaseTasks = page.getByTestId('crm-case-tasks')
    this.crmCaseDocuments = page.getByTestId('crm-case-documents')
    this.crmCaseBankLetters = page.getByTestId('crm-case-bank-letters')
    this.crmCaseSurveys = page.getByTestId('case-surveys')
    this.documentEmpty = page.getByTestId('case-documents-empty').first()
    this.documentAddToggle = page.getByTestId('case-document-add-toggle').first()
    this.documentTitleInput = page.getByTestId('case-document-title-input').first()
    this.documentSubmit = page.getByTestId('case-document-submit').first()
    this.documentItems = page.getByTestId('case-document-item')
    this.documentTitles = page.getByTestId('case-document-title')
    this.documentStatuses = page.getByTestId('case-document-status')
    this.documentUploadInput = page.getByTestId('case-document-upload-input').first()
    this.documentGeneralUpload = page.getByTestId('case-document-general-upload').first()
    this.documentFilenames = page.getByTestId('case-document-filename')
    this.documentDownloadLinks = page.getByTestId('case-document-download')
    this.documentVerifyButtons = page.getByTestId('case-document-verify')
    this.documentNotice = page.getByTestId('case-document-notice').first()
    this.bankLettersEmpty = page.getByTestId('bank-letters-empty').first()
    this.bankLetterLocale = page.getByTestId('bank-letter-locale').first()
    this.bankLetterCreate = page.getByTestId('bank-letter-create').first()
    this.bankLetterCards = page.getByTestId('bank-letter-card')
    this.bankLetterSubjects = page.getByTestId('bank-letter-subject')
    this.bankLetterMissing = page.getByTestId('bank-letter-missing').first()
    this.bankLetterRecipient = page.getByTestId('bank-letter-recipient').first()
    this.bankLetterSubjectInput = page.getByTestId('bank-letter-subject-input').first()
    this.bankLetterBodyInput = page.getByTestId('bank-letter-body-input').first()
    this.bankLetterSave = page.getByTestId('bank-letter-save').first()
    this.bankLetterNotice = page.getByTestId('bank-letter-notice').first()
    this.bankLetterApprove = page.getByTestId('bank-letter-approve')
    this.bankLetterDownload = page.getByTestId('bank-letter-download')
    this.bankLetterApprovedCards = page.locator(
      '[data-testid="bank-letter-card"][data-letter-status="approved"]',
    )
    this.bankSubmissionsEmpty = page.getByTestId('bank-submissions-empty').first()
    this.bankSubmissionLetter = page.getByTestId('bank-submission-letter').first()
    this.bankSubmissionReference = page.getByTestId('bank-submission-reference').first()
    this.bankSubmissionNote = page.getByTestId('bank-submission-note').first()
    this.bankSubmissionSubmit = page.getByTestId('bank-submission-submit').first()
    this.bankSubmissionEvents = page.getByTestId('bank-submission-event')
    this.bankSubmissionDeleteButtons = page.getByTestId('bank-submission-delete')
    this.caseNoteInput = page.getByTestId('case-note-input').first()
    this.caseNoteAdd = page.getByTestId('case-note-add').first()
    this.caseNoteRows = page.getByTestId('case-note')
    this.caseNoteBodies = page.getByTestId('case-note-body')
    this.caseNoteEditButtons = page.getByTestId('case-note-edit')
    this.caseNoteEditInput = page.getByTestId('case-note-edit-input')
    this.caseNoteSaveButtons = page.getByTestId('case-note-save')
    this.caseNoteDeleteButtons = page.getByTestId('case-note-delete')
    this.caseNoteDeleteConfirm = page.getByTestId('case-note-delete-confirm')
    this.caseNotesEmpty = page.getByTestId('case-notes-empty').first()
    this.crmTaskAddToggle = page.getByTestId('crm-task-add-toggle').first()
    this.crmTaskTitleInput = page.getByTestId('crm-task-title-input').first()
    this.crmTaskSubmit = page.getByTestId('crm-task-submit').first()
    this.crmTaskRows = page.getByTestId('crm-task-row')
    this.crmTaskTitles = page.getByTestId('crm-task-title')
    this.crmTaskCompleteButtons = page.getByTestId('crm-task-complete')
    this.crmTaskReopenButtons = page.getByTestId('crm-task-reopen')
    this.crmTaskDeleteButtons = page.getByTestId('crm-task-delete')
    this.documentNeedsCorrection = page.getByTestId('case-document-needs-correction').first()
    this.documentNoteInput = page.getByTestId('case-document-note-input').first()
    this.documentCorrectionSave = page.getByTestId('case-document-correction-save').first()
    this.documentFileDelete = page.getByTestId('case-document-file-delete').first()
    this.documentDelete = page.getByTestId('case-document-delete').first()
    this.bankLetterRegenerate = page.getByTestId('bank-letter-regenerate').first()
    this.bankLetterDelete = page.getByTestId('bank-letter-delete').first()
    this.bankLetterPreview = page.getByTestId('bank-letter-preview').first()
    this.bankLetterPreviewFrame = page.getByTestId('bank-letter-preview-frame').first()
    this.bankLetterPreviewBody = page
      .frameLocator('[data-testid="bank-letter-preview-frame"]')
      .locator('body')
    this.documentLibraryItems = page.getByTestId('document-library-item')
    this.documentLibraryTitles = page.getByTestId('document-library-link')
    this.documentLibraryMeta = page.getByTestId('document-library-meta')
    this.documentLibraryAddToggle = page.getByTestId('document-library-add-toggle').first()
    this.documentLibraryTitleInput = page.getByTestId('document-library-title-input').first()
    this.documentLibraryPublisherInput = page.getByTestId('document-library-publisher-input').first()
    this.documentLibraryUrlInput = page.getByTestId('document-library-url-input').first()
    this.documentLibraryVersionInput = page.getByTestId('document-library-version-input').first()
    this.documentLibrarySubmit = page.getByTestId('document-library-submit').first()
    this.documentLibraryNotice = page.getByTestId('document-library-notice').first()
    this.adminPartnerAdd = page.getByTestId('admin-partner-add')
    this.adminPartnerModal = page.getByTestId('admin-partner-modal')
    this.adminPartnerNameInput = page.getByTestId('admin-partner-name')
    this.adminPartnerEmailInput = page.getByTestId('admin-partner-email')
    this.adminPartnerSpecialtyInput = page.getByTestId('admin-partner-specialty')
    this.adminPartnerEnabledInput = page.getByTestId('admin-partner-enabled')
    this.adminPartnerSubmit = page.getByTestId('admin-partner-submit')
    this.adminPartnerCards = page.getByTestId('admin-partner-card')
    this.adminReferralCards = page.getByTestId('admin-referral-card')
    this.adminReferralStatusContacted = page.getByTestId('admin-referral-status-contacted')
    this.partnerCards = page.getByTestId('partner-card')
    this.partnerRequestModal = page.getByTestId('partner-request-modal')
    this.partnerRequestPhone = page.getByTestId('partner-request-phone')
    this.partnerRequestNote = page.getByTestId('partner-request-note')
    this.partnerRequestConsent = page.getByTestId('partner-request-consent')
    this.partnerRequestSubmit = page.getByTestId('partner-request-submit')
    this.partnerReferralCards = page.getByTestId('partner-referral-card')
    this.partnerWithdrawDialog = page.getByTestId('partner-withdraw-dialog')
    this.partnerWithdrawConfirm = page.getByTestId('partner-withdraw-dialog-confirm')
    this.surveyCreateToggle = page.getByTestId('survey-create-toggle')
    this.surveyTitleInput = page.getByTestId('survey-title-input')
    this.surveyQuestionPrompt = page.getByTestId('survey-question-prompt')
    this.surveyQuestionRows = page.getByTestId('survey-question-row')
    this.surveyCreateSubmit = page.getByTestId('survey-create-submit')
    this.surveyItems = page.getByTestId('survey-item')
    this.surveyResponseCount = page.getByTestId('survey-response-count')
    this.surveyDeleteConfirm = page.getByTestId('survey-delete-confirm')
    this.clientSurveyItems = page.getByTestId('client-survey-item')
    this.clientSurveyClosedNotes = page.getByTestId('survey-closed-note')
    this.surveyAnswerForms = page.getByTestId('survey-answer-form')
    this.surveySubmittedNote = page.getByTestId('survey-submitted-note')
    this.adminClientEmail = page.getByTestId('crm-admin-client-email')
    this.adminLoadMixes = page.getByTestId('crm-admin-load-mixes')
    this.adminClientFound = page.getByTestId('crm-admin-client-found')
    this.adminMixSelect = page.getByTestId('crm-admin-mix-select')
    this.adminAdvisorEmail = page.getByTestId('crm-admin-advisor-email')
    this.adminCreateSubmit = page.getByTestId('crm-admin-create-submit')
    this.adminCreateSuccess = page.getByTestId('crm-admin-create-success')
    this.dealWorkspace = page.getByTestId('deal-workspace')
    this.dealOverview = page.getByTestId('deal-overview')
    this.dealPropertyValue = page.getByTestId('deal-property-value')
    this.caseNotes = page.getByTestId('case-notes')
    this.advisorSharePanel = page.getByTestId('advisor-share-panel')
    this.advisorShareStatuses = page.getByTestId('advisor-share-status')
    this.advisorShareRevokeButtons = page.getByTestId('advisor-share-revoke')
    this.clientTasks = page.getByTestId('client-tasks')
    this.clientDocuments = page.getByTestId('client-documents')
    this.clientBankLettersPanel = page.getByTestId('client-bank-letters-panel')
    this.clientSurveys = page.getByTestId('client-surveys')
    this.supportTickets = page.getByTestId('support-tickets')
    this.partnerDirectory = page.getByTestId('partner-directory')
    this.gatedArea = page.getByTestId('gated-area')
  }

  async goto(path: string): Promise<void> {
    await this.page.goto(path)
  }

  /** Chooses a destination, enters a refused rate and waits for the error line. */
  async submitInvalidShippingRate(countryCode: string, rate = '-5'): Promise<void> {
    await this.adminShippingCountry.selectOption(countryCode)
    await this.adminShippingRate.fill(rate)
    await this.adminShippingCreate.locator('button[type="submit"]').click()
    await this.adminShippingMessage.waitFor({ state: 'visible' })
  }

  /** Opens the marketing tab on /admin/subscribers. */
  async openMarketingTab(): Promise<void> {
    await this.adminSubscribersTabMarketing.click()
  }

  /** Fills the subject and message of the marketing broadcast form. */
  async fillMarketingBroadcast(subject: string, message: string): Promise<void> {
    await this.adminMarketingSubject.fill(subject)
    await this.adminMarketingMessageInput.fill(message)
  }

  /** Chooses a file in the optional marketing image field. */
  async chooseMarketingImage(name: string, mimeType: string, buffer: Buffer): Promise<void> {
    await this.adminMarketingImage.setInputFiles({ name, mimeType, buffer })
  }

  /** Submits the marketing broadcast form. */
  async submitMarketingBroadcast(): Promise<void> {
    await this.adminMarketingForm.locator('button[type="submit"]').click()
  }

  /** Opens the first case in the advisor CRM workspace. */
  async openFirstCase(): Promise<void> {
    await this.crmCaseItem.click()
  }

  /** Revokes the first advisor share shown on the client workspace. */
  async revokeFirstShare(): Promise<void> {
    await this.advisorShareRevokeButtons.first().click()
  }

  /** Adds a case note on the client workspace. */
  async addCaseNote(body: string): Promise<void> {
    await this.caseNoteInput.fill(body)
    await this.caseNoteAdd.click()
  }

  /** Creates a task in the open advisor case panel. */
  async addCrmTask(title: string): Promise<void> {
    await this.crmTaskAddToggle.click()
    await this.crmTaskTitleInput.fill(title)
    await this.crmTaskSubmit.click()
  }

  /** The task row whose title includes the given text. */
  crmTaskRowContaining(title: string): Locator {
    return this.crmTaskRows.filter({ hasText: title })
  }

  /** Marks the matching task complete. */
  async completeCrmTask(title: string): Promise<void> {
    await this.crmTaskRowContaining(title).getByTestId('crm-task-complete').click()
  }

  /** Reopen button inside the matching task row. */
  crmTaskReopenIn(title: string): Locator {
    return this.crmTaskRowContaining(title).getByTestId('crm-task-reopen')
  }

  /** Deletes the matching task row. */
  async deleteCrmTask(title: string): Promise<void> {
    await this.crmTaskRowContaining(title).getByTestId('crm-task-delete').click()
  }

  /** Requests a document item in the open advisor case panel. */
  async requestDocument(title: string): Promise<void> {
    await this.documentAddToggle.click()
    await this.documentTitleInput.fill(title)
    await this.documentSubmit.click()
  }

  /** Uploads one file to the first requested document item. */
  async uploadDocumentFile(name: string, mimeType: string, buffer: Buffer): Promise<void> {
    await this.documentUploadInput.setInputFiles({ name, mimeType, buffer })
  }

  /** Uploads one unrequested general file to the open advisor case panel. */
  async uploadGeneralDocumentFile(name: string, mimeType: string, buffer: Buffer): Promise<void> {
    await this.documentGeneralUpload.setInputFiles({ name, mimeType, buffer })
  }

  /** The document file rows whose filename includes the given text. */
  documentFilenameContaining(name: string): Locator {
    return this.documentFilenames.filter({ hasText: name })
  }

  /** Clicks the download link of the first document file and returns the download. */
  async downloadFirstDocument(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.documentDownloadLinks.first().click(),
    ])
    return download
  }

  /** Marks the first requested document item verified. */
  async verifyFirstDocument(): Promise<void> {
    await this.documentVerifyButtons.first().click()
  }

  /** Creates a bank letter draft in the chosen language. */
  async createBankLetter(locale: 'he' | 'en'): Promise<void> {
    await this.bankLetterLocale.selectOption(locale)
    await this.bankLetterCreate.click()
  }

  /** Saves the recipient, subject and body of the first bank letter. */
  async fillBankLetter(recipient: string, subject: string, body: string): Promise<void> {
    await this.bankLetterRecipient.fill(recipient)
    await this.bankLetterSubjectInput.fill(subject)
    await this.bankLetterBodyInput.fill(body)
    await this.bankLetterSave.click()
  }

  /** Acknowledges missing fields when required, then approves the first bank letter. */
  async approveFirstBankLetter(): Promise<void> {
    const card = this.bankLetterCards.first()
    const acknowledge = card.getByTestId('bank-letter-acknowledge')
    if ((await acknowledge.count()) > 0) await acknowledge.check()
    await card.getByTestId('bank-letter-approve').click()
  }

  /** Clicks the download link of the first approved bank letter and returns the download. */
  async downloadFirstBankLetter(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.bankLetterDownload.first().click(),
    ])
    return download
  }

  /** Records an advisor-reported bank submission for the approved letter. */
  async recordBankSubmission(
    letterSubject: string,
    reference: string,
    note: string,
  ): Promise<void> {
    await this.bankSubmissionLetter.selectOption({ label: letterSubject })
    await this.bankSubmissionReference.fill(reference)
    await this.bankSubmissionNote.fill(note)
    await this.bankSubmissionSubmit.click()
  }

  /** Deletes the first recorded bank submission event. */
  async deleteFirstBankSubmission(): Promise<void> {
    await this.bankSubmissionDeleteButtons.first().click()
  }

  /** Requests a correction on the first document request with an advisor note. */
  async requestCorrectionForFirstDocument(note: string): Promise<void> {
    await this.documentNeedsCorrection.click()
    await this.documentNoteInput.fill(note)
    await this.documentCorrectionSave.click()
  }

  /** Deletes the first document file. */
  async deleteFirstDocumentFile(): Promise<void> {
    await this.documentFileDelete.click()
  }

  /** Deletes the first document request. */
  async deleteFirstDocumentItem(): Promise<void> {
    await this.documentDelete.click()
  }

  /** Rebuilds the first bank letter draft, accepting or dismissing the prompt. */
  async regenerateFirstBankLetter(accept = true): Promise<void> {
    this.page.once('dialog', (dialog) => {
      if (accept) void dialog.accept()
      else void dialog.dismiss()
    })
    await this.bankLetterRegenerate.click()
  }

  /** Deletes the first bank letter. */
  async deleteFirstBankLetter(): Promise<void> {
    await this.bankLetterDelete.click()
  }

  /** Expands the preview details of the first bank letter. */
  async openBankLetterPreview(): Promise<void> {
    await this.bankLetterPreview.locator('summary').click()
  }

  /** The document library item whose text includes the given string. */
  documentLibraryItemContaining(text: string): Locator {
    return this.documentLibraryItems.filter({ hasText: text })
  }

  /** Adds an official document library link in the admin editor. */
  async addDocumentLibraryItem(input: {
    title: string
    publisher: string
    url: string
    version?: string
  }): Promise<void> {
    await this.documentLibraryAddToggle.click()
    await this.documentLibraryTitleInput.fill(input.title)
    await this.documentLibraryPublisherInput.fill(input.publisher)
    await this.documentLibraryUrlInput.fill(input.url)
    if (input.version) await this.documentLibraryVersionInput.fill(input.version)
    await this.documentLibrarySubmit.click()
  }

  /** Edits a document library item identified by its current title. */
  async editDocumentLibraryItem(
    currentTitle: string,
    nextTitle: string,
    version?: string,
  ): Promise<void> {
    await this.documentLibraryItemContaining(currentTitle)
      .getByTestId('document-library-edit')
      .click()
    await this.documentLibraryTitleInput.fill(nextTitle)
    if (version !== undefined) await this.documentLibraryVersionInput.fill(version)
    await this.documentLibrarySubmit.click()
  }

  /** Deletes a document library item identified by its title. */
  async deleteDocumentLibraryItem(title: string): Promise<void> {
    await this.documentLibraryItemContaining(title)
      .getByTestId('document-library-delete')
      .click()
  }

  /** The admin partner card whose text includes the given name. */
  adminPartnerCardContaining(name: string): Locator {
    return this.adminPartnerCards.filter({ hasText: name })
  }

  /** Adds a partner in the admin panel. */
  async addAdminPartner(name: string, email: string): Promise<void> {
    await this.adminPartnerAdd.click()
    await this.adminPartnerNameInput.fill(name)
    await this.adminPartnerEmailInput.fill(email)
    await this.adminPartnerSubmit.click()
  }

  /** Opens the edit modal for the matching partner and saves the given changes. */
  async editAdminPartner(
    currentName: string,
    patch: { name?: string; specialty?: string; enabled?: boolean },
  ): Promise<void> {
    await this.adminPartnerCardContaining(currentName)
      .getByTestId('admin-partner-edit')
      .click()
    if (patch.name !== undefined) await this.adminPartnerNameInput.fill(patch.name)
    if (patch.specialty !== undefined) {
      await this.adminPartnerSpecialtyInput.fill(patch.specialty)
    }
    if (patch.enabled !== undefined) {
      await this.adminPartnerEnabledInput.setChecked(patch.enabled)
    }
    await this.adminPartnerSubmit.click()
  }

  /** Deletes the matching partner from the admin panel and confirms. */
  async deleteAdminPartner(name: string): Promise<void> {
    await this.adminPartnerCardContaining(name).getByTestId('admin-partner-delete').click()
    await this.page.getByTestId('admin-partner-delete-dialog-confirm').click()
  }

  /** The admin referral card whose text includes the given partner name. */
  adminReferralCardContaining(name: string): Locator {
    return this.adminReferralCards.filter({ hasText: name })
  }

  /** Marks the matching admin referral as contacted. */
  async markAdminReferralContacted(name: string): Promise<void> {
    await this.adminReferralCardContaining(name)
      .getByTestId('admin-referral-status-contacted')
      .click()
  }

  /** The client partner card whose text includes the given name. */
  partnerCardContaining(name: string): Locator {
    return this.partnerCards.filter({ hasText: name })
  }

  /** Sends a referral request to the matching partner from the client directory. */
  async requestPartnerReferral(name: string, phone: string, note: string): Promise<void> {
    await this.partnerCardContaining(name).getByTestId('partner-request-open').click()
    await this.partnerRequestPhone.fill(phone)
    await this.partnerRequestNote.fill(note)
    await this.partnerRequestConsent.check()
    await this.partnerRequestSubmit.click()
  }

  /** The client referral card whose text includes the given partner name. */
  partnerReferralCardContaining(name: string): Locator {
    return this.partnerReferralCards.filter({ hasText: name })
  }

  /** Withdraws consent on the matching client referral and confirms the dialog. */
  async withdrawPartnerReferral(name: string): Promise<void> {
    await this.partnerReferralCardContaining(name).getByTestId('partner-referral-withdraw').click()
    await this.partnerWithdrawConfirm.click()
  }

  /** The advisor survey item whose text includes the given title. */
  surveyItemContaining(title: string): Locator {
    return this.surveyItems.filter({ hasText: title })
  }

  /** Creates a survey with one rating question in the open advisor case. */
  async createRatingSurvey(title: string, prompt: string): Promise<void> {
    await this.surveyCreateToggle.click()
    await this.surveyTitleInput.fill(title)
    await this.surveyQuestionPrompt.first().fill(prompt)
    await this.surveyCreateSubmit.click()
  }

  /** Creates a survey with a single-choice question and a free-text question. */
  async createMixedSurvey(
    title: string,
    input: { choicePrompt: string; options: string; textPrompt: string },
  ): Promise<void> {
    await this.surveyCreateToggle.click()
    await this.surveyTitleInput.fill(title)
    const first = this.surveyQuestionRows.nth(0)
    await first.getByTestId('survey-question-prompt').fill(input.choicePrompt)
    await first.getByTestId('survey-question-type').selectOption('singleChoice')
    await first.getByTestId('survey-question-options').fill(input.options)
    await this.page.getByTestId('survey-question-add').click()
    const second = this.surveyQuestionRows.nth(1)
    await second.getByTestId('survey-question-prompt').fill(input.textPrompt)
    await second.getByTestId('survey-question-type').selectOption('text')
    await this.surveyCreateSubmit.click()
  }

  /** Closes or reopens the matching survey through its status button. */
  async toggleSurveyStatus(title: string): Promise<void> {
    await this.surveyItemContaining(title).getByTestId('survey-status-toggle').click()
  }

  /** Selects a single-choice option on the matching client survey. */
  async answerSurveyChoice(title: string, questionId: string, option: string): Promise<void> {
    await this.clientSurveyItemContaining(title)
      .getByTestId(`survey-answer-${questionId}`)
      .locator(`input[type="radio"][value="${option}"]`)
      .check()
  }

  /** Fills a free-text answer on the matching client survey. */
  async fillSurveyTextAnswer(title: string, questionId: string, text: string): Promise<void> {
    await this.clientSurveyItemContaining(title)
      .getByTestId(`survey-answer-${questionId}`)
      .locator('textarea')
      .fill(text)
  }

  /** Checks consent and submits the matching client survey answer. */
  async submitSurveyAnswer(title: string): Promise<void> {
    const item = this.clientSurveyItemContaining(title)
    await item.getByTestId('survey-consent-checkbox').check()
    await item.getByTestId('survey-answer-submit').click()
  }

  /** Opens the results panel for the matching survey. */
  async viewSurveyResults(title: string): Promise<void> {
    await this.surveyItemContaining(title).getByTestId('survey-results-toggle').click()
  }

  /** Deletes the matching survey and confirms the prompt. */
  async deleteSurvey(title: string): Promise<void> {
    await this.surveyItemContaining(title).getByTestId('survey-delete').click()
    await this.surveyDeleteConfirm.click()
  }

  /** The client survey card whose text includes the given title. */
  clientSurveyItemContaining(title: string): Locator {
    return this.clientSurveyItems.filter({ hasText: title })
  }

  /** Answers the matching client survey rating question and submits with consent. */
  async answerSurveyRating(title: string, questionId: string, rating: number): Promise<void> {
    const item = this.clientSurveyItemContaining(title)
    await item
      .getByTestId(`survey-answer-${questionId}`)
      .locator(`input[type="radio"][value="${rating}"]`)
      .check()
    await item.getByTestId('survey-consent-checkbox').check()
    await item.getByTestId('survey-answer-submit').click()
  }

  /** Looks up a client by email, picks a saved mix and assigns a case to an advisor. */
  async createAdminCase(
    clientEmail: string,
    mixLabel: string,
    advisorEmail: string,
  ): Promise<void> {
    await this.adminClientEmail.fill(clientEmail)
    await this.adminLoadMixes.click()
    await this.adminClientFound.waitFor({ state: 'visible' })
    await this.adminMixSelect.selectOption({ label: mixLabel })
    await this.adminAdvisorEmail.fill(advisorEmail)
    await this.adminCreateSubmit.click()
  }
}
