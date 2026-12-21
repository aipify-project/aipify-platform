import type {
  AcademyLanguage,
  AcademySurface,
  Audience,
  CertificationStatus,
  CourseStatus,
  DifficultyLevel,
  ModuleType,
  QuestionType,
  WorkflowStep,
} from "./constants";

export type AcademyOverview = {
  active_courses: number;
  certified_users: number;
  expiring_certifications: number;
  completion_rate: number;
  courses_requiring_review: number;
  recommended_improvements: number;
};

export type AcademyModule = {
  id: string;
  module_order: number;
  module_type: ModuleType;
  title: string;
  content: Record<string, unknown>;
  estimated_minutes: number;
};

export type AcademyQuestion = {
  id: string;
  question_type: QuestionType;
  prompt: string;
  options: unknown[];
  correct_answer?: string | null;
  difficulty_score: number;
};

export type AcademyCourse = {
  id: string;
  title: string;
  description: string;
  audience: Audience;
  difficulty: DifficultyLevel;
  language: AcademyLanguage;
  estimated_duration_minutes: number;
  certification_required: boolean;
  renewal_period_days: number | null;
  passing_threshold: number;
  exam_question_count?: number | null;
  product_key?: string | null;
  cover_url?: string | null;
  cover_alt?: string | null;
  cover_caption?: string | null;
  status: CourseStatus;
  workflow_step: WorkflowStep;
  objective: string;
  outline: unknown[];
  content_types: unknown[];
  ai_generation_notes: Record<string, unknown>;
  video_production_meta: Record<string, unknown>;
  published_at: string | null;
  category_id?: string | null;
  modules: AcademyModule[];
  questions: AcademyQuestion[];
  created_at: string;
  updated_at: string;
};

export type AcademyAnalytics = {
  completion_rate: number;
  pass_rate: number;
  average_score: number;
  module_drop_off_rate: number;
  most_difficult_questions: Array<{ prompt: string; difficulty_score: number }>;
  retraining_opportunities: number;
};

export type AcademyRecommendation = {
  key: string;
  message_key: string;
  count?: number;
};

export type AcademyAuditEntry = {
  id: string;
  event_type: string;
  summary: string;
  created_at: string;
};

export type WorkflowStepInfo = {
  step: WorkflowStep;
  order: number;
};

export type AcademyStudioCenter = {
  has_access: boolean;
  surface?: AcademySurface;
  overview?: AcademyOverview;
  courses?: AcademyCourse[];
  analytics?: AcademyAnalytics;
  recommendations?: AcademyRecommendation[];
  audit?: AcademyAuditEntry[];
  workflow?: WorkflowStepInfo[];
  default_passing_threshold?: number;
  principle?: string;
  supported_languages?: string[];
  video_production_readiness?: Record<string, string>;
};

export type AcademyStudioLabels = {
  title: string;
  subtitle: string;
  loading: string;
  back: string;
  principle: string;
  emptyState: string;
  emptyStateTitle?: string;
  emptyStateDescription?: string;
  createFirstProgram?: string;
  viewDocumentation?: string;
  overview: Record<string, string>;
  sections: Record<string, string>;
  table: Record<string, string>;
  audiences: Record<string, string>;
  difficulties: Record<string, string>;
  moduleTypes: Record<string, string>;
  questionTypes: Record<string, string>;
  certStatuses: Record<string, string>;
  courseStatuses: Record<string, string>;
  workflowSteps: Record<string, string>;
  languages: Record<string, string>;
  recommendations: Record<string, string>;
  analytics: Record<string, string>;
  quickActions: Record<string, string>;
  workflow: Record<string, string>;
  export: Record<string, string>;
  sellerCatalog: {
    synced: string;
    syncPending: string;
    syncFailed: string;
    courseKey: string;
  };
  issuerReadiness?: {
    title: string;
    body: string;
    missingLegalName: string;
    missingOrganizationNumber: string;
    missingCountry: string;
    missingLogo: string;
    missingCurrency: string;
    openCompanyProfile: string;
    openRecruitment: string;
    openProducts: string;
    requestChange: string;
    askKompis: string;
    kompisPrompt: string;
    selectProductFamily: string;
    productFamilyRequired: string;
    productFamilyCourseExists: string;
    noPublishedProducts: string;
  };
  youDecide: string;
  categoriesHelp?: string;
  categoriesEmpty?: string;
  categoriesUnavailable?: string;
  participantsEmpty?: string;
  certificatesHelp?: string;
  materialsHelp?: string;
  settingsHelp?: string;
  courseTypes?: {
    general: string;
    certification: string;
  };
  audienceBoth?: string;
  searchCourses?: string;
  filterAllStatuses?: string;
  editCourse?: string;
  saveCourse?: string;
  previewCourse?: string;
  saved?: string;
  saveFailed?: string;
  unpublishCourse?: string;
  unpublishUnavailable?: string;
  openCertificates?: string;
  openMaterials?: string;
  coursesEmptySearch?: string;
  descriptionLabel?: string;
  editCategory?: string;
  archiveCategory?: string;
  categorySaved?: string;
  categoryArchived?: string;
  archiveCourse?: string;
  courseArchived?: string;
  moveCategoryUp?: string;
  moveCategoryDown?: string;
  addChapter?: string;
  editChapter?: string;
  saveChapter?: string;
  removeChapter?: string;
  chapterTitle?: string;
  chapterBody?: string;
  chapterType?: string;
  chapterMinutes?: string;
  chapterImageUrl?: string;
  chapterImageAlt?: string;
  chapterImageCaption?: string;
  chapterVideoUrl?: string;
  chapterVideoCaption?: string;
  chapterTranscript?: string;
  chapterLinkLabel?: string;
  chapterLinkUrl?: string;
  addLink?: string;
  moveChapterUp?: string;
  moveChapterDown?: string;
  chaptersEmpty?: string;
  chaptersUnavailable?: string;
  chapterSaved?: string;
  chapterRemoved?: string;
  participantsUnavailable?: string;
  participantsCourse?: string;
  participantsStatus?: string;
  participantsProgress?: string;
  participantsLesson?: string;
  participantsName?: string;
  progressStatuses?: Record<string, string>;
  certificatesUnavailable?: string;
  certificatesEmpty?: string;
  certificatesCourse?: string;
  certificatesStatus?: string;
  certificatesScore?: string;
  certificatesIssued?: string;
  certificatesLearner?: string;
  materialsEmpty?: string;
  materialsCourse?: string;
  materialsChapter?: string;
  materialsFiles?: string;
  materialsLinks?: string;
  settingsPassingThreshold?: string;
  settingsLanguages?: string;
  settingsCertificationCourses?: string;
  settingsIssuerReady?: string;
  settingsIssuerIncomplete?: string;
  selectProduct?: string;
  productFirstHelp?: string;
  passMarkLabel?: string;
  questionCountLabel?: string;
  questionCountHelp?: string;
  bankSizeLabel?: string;
  requiredCorrectLabel?: string;
  examRulesInvalid?: string;
  examRulesBankTooSmall?: string;
  examRulesStoragePending?: string;
  productStoragePending?: string;
  openOwnProducts?: string;
  noProductsForCourse?: string;
  chapterImageUpload?: string;
  chapterImageLibrary?: string;
  chapterImageUploadUnavailable?: string;
  participantsHelp?: string;
  numericUnverified?: string;
  prepareLanguageVersion?: string;
  translationPlanReady?: string;
  translationPlanFailed?: string;
  translationReviewRequired?: string;
  editQuestion?: string;
  addQuestion?: string;
  saveQuestion?: string;
  removeQuestion?: string;
  questionPrompt?: string;
  questionOption?: string;
  questionCorrectAnswer?: string;
  questionsEmpty?: string;
  questionsUnavailable?: string;
  questionSaved?: string;
  questionRemoved?: string;
  courseAdministration?: string;
  createCourseCta?: string;
  openCourse?: string;
  backToCourses?: string;
  courseWorkspaceTabs?: {
    details: string;
    chapters: string;
    questions: string;
    exam: string;
    language: string;
    materials: string;
    publish: string;
  };
  filterAllProducts?: string;
  filterAllCategories?: string;
  filterAllAudiences?: string;
  filterAllLanguages?: string;
  overviewPublishedCourses?: string;
  overviewChapters?: string;
  overviewQuestions?: string;
  courseCover?: string;
  courseCoverHelp?: string;
  courseCoverEmpty?: string;
  courseCoverUpload?: string;
  courseCoverSave?: string;
  courseCoverRemove?: string;
  coverSaved?: string;
  coverSaveFailed?: string;
  coverStoragePending?: string;
  coverUploaded?: string;
  coverUploading?: string;
  examCountNotConfigured?: string;
  examCountNotConfiguredHelp?: string;
  examLegacyDrawHelp?: string;
  languageCatalogFallback?: string;
  languageCatalogUnavailable?: string;
  newChapter?: string;
  searchChapters?: string;
  selectChapter?: string;
  chapterTitleRequired?: string;
  chapterContentRequired?: string;
  chapterMinutesUnit?: string;
  addChapterImage?: string;
  addChapterVideo?: string;
  chapterImageUploaded?: string;
  cancelEdit?: string;
  removeChapterConfirm?: string;
  searchQuestions?: string;
  questionPromptRequired?: string;
  previousPage?: string;
  nextPage?: string;
  unsavedChangesConfirm?: string;
  unsavedChangesTitle?: string;
  leaveWithoutSaving?: string;
  keepEditing?: string;
  courseParticipants?: string;
  courseCompleted?: string;
  noCourseParticipants?: string;
  courseCertificates?: string;
  publishMissing?: string;
};
