import { db, queueSync, logActivity } from '../db/dexie';
import {
  Employee,
  Shift,
  Assignment,
  AssignmentEmployee,
  AssignmentService,
  RateCard,
  EmployeePayment,
  AssignmentStatus,
  ServiceType,
  nowISO,
  uuid,
} from '../types';

// ─── Employees ───
export async function saveEmployee(input: Partial<Employee> & { full_name: string }): Promise<Employee> {
  const now = nowISO();
  if (input.id) {
    const existing = await db.employees.get(input.id);
    if (!existing) throw new Error('Employee not found');
    const updated: Employee = { ...existing, ...input, id: existing.id, created_at: existing.created_at, updated_at: now, sync_status: 'pending', client_updated_at: now };
    await db.employees.put(updated);
    await queueSync('employees', 'update', updated.id, updated);
    await logActivity('UPDATE', 'Employee', `Updated ${updated.full_name}`);
    return updated;
  } else {
    const created: Employee = {
      id: uuid(),
      full_name: input.full_name,
      phone: input.phone || '',
      joining_date: input.joining_date || now.slice(0, 10),
      job_role: input.job_role || '',
      photo_url: input.photo_url,
      is_active: input.is_active !== undefined ? input.is_active : true,
      notes: input.notes,
      created_at: now,
      updated_at: now,
      sync_status: 'pending',
      client_updated_at: now,
    };
    await db.employees.add(created);
    await queueSync('employees', 'create', created.id, created);
    await logActivity('CREATE', 'Employee', `Added ${created.full_name}`);
    return created;
  }
}

export async function deactivateEmployee(id: string) {
  await saveEmployee({ id, is_active: false } as Employee);
}

// ─── Shifts ───
export async function saveShift(input: Partial<Shift> & { category: Shift['category']; label: string; start_time: string; end_time: string }): Promise<Shift> {
  const now = nowISO();
  if (input.id) {
    const existing = await db.shifts.get(input.id);
    if (!existing) throw new Error('Shift not found');
    const updated: Shift = { ...existing, ...input, id: existing.id, created_at: existing.created_at, updated_at: now, sync_status: 'pending', client_updated_at: now };
    await db.shifts.put(updated);
    await queueSync('shifts', 'update', updated.id, updated);
    return updated;
  } else {
    const created: Shift = {
      id: uuid(),
      category: input.category,
      label: input.label,
      start_time: input.start_time,
      end_time: input.end_time,
      color: input.color || '#3360B4',
      created_at: now,
      updated_at: now,
      sync_status: 'pending',
      client_updated_at: now,
    };
    await db.shifts.add(created);
    await queueSync('shifts', 'create', created.id, created);
    return created;
  }
}

// ─── Assignments (with nested employees & services) ───
export interface AssignmentInput {
  id?: string;
  duty_date: string;
  shift_id: string | null;
  status: AssignmentStatus;
  event_name?: string;
  client_name?: string;
  event_location?: string;
  start_time?: string;
  end_time?: string;
  notes?: string;
  employee_ids: string[];
  services: Array<{
    employee_id: string;
    service_type: 'photography' | 'videography';
    camera_key: AssignmentService['camera_key'];
    camera_label: string;
    gimbal_included: boolean;
    suggested_min: number;
    suggested_max: number;
    agreed_rate: number;
  }>;
}

export async function saveAssignment(input: AssignmentInput): Promise<Assignment> {
  const now = nowISO();
  let assignment: Assignment;

  const totalValue = input.services.reduce((sum, s) => sum + (s.agreed_rate || 0), 0);

  if (input.id) {
    const existing = await db.assignments.get(input.id);
    if (!existing) throw new Error('Assignment not found');
    assignment = {
      ...existing,
      duty_date: input.duty_date,
      shift_id: input.shift_id,
      status: input.status,
      event_name: input.event_name,
      client_name: input.client_name,
      event_location: input.event_location,
      start_time: input.start_time,
      end_time: input.end_time,
      notes: input.notes,
      total_value: totalValue,
      service_types: Array.from(new Set(input.services.map((s) => s.service_type))) as ServiceType[],
      updated_at: now,
      sync_status: 'pending',
      client_updated_at: now,
    };
    await db.assignments.put(assignment);
    await queueSync('assignments', 'update', assignment.id, assignment);

    // Replace association rows
    await db.transaction('rw', db.assignment_employees, db.assignment_services, db.sync_queue, async () => {
      await db.assignment_employees.where('assignment_id').equals(assignment.id).delete();
      const aeItems: AssignmentEmployee[] = input.employee_ids.map((eid) => ({
        id: uuid(),
        assignment_id: assignment.id,
        employee_id: eid,
        created_at: now,
        updated_at: now,
        sync_status: 'pending',
        client_updated_at: now,
      }));
      await db.assignment_employees.bulkAdd(aeItems);

      await db.assignment_services.where('assignment_id').equals(assignment.id).delete();
      const asItems: AssignmentService[] = input.services.map((s) => ({
        id: uuid(),
        assignment_id: assignment.id,
        employee_id: s.employee_id,
        service_type: s.service_type,
        camera_key: s.camera_key,
        camera_label: s.camera_label,
        gimbal_included: s.gimbal_included,
        suggested_min: s.suggested_min,
        suggested_max: s.suggested_max,
        agreed_rate: s.agreed_rate,
        created_at: now,
        updated_at: now,
        sync_status: 'pending',
        client_updated_at: now,
      }));
      await db.assignment_services.bulkAdd(asItems);

      for (const ae of aeItems) await queueSync('assignment_employees', 'create', ae.id, ae);
      for (const asItem of asItems) await queueSync('assignment_services', 'create', asItem.id, asItem);
      await db.sync_queue.where('table').anyOf('assignment_employees', 'assignment_services').and((i) => i.record_id === assignment.id || true).delete();
    });
  } else {
    assignment = {
      id: uuid(),
      duty_date: input.duty_date,
      shift_id: input.shift_id,
      status: input.status,
      event_name: input.event_name,
      client_name: input.client_name,
      event_location: input.event_location,
      start_time: input.start_time,
      end_time: input.end_time,
      notes: input.notes,
      total_value: totalValue,
      service_types: Array.from(new Set(input.services.map((s) => s.service_type))) as ServiceType[],
      created_at: now,
      updated_at: now,
      sync_status: 'pending',
      client_updated_at: now,
    };

    await db.transaction('rw', db.assignments, db.assignment_employees, db.assignment_services, db.sync_queue, async () => {
      await db.assignments.add(assignment);
      await queueSync('assignments', 'create', assignment.id, assignment);

      const aeItems: AssignmentEmployee[] = input.employee_ids.map((eid) => ({
        id: uuid(),
        assignment_id: assignment.id,
        employee_id: eid,
        created_at: now,
        updated_at: now,
        sync_status: 'pending',
        client_updated_at: now,
      }));
      await db.assignment_employees.bulkAdd(aeItems);

      const asItems: AssignmentService[] = input.services.map((s) => ({
        id: uuid(),
        assignment_id: assignment.id,
        employee_id: s.employee_id,
        service_type: s.service_type,
        camera_key: s.camera_key,
        camera_label: s.camera_label,
        gimbal_included: s.gimbal_included,
        suggested_min: s.suggested_min,
        suggested_max: s.suggested_max,
        agreed_rate: s.agreed_rate,
        created_at: now,
        updated_at: now,
        sync_status: 'pending',
        client_updated_at: now,
      }));
      await db.assignment_services.bulkAdd(asItems);

      for (const ae of aeItems) await queueSync('assignment_employees', 'create', ae.id, ae);
      for (const asItem of asItems) await queueSync('assignment_services', 'create', asItem.id, asItem);
    });
  }

  await logActivity(input.id ? 'UPDATE' : 'CREATE', 'Assignment', `${assignment.event_name || assignment.duty_date} — ${assignment.total_value} PKR`);
  return assignment;
}

export async function deleteAssignment(id: string) {
  await db.transaction('rw', db.assignments, db.assignment_employees, db.assignment_services, db.sync_queue, async () => {
    const a = await db.assignments.get(id);
    if (!a) return;
    await db.assignments.put({ ...a, deleted: true, sync_status: 'pending', updated_at: nowISO() });
    await queueSync('assignments', 'update', a.id, a);
    await db.assignment_employees.where('assignment_id').equals(id).delete();
    await db.assignment_services.where('assignment_id').equals(id).delete();
    await queueSync('assignment_employees', 'delete', id, null);
    await queueSync('assignment_services', 'delete', id, null);
  });
  await logActivity('DELETE', 'Assignment', id);
}

// ─── Rate Cards ───
export async function saveRateCard(input: Omit<RateCard, 'id' | 'created_at' | 'updated_at' | 'sync_status' | 'deleted' | 'client_updated_at'> & { id?: string }): Promise<RateCard> {
  const now = nowISO();
  if (input.id) {
    const existing = await db.rate_cards.get(input.id);
    if (!existing) throw new Error('Rate card not found');
    const updated: RateCard = { ...existing, ...input, id: existing.id, created_at: existing.created_at, updated_at: now, sync_status: 'pending', client_updated_at: now };
    await db.rate_cards.put(updated);
    await queueSync('rate_cards', 'update', updated.id, updated);
    return updated;
  } else {
    const created: RateCard = {
      ...input,
      id: uuid(),
      created_at: now,
      updated_at: now,
      is_default: input.is_default ?? false,
      sync_status: 'pending',
      client_updated_at: now,
    };
    await db.rate_cards.add(created);
    await queueSync('rate_cards', 'create', created.id, created);
    return created;
  }
}

// ─── Payments ───
export async function savePayment(input: Omit<EmployeePayment, 'id' | 'created_at' | 'updated_at' | 'sync_status' | 'deleted' | 'client_updated_at'> & { id?: string }): Promise<EmployeePayment> {
  const now = nowISO();
  if (input.id) {
    const existing = await db.employee_payments.get(input.id);
    if (!existing) throw new Error('Payment not found');
    const updated: EmployeePayment = { ...existing, ...input, id: existing.id, created_at: existing.created_at, updated_at: now, sync_status: 'pending', client_updated_at: now };
    await db.employee_payments.put(updated);
    await queueSync('employee_payments', 'update', updated.id, updated);
    await logActivity('UPDATE', 'Payment', `Recorded ${updated.amount} PKR`);
    return updated;
  } else {
    const created: EmployeePayment = {
      ...input,
      id: uuid(),
      created_at: now,
      updated_at: now,
      sync_status: 'pending',
      client_updated_at: now,
    };
    await db.employee_payments.add(created);
    await queueSync('employee_payments', 'create', created.id, created);
    await logActivity('CREATE', 'Payment', `Recorded ${created.amount} PKR`);
    return created;
  }
}

// ─── Overlap detection ───
export async function findOverlaps(dutyDate: string, employeeIds: string[], excludeAssignmentId?: string): Promise<string[]> {
  const assignments = await db.assignments.filter((a) => a.duty_date === dutyDate && !a.deleted && a.id !== excludeAssignmentId).toArray();
  const allAE = await db.assignment_employees.where('assignment_id').anyOf(...assignments.map((a) => a.id)).toArray();
  const overlapping: string[] = [];
  const employeeNames = new Map<string, string>();
  for (const ae of allAE) {
    if (employeeIds.includes(ae.employee_id)) {
      const emp = await db.employees.get(ae.employee_id);
      if (emp) {
        overlapping.push(emp.full_name);
        employeeNames.set(ae.employee_id, emp.full_name);
      }
    }
  }
  return overlapping;
}
