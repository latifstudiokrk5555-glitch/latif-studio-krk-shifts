// ─── Core domain types for LATIF STUDIO KRK SHIFTS ───

export type UUID = string;

export interface Timestamps {
  created_at: string;
  updated_at: string;
}

export type ServiceType = 'photography' | 'videography' | 'both';

export type CameraKey =
  | 'canon_6d2_photo'
  | 'sony_a73_photo'
  | 'canon_6d2_video'
  | 'sony_a73_gimbal_video';

export type ShiftCategory = 'morning' | 'evening' | 'night' | 'custom';

export type AssignmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';

export type PaymentStatus = 'pending' | 'partially_paid' | 'paid';

// ─── employees ───
export interface Employee extends Timestamps {
  id: UUID;
  full_name: string;
  phone: string;
  joining_date: string; // YYYY-MM-DD
  job_role: string;
  photo_url?: string;
  is_active: boolean;
  notes?: string;
  // sync metadata
  sync_status?: SyncStatus;
  deleted?: boolean;
  client_updated_at?: string;
}

// ─── shifts (configured shift windows) ───
export interface Shift extends Timestamps {
  id: UUID;
  category: ShiftCategory;
  label: string; // e.g. "Morning"
  start_time: string; // "08:00"
  end_time: string; // "14:00"
  color: string; // hex used for calendar chips
  sync_status?: SyncStatus;
  deleted?: boolean;
  client_updated_at?: string;
}

// ─── assignments ───
export interface Assignment extends Timestamps {
  id: UUID;
  duty_date: string; // YYYY-MM-DD
  shift_id: UUID | null;
  status: AssignmentStatus;
  event_name?: string;
  client_name?: string;
  event_location?: string;
  start_time?: string;
  end_time?: string;
  notes?: string;
  total_value: number; // denormalized sum of service rates
  service_types: ServiceType[]; // ['photography','videography']
  sync_status?: SyncStatus;
  deleted?: boolean;
  client_updated_at?: string;
}

// ─── assignment_employees (an assignment can have many employees) ───
export interface AssignmentEmployee extends Timestamps {
  id: UUID;
  assignment_id: UUID;
  employee_id: UUID;
  sync_status?: SyncStatus;
  deleted?: boolean;
  client_updated_at?: string;
}

// ─── assignment_services (photography and/or videography record per employee) ───
export interface AssignmentService extends Timestamps {
  id: UUID;
  assignment_id: UUID;
  employee_id: UUID;
  service_type: 'photography' | 'videography';
  camera_key: CameraKey;
  camera_label: string; // human label, e.g. "Sony A7 III + Gimbal"
  gimbal_included: boolean;
  suggested_min: number;
  suggested_max: number;
  agreed_rate: number;
  rate_note?: string;
  sync_status?: SyncStatus;
  deleted?: boolean;
  client_updated_at?: string;
}

// ─── rate_cards ───
export interface RateCard extends Timestamps {
  id: UUID;
  service_type: 'photography' | 'videography';
  camera_key: CameraKey;
  camera_label: string;
  min_rate: number;
  max_rate: number;
  is_default: boolean;
  sync_status?: SyncStatus;
  deleted?: boolean;
  client_updated_at?: string;
}

// ─── employee_payments ───
export interface EmployeePayment extends Timestamps {
  id: UUID;
  employee_id: UUID;
  amount: number;
  status: PaymentStatus;
  payment_date: string; // YYYY-MM-DD
  notes?: string;
  assignment_id?: UUID | null; // optional link
  sync_status?: SyncStatus;
  deleted?: boolean;
  client_updated_at?: string;
}

// ─── activity_logs ───
export interface ActivityLog {
  id: UUID;
  action: string;
  entity: string;
  detail?: string;
  at: string;
}

// ─── sync_queue ───
export type SyncStatus = 'pending' | 'synced';
export type SyncOp = 'create' | 'update' | 'delete';

export interface SyncQueueItem {
  id: UUID;
  table:
    | 'employees'
    | 'shifts'
    | 'assignments'
    | 'assignment_employees'
    | 'assignment_services'
    | 'rate_cards'
    | 'employee_payments';
  op: SyncOp;
  payload: unknown;
  record_id: UUID;
  created_at: string;
}

// ─── settings ───
export interface AppSettings {
  business_name: string;
  tagline: string;
  location: string;
  owner: string;
  manager: string;
  currency: string;
  timezone: string;
  dateFormat: string;
  paymentTrackingEnabled: boolean;
  customShiftWindows: Record<ShiftCategory, { start: string; end: string; label?: string }>;
}

// ─── helpers ───
export function pkr(n: number): string {
  return `PKR ${n.toLocaleString('en-PK')}`;
}

export function todayISO(): string {
  const d = new Date();
  return toISODate(d);
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fmtDDMMYYYY(iso: string | undefined | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}

export function uuid(): UUID {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function nowISO(): string {
  return new Date().toISOString();
}
