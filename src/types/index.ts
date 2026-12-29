import { Gate } from "./gate";
import { Subscription } from "./subscription";
import type { LocationResponse } from "@/features/location/location";

// Enums
export enum GatePassStatus {
  ACTIVE = "active",
  PENDING = "pending",
  CHECKED_IN = "checked_in",
  CHECKED_OUT = "checked_out",
  COMPLETED = "completed",
  REVOKED = "revoked",
  EXPIRED = "expired",
}

export enum ScanType {
  ENTRY = "entry",
  EXIT = "exit",
}

export enum UserType {
  RESIDENT = "resident",
  ADMIN = "admin",
}

export enum DueTenureLength {
  ONE_TIME = "one_time",
  DAILY = "daily",
  WEEKLY = "weekly",
  MONTHLY = "monthly",
  QUARTERLY = "quarterly",
  BIANNUALLY = "biannually",
  YEARLY = "yearly",
}

export enum ResidencyDueStatus {
  UNPAID = "unpaid",
  PARTIALLY_PAID = "partially_paid",
  PAID = "paid",
}

// Base Types
export interface User {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  location?: LocationResponse | null;
  is_active: boolean;
  email_verified_at: string | null;
  avatar_url: string | null;
  onboarded?: boolean;
  created_at: string;
  updated_at: string;
  name?: string | null;
}
export interface Organization {
  use_case?: import("@/features/context/api").UseCase;
  id: string;
  name: string;
  slug: string;
  logo_url?: string | null;
  description?: string | null;
  created_at: string;
  updated_at: string;
  residencies?: Residency[] | null;
  residents?: Resident[] | null;
  admins?: Admin[] | null;
  sites?: Array<{
    id: string;
    organization_id: string;
    parent_site_id: string | null;
    name: string;
    slug: string;
    use_case: import("@/features/context/api").UseCase;
    description: string | null;
    address: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  }> | null;
  needs_first_site?: boolean;
  members_count?: number | null;
  subscription: Subscription | null;
}

export interface OrganizationMembership {
  id: string;
  organization: Organization;
  role: "owner" | "admin" | "member";
  joined_at: string;
}

export interface CreateOrganizationRequest {
  name: string;
  slug: string;
  description?: string;
}

export interface OrganizationsResponse {
  organizations: OrganizationMembership[];
}
export interface ResidencyType {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  description: string | null;
  created_at: string;
  updated_at: string;
}
export interface Residency {
  id: string;
  name: string;
  description: string | null;
  address: string;
  slug?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  residency_groups?: ResidencyGroup[] | null;
  type?: ResidencyType | null;
}

export interface ResidencyGroup {
  id: string;
  name: string;
  description: string | null;
  residency_ids: string[];
  residencies?: Residency[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateResidencyGroupRequest {
  name: string;
  description?: string | null;
  residency_ids: string[];
}

export interface UpdateResidencyGroupRequest {
  name?: string;
  description?: string | null;
  residency_ids?: string[];
}

export interface UserResidencyMembership {
  id: string;
  residency: Residency;
  status?: string;
  is_primary?: boolean;
  resident_super_user?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ResidentProfileUpdatePayload {
  first_name?: string;
  last_name?: string;
  phone?: string;
  address?: string;
  avatar_url?: string | null;
}

export interface AdminProfileUpdatePayload {
  first_name?: string;
  last_name?: string;
  phone?: string;
  address?: string;
  title?: string | null;
  avatar_url?: string | null;
}

export interface Resident {
  id: string;
  user_id: string;
  pass_code: string | null;
  badge_url: string | null;
  slug?: string | null;
  onboarded?: boolean;
  created_at: string;
  email?: string;
  name?: string;
  updated_at: string;
  user?: User | null;
  residencies?: Residency[];
}

export interface ResidentUser {
  user: User;
  resident: Resident;
  residencies?: Residency[] | null;
}

export interface ResidencyDetail {
  residency: Residency;
  residency_groups?: ResidencyGroup[];
  residents?: ResidentUser[];
}

export interface ResidentUserCreate {
  user_id: string;
  residency_slugs: string[];
  first_name?: string;
  last_name?: string;
  phone?: string;
  address?: string;
  email?: string;
}

export interface GateResponseLite {
  id: string;
  name: string;
  slug: string;
}

export interface VisitorGateStatus {
  gate: GateResponseLite;
  event: GateEvent | null;
  dependency_gate: GateResponseLite | null;
  status:
    | "locked"
    | "pending"
    | "checked_in"
    | "checked_out"
    | "unavailable"
    | string;
  message: string | null;
}

export interface Visitor {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  pass_code_suffix: string | null;
  qr_code_url: string | null;
  pass_code?: string; // Computed: gate_pass_code-pass_code_suffix
  gate_pass_id?: string | null;
  gate_pass_code?: string | null;
  status?: VisitorStatus;
  gate_pass?: GatePass | null;
  created_at: string;
  updated_at: string;
  gate_events?: GateEvent[];
  dependency_gate_map?: Record<string, VisitorGateStatus>;
}

export enum VisitorStatus {
  CHECKED_IN = "checked_in",
  CHECKED_OUT = "checked_out",
  PENDING = "pending",
  IN_PROGRESS = "in_progress",
  COMPLETED = "completed",
  REVOKED = "revoked",
  EXPIRED = "expired",
}

export interface ForumCategory {
  id: string;
  residency_id?: string | null;
  slug: string;
  name: string;
  description?: string | null;
  is_default: boolean;
  is_locked?: boolean;
  topics_count?: number;
  residency?: Residency | null;
  last_activity_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ForumPostAttachment {
  url: string;
  name: string;
  mime?: string;
}

export interface ForumPost {
  id: string;
  topic_id: string;
  residency_id?: string | null;
  residency?: Residency | null;
  author_id?: string | null;
  content: string;
  attachments?: ForumPostAttachment[] | null;
  is_deleted: boolean;
  edited_at?: string | null;
  created_at?: string | null;
  author?: User | null;
  author_name?: string;
  deleted_at?: string | null;
  restored_at?: string | null;
  posted_by_admin?: boolean;
  updated_at?: string | null;
}

export interface ForumTopic {
  id: string;
  residency_id?: string | null;
  category_id: string;
  title: string;
  slug: string;
  author_id?: string | null;
  is_pinned: boolean;
  is_locked: boolean;
  is_deleted: boolean;
  posts_count: number;
  last_post_by?: string | null;
  last_post_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  deleted_at?: string | null;
  author?: User | null;
  author_name?: string | null;
  residency?: Residency | null;
  category?: ForumCategory | null;
  initial_post?: ForumPost | null;
  latest_post?: ForumPost | null;
  forum_posts?: ForumPost[];
}

export interface GatePass {
  id: string;
  code: string;
  qr_code_url: string | null;
  residency_id: string;
  resident_id: string;
  valid_from: string | null;
  valid_to: string | null;
  status: GatePassStatus;
  max_uses: number | null;
  uses_count: number;
  created_at: Date;
  updated_at: Date;
  visitors: Visitor[];
  gate_events?: GateEvent[];
  residency?: Residency;
}

export interface PublicVisitPass {
  code: string;
  status: string;
  site_name: string;
  destination_name: string | null;
  valid_from: string;
  valid_to: string;
  purpose: string | null;
  guests: Array<{
    display_name: string;
    state: string;
  }>;
}

export interface GateEvent {
  id: string;
  owner_type: string;
  owner_id: string;
  scanned_by_id: string;
  checkin_time: string;
  checkout_time: string | null;
  created_at: string;
  residency_id?: string | null;
  gate_id?: string | null;
  updated_at: string;
  owner?: Visitor | Resident;
  gate_pass?: GatePass | null;
  scanned_by?: Admin | null;
  residency?: Residency | null;
  gate?: Gate | null;
}

export interface AdminRole {
  id: string;
  name: string;
  description: string | null;
  code: string;
  audience?: "admin" | "employee";
  domain?: string | null;
  maintenance_categories?: string[];
  permissions: string[] | Record<string, string[]> | string;
  permissions_parsed: string[];
  created_at: string;
  updated_at: string;
}

export interface Admin {
  roles?: AdminRole[];
  role_ids?: string[];
  effective_permissions?: string[];
  id: string;
  user: User;
  role_id: string | null;
  permissions: string | null;
  created_at: string;
  updated_at: string;
  role: AdminRole | null;
  name: string;
}

export interface UserProfile extends User {
  user_type?: UserType | null;
  resident?: Resident | null;
  admin?: Admin | null;
  residencies?: Residency[];
  memberships?: UserResidencyMembership[];
  roles?: AdminRole[];
  admin_roles?: AdminRole[];
  is_admin?: boolean;
  is_resident?: boolean;
  permissions?: string[] | Record<string, unknown> | null;
}

export interface AdminSummary {
  id: string;
  user_id: string;
  role_id: string | null;
  role_ids?: string[];
  permissions: string | null;
  role?: AdminRole | null;
  roles?: AdminRole[];
  effective_permissions?: string[];
  created_at: string;
  updated_at: string;
}

export interface WorkspacePlace {
  id: string;
  name: string;
  slug: string;
  kind: string;
  is_active: boolean;
  /** The Site that owns this Place — the only valid ``X-Site`` value. */
  site_id?: string | null;
  site_name?: string | null;
  effective_use_case?: import("@/features/context/api").UseCase | null;
  address?: string;
  parent_id?: string | null;
  building_type?: string | null;
}

export interface WorkspaceRelationship {
  site_id?: string;
  is_super_admin?: boolean;
  id: string;
  organization_id: string;
  role: string;
  status: string;
  effective_from: string | null;
  effective_to: string | null;
  created_at: string;
  updated_at: string;
  party: WorkspaceParty;
  place: WorkspacePlace;
}

export interface WorkspaceParty {
  id: string;
  display_name: string;
  email: string | null;
  avatar_url?: string | null;
  is_active: boolean;
}

export interface WorkspaceSite {
  id: string;
  organization_id: string;
  parent_site_id: string | null;
  name: string;
  slug: string;
  use_case: import("@/features/context/api").UseCase;
  description: string | null;
  address: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SiteEmployeeWorkspace {
  employee_id: string;
  employee_number?: string | null;
  status: string;
  site: WorkspaceSite;
  roles: AdminRole[];
  effective_permissions: string[];
  maintenance_categories: string[];
}

export interface CurrentUserContext {
  user: User;
  organization?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  party: WorkspaceParty | null;
  admin: AdminSummary | null;
  workspaces: WorkspaceRelationship[];
  site_workspaces?: Array<{
    assignment_id: string;
    role: "site_admin";
    site: WorkspaceSite;
    effective_permissions: string[];
  }>;
  employee_workspaces?: SiteEmployeeWorkspace[];
}

export interface DashboardSelect {
  user: UserProfile;
  residencies: Residency[];
  // admin: AdminSummary | null;
}

export interface ResidentDashboard {
  resident: Resident;
  residency: Residency;
  gate_passes: GatePass[];
  gate_events: GateEvent[];
  gate_events_approved: number;
  gate_events_denied: number;
}

// Request Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  address?: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  email: string;
}

export interface CreateGatePassRequest {
  resident_id: string;
  residency_id: string;
  valid_from: string;
  valid_to: string;
  max_uses?: number;
  visitors: {
    email: string;
    name: string;
    phone?: string;
  }[];
}

export interface UpdateResidencyRequest {
  name: string;
  description?: string;
  address: string;
}

export interface CreateResidencyRequest {
  name: string;
  description?: string;
  address: string;
}

export interface CreateAdminRequest {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  address?: string;
  title?: string;
  role_id?: string;
  permissions?: string;
}

export interface UpdateAdminRoleRequest {
  role_id: string;
}

export interface GatePassCheckinRequest {
  code: string;
  visitor_id?: string;
}

export interface ForumCategoryPayload {
  residency_id?: string | null;
  name: string;
  description?: string;
  is_default?: boolean;
  is_locked?: boolean;
}

export interface ForumCategoryUpdatePayload {
  name?: string;
  description?: string;
  is_default?: boolean;
  is_locked?: boolean;
  residency_id?: string;
}

export interface ForumTopicCreatePayload {
  residency_id?: string | null;
  residency_group_id?: string | null;
  category_id: string;
  title: string;
  content: string;
}

export interface ForumTopicUpdatePayload {
  title?: string;
  category_id?: string;
  residency_id?: string;
  is_pinned?: boolean;
  is_locked?: boolean;
  is_deleted?: boolean;
  hard_delete?: boolean;
}

export interface ForumPostCreatePayload {
  topic_id: string;
  content: string;
  attachments?: ForumPostAttachment[];
  residency_id?: string;
}

export interface ForumPostUpdatePayload {
  content?: string;
  is_deleted?: boolean;
  restore?: boolean;
  attachments?: ForumPostAttachment[] | null;
}

// Response Types
export interface AuthResponse {
  user: UserProfile;
  token: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next?: boolean;
  has_previous?: boolean;
}

export interface GatePassCheckinResponse {
  status: string; // Can be "select_visitor", "checked_in", "checked_out", etc.
  message: string;
  gate_pass: GatePass | null;
  gate_event: GateEvent | null;
  owner: Visitor | Resident | null;
  uses_count: number | null;
  max_uses: number | null;
  owner_type: string | null;
}

export interface PermissionDictionary {
  [resource: string]: string[];
}

export interface AllPermissionsResponse {
  permissions: PermissionDictionary;
}

// Analytics Types
export interface AnalyticsTimeSeriesPoint {
  date: string;
  count: number;
}

export interface AnalyticsTimeSeries {
  places: AnalyticsTimeSeriesPoint[];
  parties: AnalyticsTimeSeriesPoint[];
  relationships: AnalyticsTimeSeriesPoint[];
  visit_authorizations: AnalyticsTimeSeriesPoint[];
  visit_guests: AnalyticsTimeSeriesPoint[];
  visit_sessions: AnalyticsTimeSeriesPoint[];
  checkpoint_events: AnalyticsTimeSeriesPoint[];
  allowed_passages: AnalyticsTimeSeriesPoint[];
  denied_passages: AnalyticsTimeSeriesPoint[];
}

export interface AnalyticsSummary {
  total_places: number;
  total_parties: number;
  total_relationships: number;
  total_active_relationships: number;
  total_visit_authorizations: number;
  total_visit_guests: number;
  total_visit_sessions: number;
  total_checkpoint_events: number;
  total_checkpoint_events_allowed: number;
  total_checkpoint_events_denied: number;
  total_active_presences: number;
  total_admins: number;
  total_roles: number;
  time_series?: AnalyticsTimeSeries | null;
}

/** One validated bucket of an analytics query: a day or a calendar week. */
export interface AnalyticsQueryPoint {
  date: string;
  values: Record<string, number>;
}

export interface AnalyticsQueryResult {
  site_id: string;
  site_name: string;
  generated_at: string;
  days: number;
  group_by: "day" | "week";
  metrics: string[];
  points: AnalyticsQueryPoint[];
  totals: Record<string, number>;
  previous_totals: Record<string, number>;
  recorded_days: number;
}

/** One record behind a metric bucket, named for the operator. */
export interface AnalyticsDrilldownItem {
  id: string;
  occurred_at: string;
  title: string;
  subtitle?: string | null;
  place_name?: string | null;
  party_name?: string | null;
  status?: string | null;
}

export interface AnalyticsDrilldownResult {
  metric: string;
  date: string;
  total: number;
  items: AnalyticsDrilldownItem[];
  page: number;
  page_size: number;
  has_next: boolean;
}

/** One derived finding. Never mixed into the observed series. */
export interface AnalyticsInsight {
  id: string;
  category: "anomaly" | "shift" | "forecast" | "baseline";
  severity: "critical" | "warning" | "info" | "positive";
  metric: string;
  title: string;
  takeaway: string;
  direction: "up" | "down" | "flat";
  change_pct: number | null;
  confidence: number;
  observed_total: number;
  baseline_total: number;
  window_days: number;
  driver: { label: string; detail: string };
  evidence: { date: string; value: number; expected: number }[];
}

export interface AnalyticsAnomalyPoint {
  metric: string;
  date: string;
  value: number;
  expected: number;
  z_score: number;
  severity: string;
}

export interface AnalyticsForecastPoint {
  metric: string;
  date: string;
  value: number;
  lower: number;
  upper: number;
}

export interface AnalyticsObservedPoint {
  metric: string;
  date: string;
  value: number;
}

/** Preview insight payload: interpretation, method and the observed series. */
export interface AnalyticsInsights {
  site_id: string;
  site_name: string;
  generated_at: string;
  days: number;
  metrics: string[];
  engine: string;
  is_preview: boolean;
  baseline: { days: number; label: string; note: string };
  insights: AnalyticsInsight[];
  anomalies: AnalyticsAnomalyPoint[];
  forecast: AnalyticsForecastPoint[];
  observed_series: AnalyticsObservedPoint[];
  observed_totals: Record<string, number>;
  baseline_totals: Record<string, number>;
  suggested_questions: string[];
  method: { summary: string; model: string; limitations: string[] };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next?: boolean;
  has_previous?: boolean;
}

export interface ImportResponse<T = any> {
  total: number;
  successful: number;
  failed: number;
  results: T[];
}

// Branding Types
export interface BrandingConfig {
  app_name: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  email_from: string | null;
  sms_sender_id: string | null;
}

export interface BrandingTheme {
  id: string;
  name: string;
  primary_color: string;
  secondary_color: string;
  logo_url: string | null;
  dark_logo_url: string | null;
  favicon_url: string | null;
  custom_css: string | null;
  custom_js: string | null;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateBrandingThemeRequest {
  name: string;
  primary_color: string;
  secondary_color: string;
  logo_url?: string;
  dark_logo_url?: string;
  favicon_url?: string;
  custom_css?: string;
  custom_js?: string;
}

export interface UpdateBrandingThemeRequest {
  name?: string;
  primary_color?: string;
  secondary_color?: string;
  logo_url?: string | null;
  dark_logo_url?: string | null;
  favicon_url?: string | null;
  custom_css?: string | null;
  custom_js?: string | null;
  active?: boolean;
}

export interface AdminDashboard {
  metrics: {
    total_places: number;
    total_parties: number;
    active_relationships: number;
    active_visit_authorizations: number;
    active_visit_sessions: number;
    active_checkpoint_presences: number;
    checkpoint_events_today: number;
  };
  root_places: WorkspacePlace[];
  recent_visit_authorizations: Array<{
    id: string;
    code: string;
    status: string;
    purpose: string | null;
    valid_from: string;
    valid_to: string;
    uses_count: number;
    max_uses: number | null;
    host_party?: { display_name?: string } | null;
    destination_place?: { name?: string } | null;
  }>;
  recent_checkpoint_events: Array<{
    id: string;
    direction: string;
    outcome: string;
    reason_code: string;
    occurred_at: string;
    place_id: string;
    gate_id: string;
  }>;
}

export type AttentionKind =
  "access" | "billing" | "maintenance" | "stay" | "lease" | "documents";

export type AttentionTone =
  "neutral" | "info" | "success" | "warning" | "danger";

export interface AttentionItem {
  code: string;
  kind: string;
  subject_type: string;
  subject_id: string;
  site_id: string;
  place_id?: string | null;
  place_name?: string | null;
  party_name?: string | null;
  domain?: string | null;
  due_at?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  booking_id?: string | null;
  /** Copy resolved from a plugin's declared code catalog when present. */
  label?: string | null;
  /** Core-built navigation target for plugin items. */
  href?: string | null;
}

export interface AttentionCategory {
  kind: string;
  count: number;
  items: AttentionItem[];
  /** Plugin category presentation metadata projected by Core. */
  label?: string | null;
  tone?: AttentionTone | string | null;
  icon?: string | null;
  plugin_slug?: string | null;
}

export interface OperationsAttention {
  site_id: string;
  site_name: string;
  generated_at: string;
  total: number;
  categories: AttentionCategory[];
}

// Wallet money lives in the Party wallet (`features/place-workspace`), which is
// scoped to a Party, an organization and a currency. There is no resident wallet.

export enum TransactionType {
  WALLET_FUNDING = "wallet_funding",
  WALLET_SETTLEMENT = "wallet_settlement",
  DUE_PAYMENT = "due_payment",
  PLUGIN_PURCHASE = "plugin_purchase",
  INTERNAL_DEBIT = "internal_debit",
  INTERNAL_CREDIT = "internal_credit",
}

export interface Transaction {
  id: string;
  reference: string;
  amount: number;
  type: TransactionType;
  status: "pending" | "success" | "failed";
  paid_at: string | null;
  processor: string | null;
  description: string | null;
  currency: string;
  payload: Record<string, any> | null;
  metadata: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}
// Payment Gateway Types
export interface PaymentGateway {
  name: string;
  description?: string | null;
  api_key?: string | null;
  secret_key?: string | null;
  secret_hash?: string | null;
  contract_code?: string | null;
  client_id?: string | null;
  client_secret?: string | null;
  public_key?: string | null;
  base_url?: string | null;
  redirect_url?: string | null;
  sandbox_mode: boolean;
  active: boolean;
}

export interface UpdatePaymentGatewayRequest {
  name: string;
  description?: string | null;
  api_key?: string | null;
  secret_key?: string | null;
  secret_hash?: string | null;
  contract_code?: string | null;
  client_id?: string | null;
  client_secret?: string | null;
  public_key?: string | null;
  base_url?: string | null;
  redirect_url?: string | null;
  sandbox_mode?: boolean;
  active?: boolean;
}

export interface ResidentResidency {
  resident: Resident;
  residency: Residency;
  is_super_user: boolean;
  is_active: boolean;
}

export interface ResidencyLite {
  id: string;
  name: string;
  address: string;
}

export interface Due {
  id: string;
  name: string;
  description?: string | null;
  amount: number;
  minimum_payment_breakdown: DueTenureLength;
  tenure_length: DueTenureLength;
  recurring: boolean;
  residencies: ResidencyLite[];
  start_date?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreateDueRequest {
  name: string;
  description: string;
  amount: number;
  residency_groups_ids: string[];
  residencies_ids: string[];
  minimum_payment_breakdown: string; // DueTenureLength
  tenure_length: string; // DueTenureLength
  recurring: boolean;
  start_date?: string;
}

export interface ResidentCreate {
  email: string;
  residency_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  address: string;
}
export interface ResidencyDueOption {
  payment_breakdown: string;
  amount: string;
  due_amount: number;
  currency: {
    iso_name: string;
    currency: string;
  };
}

export interface ResidencyDue {
  id: string;
  due_id: string;
  residency_id: string;
  due?: Due;
  residency?: Residency;
  amount: number;
  balance: number;
  paid_amount: number;
  status: ResidencyDueStatus;
  payment_breakdown?: string | null;
  payment_completed?: boolean;
  schedules?: DueSchedule[];
  payments?: DuePayment[];
  payment_breakdown_options?: ResidencyDueOption[];
  created_at: string;
  updated_at: string;
  next_schedule?: DuePayment | null;
}

export interface DueSchedule {
  id: string;
  due_id: string;
  residency_id: string;
  residency_due_id: string;
  payment_date: string;
  balance_before: number;
  balance_after: number;
  amount: number;
  created_at: string;
  updated_at: string;
  is_paid: boolean;
  is_payable: boolean;
  payment?: DuePayment;
}

export interface DuePayment {
  id: string;
  due_id: string;
  residency_id: string;
  residency_due_id: string;
  due_schedule_id?: string;
  payment_date: string;
  amount: number;
  created_at: string;
  updated_at: string;
  due?: Due;
  schedule?: Partial<DueSchedule>;
}

export interface DatabaseNotification {
  title: string;
  message: string;
  intent: string;
}

export interface NotificationResponse {
  id: string;
  event: string;
  recipient: string;
  payload: DatabaseNotification;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export * from "./gate";

export interface ImportResultItem {
  status: string;
  row: number;
  error?: string;
}

export interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  results: ImportResultItem[];
}

export interface ApproveVisitResponse {
  id: string;
  message: string;
  gate_pass?: {
    id: string;
    code: string;
    qr_code_url?: string | null;
    valid_from?: string | null;
    valid_to?: string | null;
  };
  visitor?: {
    id: string;
    name: string;
    email: string;
    phone: string;
    pass_code_suffix?: string | null;
    qr_code_url?: string | null;
  };
}

export interface VisitResidency {
  id: string;
  name: string;
  address: string;
  slug?: string | null;
}

export interface VisitResident {
  id: string;
  name: string;
  email?: string;
}

export interface CreateVisitRequest {
  name: string;
  phone: string;
  email: string;
  residency_id: string;
  resident_id: string;
  purpose: string;
  additional_information?: string;
}

export interface VisitResponse {
  id: string;
  name: string;
  phone: string;
  email: string;
  residency_id: string;
  resident_id: string;
  purpose: string;
  additional_information?: string;
  decline_reason?: string | null;
  status?: string;
  created_at: string;
  updated_at?: string;
}

export interface CreateGatePassData {
  valid_from?: string | null;
  valid_to?: string | null;
  max_uses?: number | null;
}

// Mailer Settings
export interface MailerSettings {
  smtp_host: string;
  smtp_port: number;
  smtp_user?: string | null;
  smtp_password?: string | null;
  from_email?: string | null;
}

export interface UpdateMailerSettingsRequest {
  smtp_host: string;
  smtp_port: number;
  smtp_user?: string | null;
  smtp_password?: string | null;
  from_email?: string | null;
}
