import { apiJson } from './api';
import { type CharityEventStatus } from './account';
import { type CharityProofPhoto, type CharityPurpose } from './charity';

export const DASHBOARD_PAGE_SIZE = 20;

export interface DashboardStatusChange {
  id: number;
  event_code: string;
  from_status: CharityEventStatus;
  from_status_display: string;
  to_status: CharityEventStatus;
  to_status_display: string;
  changed_by_name: string;
  note: string;
  created_at: string;
}

export interface DashboardOverview {
  charity: {
    total: number;
    pending: number;
    assigned: number;
    scheduled: number;
    completed: number;
    cancelled: number;
    awaiting_confirmation: number;
    live: number;
    active_total: number;
    total_volume: string;
    uncollected_commission: string;
    collected_commission: string;
    uncollected_count: number;
  };
  community: {
    users_total: number;
    superusers_total: number;
    memorials_total: number;
    memorials_public: number;
    prayers_sent_total: number;
    well_wishes_total: number;
    khatms_total: number;
  };
  moderation: {
    pending_guestbook_count: number;
    open_reports_count: number;
    total_reports_count: number;
  };
  catalog: {
    active_vendors: number;
    total_vendors: number;
    collections_count: number;
    active_kinds: number;
    active_occasions: number;
    published_guides: number;
    active_prayers: number;
  };
  recent_status_changes: DashboardStatusChange[];
}

export interface DashboardEvent {
  code: string;
  purpose: CharityPurpose;
  purpose_display: string;
  kind_name: string;
  variant_name: string;
  unit_label: string;
  package_label: string;
  target_label: string;
  quantity: number;
  unit_price: string;
  total_amount: string;
  currency: string;
  status: CharityEventStatus;
  status_display: string;
  schedule_phase: 'upcoming' | 'live' | 'awaiting_confirmation' | null;
  allowed_transitions: CharityEventStatus[];
  user_id: number | null;
  user_name: string;
  user_email: string;
  contact_phone: string;
  vendor_id: number | null;
  vendor_name: string;
  commission_rate: string | null;
  commission_amount: string | null;
  collection_id: number | null;
  scheduled_for: string | null;
  assigned_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string;
  address: string;
  is_shared: boolean;
  is_discoverable: boolean;
  proof_note: string;
  admin_note: string;
  proof_count: number;
  proof_photos: CharityProofPhoto[];
  prayer_count: number;
  well_wish_count: number;
  memorial_code: string | null;
  created_at: string;
}

export interface DashboardEventsPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: DashboardEvent[];
}

export interface DashboardVendor {
  id: number;
  name: string;
  city: string;
  district: string;
  contact_name: string;
  phone: string;
  email: string;
  commission_rate: string;
  is_active: boolean;
  notes: string;
  active_count: number;
  completed_count: number;
  uncollected_commission: string;
  uncollected_event_codes: string[];
  collected_total: string;
}

export interface DashboardCollection {
  id: number;
  vendor_id: number;
  vendor_name: string;
  amount: string;
  currency: string;
  event_count: number;
  receipt_no: string;
  note: string;
  collected_by_name: string;
  collected_at: string;
}

export interface DashboardVendorsResponse {
  vendors: DashboardVendor[];
  collections: DashboardCollection[];
}

export interface DashboardGuestbookItem {
  id: number;
  deceased_code: string;
  deceased_name: string;
  sender_name: string;
  message: string;
  status: string;
  created_at: string;
}

export interface DashboardReportItem {
  id: number;
  reason: string;
  reason_display: string;
  reporter_label: string;
  created_at: string;
  entry: DashboardGuestbookItem;
}

export interface DashboardModerationResponse {
  pending_entries: DashboardGuestbookItem[];
  reports: DashboardReportItem[];
}

export interface DashboardMemorialSummary {
  code: string;
  full_name: string;
  visibility: string;
  visibility_display: string;
  management_type: string;
  owner_label: string;
  prayer_count: number;
  charity_count: number;
  created_at: string;
}

export interface DashboardUserSummary {
  id: number;
  email: string;
  full_name: string;
  phone_number: string;
  is_superuser: boolean;
  is_staff: boolean;
  is_active: boolean;
  memorial_count: number;
  charity_count: number;
  date_joined: string;
}

export interface DashboardKindSummary {
  id: number;
  name: string;
  slug: string;
  base_price: string;
  currency: string;
  unit_label: string;
  is_active: boolean;
}

export interface DashboardOccasionSummary {
  id: number;
  title: string;
  slug: string;
  category_display: string;
  is_active: boolean;
  is_featured: boolean;
  is_open_for_orders: boolean;
}

export interface DashboardGuideSummary {
  slug: string;
  title: string;
  category_name: string;
  is_published: boolean;
  published_at: string | null;
}

export interface DashboardPrayerSummary {
  id: number;
  slug: string;
  title: string;
  reference: string;
  is_active: boolean;
}

export interface DashboardDirectoryResponse {
  memorials: DashboardMemorialSummary[];
  users: DashboardUserSummary[];
  kinds: DashboardKindSummary[];
  occasions: DashboardOccasionSummary[];
  guides: DashboardGuideSummary[];
  prayers: DashboardPrayerSummary[];
}

export function fetchDashboardOverview(signal?: AbortSignal) {
  return apiJson<DashboardOverview>('/api/dashboard/overview/', { signal, cache: 'no-store' });
}

export function fetchDashboardEvents(
  {
    status,
    commission,
    q,
    page = 1,
  }: { status?: string; commission?: string; q?: string; page?: number },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (commission) params.set('commission', commission);
  if (q?.trim()) params.set('q', q.trim());
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  const path: `/api/${string}` = query ? `/api/dashboard/events/?${query}` : '/api/dashboard/events/';
  return apiJson<DashboardEventsPage>(path, { signal, cache: 'no-store' });
}

export function updateDashboardEvent(
  code: string,
  payload: {
    vendor_id?: number | null;
    scheduled_for?: string | null;
    address?: string;
    proof_note?: string;
    admin_note?: string;
  },
) {
  return apiJson<DashboardEvent>(`/api/dashboard/events/${encodeURIComponent(code)}/`, {
    method: 'PATCH',
    json: payload,
  });
}

export function transitionDashboardEvent(
  code: string,
  payload: {
    to_status: CharityEventStatus;
    note?: string;
    vendor_id?: number | null;
    scheduled_for?: string | null;
  },
) {
  return apiJson<DashboardEvent>(`/api/dashboard/events/${encodeURIComponent(code)}/transition/`, {
    method: 'POST',
    json: payload,
  });
}

export function uploadDashboardEventProof(
  code: string,
  input: { image: File; caption?: string },
) {
  const form = new FormData();
  form.set('image', input.image);
  if (input.caption?.trim()) form.set('caption', input.caption.trim());
  return apiJson<DashboardEvent>(`/api/dashboard/events/${encodeURIComponent(code)}/proof/`, {
    method: 'POST',
    body: form,
  });
}

export function fetchDashboardVendors(signal?: AbortSignal) {
  return apiJson<DashboardVendorsResponse>('/api/dashboard/vendors/', { signal, cache: 'no-store' });
}

export function updateDashboardVendor(
  vendorId: number,
  payload: { is_active?: boolean; commission_rate?: string; notes?: string },
) {
  return apiJson<DashboardVendor>(`/api/dashboard/vendors/${vendorId}/`, {
    method: 'PATCH',
    json: payload,
  });
}

export function collectVendorCommission(payload: {
  vendor_id: number;
  event_codes?: string[];
  receipt_no?: string;
  note?: string;
}) {
  return apiJson<{
    id: number;
    vendor_id: number;
    vendor_name: string;
    amount: string;
    currency: string;
    receipt_no: string;
    note: string;
    collected_at: string;
  }>('/api/dashboard/vendors/collect/', {
    method: 'POST',
    json: payload,
  });
}

export function fetchDashboardModeration(signal?: AbortSignal) {
  return apiJson<DashboardModerationResponse>('/api/dashboard/moderation/', { signal, cache: 'no-store' });
}

export function moderateDashboardGuestbook(entryId: number, status: 'published' | 'hidden' | 'removed') {
  return apiJson<DashboardGuestbookItem>(`/api/dashboard/moderation/guestbook/${entryId}/`, {
    method: 'PATCH',
    json: { status },
  });
}

export function fetchDashboardDirectory(signal?: AbortSignal) {
  return apiJson<DashboardDirectoryResponse>('/api/dashboard/directory/', { signal, cache: 'no-store' });
}

export function toggleDashboardKind(kindId: number, isActive: boolean) {
  return apiJson<DashboardKindSummary>(`/api/dashboard/catalog/kinds/${kindId}/`, {
    method: 'PATCH',
    json: { is_active: isActive },
  });
}

export function toggleDashboardOccasion(
  occasionId: number,
  payload: { is_active?: boolean; is_featured?: boolean },
) {
  return apiJson<DashboardOccasionSummary>(`/api/dashboard/catalog/occasions/${occasionId}/`, {
    method: 'PATCH',
    json: payload,
  });
}
