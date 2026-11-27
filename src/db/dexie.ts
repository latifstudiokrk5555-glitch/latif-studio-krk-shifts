import Dexie, { Table } from 'dexie';
import {
  Employee,
  Shift,
  Assignment,
  AssignmentEmployee,
  AssignmentService,
  RateCard,
  EmployeePayment,
  ActivityLog,
  SyncQueueItem,
  nowISO,
} from '../types';
import { INITIAL_RATE_CARDS, INITIAL_SHIFTS, INITIAL_EMPLOYEES } from './seed';

export class LatifStudioDB extends Dexie {
  employees!: Table<Employee, string>;
  shifts!: Table<Shift, string>;
  assignments!: Table<Assignment, string>;
  assignment_employees!: Table<AssignmentEmployee, string>;
  assignment_services!: Table<AssignmentService, string>;
  rate_cards!: Table<RateCard, string>;
  employee_payments!: Table<EmployeePayment, string>;
  activity_logs!: Table<ActivityLog, string>;
  sync_queue!: Table<SyncQueueItem, string>;

  constructor() {
    super('LatifStudioKRK_DB');

    this.version(1).stores({
      employees: 'id, full_name, is_active, job_role',
      shifts: 'id, category',
      assignments: 'id, duty_date, shift_id, status',
      assignment_employees: 'id, assignment_id, employee_id, [assignment_id+employee_id]',
      assignment_services: 'id, assignment_id, employee_id, service_type, camera_key',
      rate_cards: 'id, service_type, camera_key',
      employee_payments: 'id, employee_id, status, payment_date',
      activity_logs: 'id, at',
      sync_queue: 'id, table, created_at',
    });
  }
}

export const db = new LatifStudioDB();

// Initialize db defaults if empty
export async function ensureSeedData() {
  const countCards = await db.rate_cards.count();
  if (countCards === 0) {
    const now = nowISO();
    await db.rate_cards.bulkAdd(
      INITIAL_RATE_CARDS.map((rc) => ({
        ...rc,
        created_at: now,
        updated_at: now,
        sync_status: 'synced',
      }))
    );
  }

  const countShifts = await db.shifts.count();
  if (countShifts === 0) {
    const now = nowISO();
    await db.shifts.bulkAdd(
      INITIAL_SHIFTS.map((s) => ({
        ...s,
        created_at: now,
        updated_at: now,
        sync_status: 'synced',
      }))
    );
  }

  const countEmployees = await db.employees.count();
  if (countEmployees === 0) {
    await db.employees.bulkAdd(
      INITIAL_EMPLOYEES.map((e) => ({
        ...e,
        sync_status: 'synced',
      }))
    );
  }
}

export async function logActivity(action: string, entity: string, detail?: string) {
  try {
    await db.activity_logs.add({
      id: crypto.randomUUID?.() || String(Date.now() + Math.random()),
      action,
      entity,
      detail,
      at: nowISO(),
    });
  } catch {
    // non-fatal
  }
}

// Queue helper for Dexie writes
export async function queueSync(
  table: SyncQueueItem['table'],
  op: SyncQueueItem['op'],
  recordId: string,
  payload: unknown
) {
  await db.sync_queue.add({
    id: crypto.randomUUID?.() || String(Date.now() + Math.random()),
    table,
    op,
    record_id: recordId,
    payload,
    created_at: nowISO(),
  });
}
