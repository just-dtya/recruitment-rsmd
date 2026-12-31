export interface WorkUnit {
  id: number
  code: string
  name: string
  parentId: number | null
  isActive: boolean
}

export interface Position {
  id: number
  code: string
  positionCode?: string
  name: string
  workUnitId: number
  isActive: boolean
  workUnit?: { id: number; name: string }
}

export interface FormationCodeSetting {
  id: number
  hospitalCode: string
  nextSequence: number
}

export interface EducationLevel {
  id: number
  code: string
  participantCode?: string | null
  name: string
  sortOrder: number
  isActive: boolean
}

export interface DocumentType {
  id: number
  code: string
  name: string
  description?: string | null
  requiresOcr: boolean
  maxSizeMb: number
  isActive: boolean
}

export interface EmploymentType {
  id: number
  code: string
  name: string
  sortOrder: number
  isActive: boolean
}

export interface MasterData {
  workUnits: WorkUnit[]
  positions: Position[]
  educationLevels: EducationLevel[]
  documentTypes: DocumentType[]
  employmentTypes: EmploymentType[]
}

export type VacancyStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED'

export interface Vacancy {
  id: number
  code: string
  formationCode?: string | null
  educationLevelId?: number | null
  educationLevel?: EducationLevel | null
  slug: string
  title: string
  description: string
  employmentType: string
  quota: number
  location: string | null
  openedAt: string
  closedAt: string
  announcementAt: string | null
  status: VacancyStatus
  formTemplateVersionId?: number | null
  applicationsCount?: number
  requirements: unknown
  scoringWeights: unknown
  position: Position
  workUnit: WorkUnit
}

export const VACANCY_STATUS_LABEL: Record<VacancyStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Dibuka',
  CLOSED: 'Ditutup',
  ARCHIVED: 'Diarsipkan',
}

export const EMPLOYMENT_TYPE_LABEL: Record<string, string> = {
  tetap: 'Tetap',
  kontrak: 'Kontrak',
  harian: 'Harian Lepas',
  magang: 'Magang',
}

export function vacancyStatusLabel(status: VacancyStatus): string {
  return VACANCY_STATUS_LABEL[status] ?? status
}

export function employmentTypeLabel(value: string): string {
  return EMPLOYMENT_TYPE_LABEL[value] ?? value
}

export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'datetime'
  | 'email'
  | 'phone'
  | 'url'
  | 'currency'
  | 'select'
  | 'radio'
  | 'multi_select'
  | 'checkbox'
  | 'file'

export interface FormField {
  key: string
  label: string
  type: FormFieldType
  required: boolean
  help?: string
  options?: string[]
  documentTypeId?: number
  accept?: string[]
  maxMb?: number
}

export interface FormSection {
  key: string
  title: string
  description?: string
  fields: FormField[]
}

export interface FormSchema {
  sections: FormSection[]
}

export interface FormVersion {
  id: number
  formTemplateId: number
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  schema: FormSchema
  publishedAt: string | null
  formTemplate?: { id: number; name: string }
}

export interface FormTemplate {
  id: number
  name: string
  description: string | null
  versions: FormVersion[]
}

export interface ApplicationDocument {
  id: number
  documentTypeId: number
  documentTypeName: string
  fieldKey: string | null
  originalName: string
  mimeType: string
  sizeBytes: number
  status: string
  ocrStatus: string
  notes?: string | null
  createdAt: string
}

export interface ApplicationTimelineItem {
  status: string
  note: string | null
  at: string
}

export interface ApplicationDetail {
  id: number
  code: string
  participantNo?: string | null
  status: string
  vacancy: {
    id: number
    title: string
    slug: string
    code: string
    formationCode?: string | null
    educationLevel?: { id: number; code: string; name: string } | null
    position: string
    workUnit: string
    quota: number
    location: string | null
    employmentType: string
    openedAt: string
    closedAt: string
    announcementAt: string | null
    description: string
  }
  formSchema: FormSchema
  answers: Record<string, unknown>
  documents: ApplicationDocument[]
  timeline: ApplicationTimelineItem[]
  submittedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ApplicationSummary {
  id: number
  code: string
  status: string
  submittedAt: string | null
  createdAt: string
  updatedAt: string
  vacancy: { id: number; title: string; slug: string; status: string; closedAt: string }
}

export interface TrackingResult {
  code: string
  vacancy: { title: string }
  status: string
  timeline: ApplicationTimelineItem[]
}

export const APPLICATION_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Terkirim',
  ADMINISTRATION: 'Verifikasi berkas',
  HR_REVIEW: 'Peninjauan HRD',
  INTERVIEW: 'Wawancara',
  ANNOUNCEMENT: 'Pengumuman',
  ACCEPTED: 'Diterima',
  REJECTED: 'Tidak diterima',
  RESERVE: 'Cadangan',
  WITHDRAWN: 'Ditarik',
}

export function applicationStatusLabel(status: string): string {
  return APPLICATION_STATUS_LABEL[status] ?? status
}

export const NEXT_STATUSES: Record<string, string[]> = {
  SUBMITTED: ['ADMINISTRATION'],
  ADMINISTRATION: ['HR_REVIEW'],
  HR_REVIEW: ['INTERVIEW', 'REJECTED', 'RESERVE'],
  INTERVIEW: ['ANNOUNCEMENT', 'REJECTED', 'RESERVE'],
  ANNOUNCEMENT: ['ACCEPTED', 'REJECTED', 'RESERVE'],
}

export interface AdminApplicationSummary {
  id: number
  code: string
  participantNo?: string | null
  status: string
  submittedAt: string | null
  createdAt: string
  updatedAt: string
  vacancy: { id: number; title: string }
  applicant: { id: number; name: string; email: string }
}

export interface PaginatedApplications {
  items: AdminApplicationSummary[]
  total: number
  page: number
  perPage: number
}

export interface ApplicationNote {
  id: number
  body: string
  visibility: 'INTERNAL' | 'PANEL'
  createdAt: string
  author: { id: number; name: string; email: string }
}

export interface ApplicationAssignment {
  id: number
  userId: number
  userName: string
  userEmail: string
  role: 'REVIEWER' | 'INTERVIEWER'
  assignedAt: string
}

export interface AdminApplicationDetail extends Omit<ApplicationDetail, 'timeline'> {
  decision: string | null
  decidedAt: string | null
  applicant: { id: number; name: string; email: string }
  timeline: (ApplicationTimelineItem & { isPublic: boolean })[]
  notes: ApplicationNote[]
  assignments: ApplicationAssignment[]
}

export interface StaffUser {
  id: number
  name: string
  email: string
  isActive?: boolean
  roles: string[]
}

export interface AppSetting {
  key: string
  value: unknown
  updatedBy: number | null
  updatedAt: string
}

export const ROLE_LABEL: Record<string, string> = {
  admin: 'Administrator',
  hrd: 'HRD',
  interviewer: 'Pewawancara',
  pimpinan: 'Pimpinan',
  applicant: 'Pelamar',
}

export function roleLabel(role: string): string {
  return ROLE_LABEL[role] ?? role
}

export const ASSIGNMENT_ROLE_LABEL: Record<string, string> = {
  REVIEWER: 'Reviewer',
  INTERVIEWER: 'Pewawancara',
}

export function assignmentRoleLabel(role: string): string {
  return ASSIGNMENT_ROLE_LABEL[role] ?? role
}

export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'

export interface InterviewScore {
  id: number
  panelistId: number
  panelistName: string
  totalScore: number
  recommendation: string | null
  notes: string | null
  submittedAt: string
}

export interface Interview {
  id: number
  applicationId: number
  applicationCode: string
  applicant: { id: number; name: string; email: string }
  vacancy: { id: number; title: string }
  scheduledAt: string
  durationMinutes: number
  mode: string
  location: string | null
  meetingUrl: string | null
  status: InterviewStatus
  panelists: {
    id: number
    userId: number
    role: string
    user: { id: number; name: string; email: string }
  }[]
  scores: InterviewScore[]
  averageScore: number | null
  createdAt: string
}

export const INTERVIEW_STATUS_LABEL: Record<string, string> = {
  SCHEDULED: 'Terjadwal',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
  NO_SHOW: 'Tidak hadir',
}

export function interviewStatusLabel(status: string): string {
  return INTERVIEW_STATUS_LABEL[status] ?? status
}

export function interviewModeLabel(mode: string): string {
  return mode === 'online' ? 'Daring' : 'Luring'
}

export type AnnouncementType = 'INVITATION' | 'RESULT' | 'GENERAL'

export interface Announcement {
  id: number
  vacancyId: number
  vacancyTitle: string
  type: AnnouncementType
  title: string
  slug: string
  body: string
  hasAttachment: boolean
  publishedAt: string | null
  isPublic: boolean
  createdAt: string
  updatedAt: string
}

export const ANNOUNCEMENT_TYPE_LABEL: Record<string, string> = {
  INVITATION: 'Undangan',
  RESULT: 'Hasil',
  GENERAL: 'Umum',
}

export function announcementTypeLabel(type: string): string {
  return ANNOUNCEMENT_TYPE_LABEL[type] ?? type
}

export interface Objection {
  id: number
  applicationId: number
  reason: string
  status: 'SUBMITTED' | 'IN_REVIEW' | 'ACCEPTED' | 'REJECTED'
  submittedAt: string
  deadlineAt: string
  decisionNote: string | null
  reviewedAt: string | null
}

export interface AdminObjection extends Objection {
  application: {
    id: number
    code: string
    user: { id: number; name: string; email: string }
    vacancy: { id: number; title: string }
  }
}

export const OBJECTION_STATUS_LABEL: Record<string, string> = {
  SUBMITTED: 'Menunggu',
  IN_REVIEW: 'Sedang ditinjau',
  ACCEPTED: 'Diterima',
  REJECTED: 'Ditolak',
}

export function objectionStatusLabel(status: string): string {
  return OBJECTION_STATUS_LABEL[status] ?? status
}

export interface ReportSummary {
  vacanciesTotal: number
  vacanciesPublished: number
  applicationsTotal: number
  applicationsSubmitted: number
  documentsPending: number
  documentsVerified: number
  interviewsScheduled: number
  interviewsCompleted: number
  objectionsPending: number
}

export interface FunnelRow {
  status: string
  count: number
  percentOfTotal: number
}

export interface VacancyRecap {
  vacancy: { id: number; code: string; title: string; status: VacancyStatus; quota: number }
  funnel: FunnelRow[]
  interviewsTotal: number
  interviewsCompleted: number
  averageInterviewScore: number | null
  objectionsCount: number
}

export interface ReportExport {
  id: number
  type: string
  status: 'QUEUED' | 'PROCESSING' | 'DONE' | 'FAILED'
  completedAt: string | null
  createdAt: string
}

export const EXPORT_TYPE_LABEL: Record<string, string> = {
  APPLICATIONS: 'Data lamaran',
  VACANCY_SUMMARY: 'Rekap lowongan',
}

export function exportTypeLabel(type: string): string {
  return EXPORT_TYPE_LABEL[type] ?? type
}
