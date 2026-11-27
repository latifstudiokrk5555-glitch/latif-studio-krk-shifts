import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  UserPlus,
  Search,
  Pencil,
  UserCheck,
  Ban,
  Phone,
  CalendarDays,
  Camera,
  Video,
  Banknote,
} from 'lucide-react';
import { db } from '../db/dexie';
import { saveEmployee, deactivateEmployee } from '../services/api';
import { pkr, todayISO, fmtDDMMYYYY, Employee } from '../types';
import { Modal, EmptyState, useToasts, renderToasts } from '../components/ui';

const EMPTY_FORM = {
  full_name: '',
  phone: '',
  joining_date: todayISO(),
  job_role: '',
  notes: '',
  is_active: true,
};

const EmployeeModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editing?: Employee;
}> = ({ open, onClose, editing }) => {
  const { toasts, toast } = useToasts();
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (open) {
      setForm(
        editing
          ? {
              full_name: editing.full_name,
              phone: editing.phone || '',
              joining_date: editing.joining_date || todayISO(),
              job_role: editing.job_role || '',
              notes: editing.notes || '',
              is_active: editing.is_active,
            }
          : EMPTY_FORM
      );
    }
  }, [open, editing]);

  const save = async () => {
    if (!form.full_name.trim()) {
      toast('Name is required.', 'error');
      return;
    }
    setLoading(true);
    try {
      await saveEmployee({
        id: editing?.id,
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        joining_date: form.joining_date,
        job_role: form.job_role.trim(),
        notes: form.notes.trim(),
        is_active: form.is_active,
      });
      toast(editing ? 'Employee updated' : 'Employee added', 'success');
      setLoading(false);
      onClose();
    } catch (err) {
      toast('Failed to save employee', 'error');
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Employee' : 'Add Employee'} wide>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label">Full Name</label>
          <input
            className="input"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="e.g. Muhammad Tariq"
          />
        </div>
        <div>
          <label className="label">Phone Number</label>
          <input
            className="input"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+92 300 1234567"
          />
        </div>
        <div>
          <label className="label">Job Role</label>
          <input
            className="input"
            value={form.job_role}
            onChange={(e) => setForm({ ...form, job_role: e.target.value })}
            placeholder="Lead Photographer"
          />
        </div>
        <div>
          <label className="label">Joining Date</label>
          <input
            type="date"
            className="input"
            value={form.joining_date}
            onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Status</label>
          <select
            className="input"
            value={form.is_active ? '1' : '0'}
            onChange={(e) => setForm({ ...form, is_active: e.target.value === '1' })}
          >
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
        </div>
        <div className="col-span-2">
          <label className="label">Notes</label>
          <textarea
            className="input min-h-[60px]"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Equipment speciality, client notes…"
          />
        </div>
      </div>
      <div className="flex gap-2 mt-5">
        <button onClick={onClose} className="btn-ghost flex-1">
          Cancel
        </button>
        <button onClick={save} disabled={loading} className="btn-primary flex-1">
          {loading ? 'Saving…' : editing ? 'Update' : 'Add Employee'}
        </button>
      </div>
      {renderToasts(toasts)}
    </Modal>
  );
};

const EmployeesPage: React.FC = () => {
  const { toasts, toast } = useToasts();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Employee | undefined>();
  const [profile, setProfile] = useState<Employee | null>(null);

  const data = useLiveQuery(async () => {
    const [employees, asrv, payments] = await Promise.all([
      db.employees.filter((e) => !e.deleted).toArray(),
      db.assignment_services.toArray(),
      db.employee_payments.filter((p) => !p.deleted).toArray(),
    ]);
    const ae = await db.assignment_employees.toArray();
    const assignments = await db.assignments.filter((a) => !a.deleted).toArray();
    const assignmentsByEmployee = new Map<string, number>();
    ae.forEach((x) => {
      const a = assignments.find((y) => y.id === x.assignment_id);
      if (a && a.status !== 'cancelled') {
        assignmentsByEmployee.set(x.employee_id, (assignmentsByEmployee.get(x.employee_id) || 0) + 1);
      }
    });
    const stats = employees.map((e) => {
      const services = asrv.filter((s) => s.employee_id === e.id);
      const photoCount = services.filter((s) => s.service_type === 'photography').length;
      const videoCount = services.filter((s) => s.service_type === 'videography').length;
      const totalEarnings = services.reduce((sum, s) => sum + s.agreed_rate, 0);
      const totalPayments = payments
        .filter((p) => p.employee_id === e.id)
        .reduce((sum, p) => sum + p.amount, 0);
      return {
        employee: e,
        shifts: assignmentsByEmployee.get(e.id) || 0,
        photoCount,
        videoCount,
        totalEarnings,
        totalPayments,
        canon: services.filter((s) => s.camera_label.includes('Canon')).length,
        sony: services.filter((s) => s.camera_label.includes('Sony')).length,
      };
    });
    return { employees: stats, search: '', assignmentsByEmployee };
  }, []);

  const filtered = data
    ? data.employees.filter((s) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
          s.employee.full_name.toLowerCase().includes(q) ||
          s.employee.job_role.toLowerCase().includes(q) ||
          s.employee.phone.includes(q)
        );
      })
    : [];

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-platinum-900 dark:text-white tracking-tight">
            Employees
          </h1>
          <p className="text-sm text-platinum-500 dark:text-silver-400">
            Manage your photography and videography team.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(undefined);
            setShowModal(true);
          }}
          className="btn-primary"
        >
          <UserPlus size={15} /> Add Employee
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-platinum-400" />
        <input
          className="input pl-10"
          placeholder="Search by name, role or phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {data && filtered.length === 0 ? (
        <EmptyState
          icon={<UserPlus size={32} />}
          title={search ? 'No employees match your search' : 'No employees yet'}
          sub={
            search
              ? 'Try a different name or role.'
              : 'Add your first employee to start assigning shifts.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((s) => (
            <div key={s.employee.id} className="card card-hover p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-navy-500 to-navy-800 text-white flex items-center justify-center text-lg font-extrabold flex-shrink-0">
                  {s.employee.full_name[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-platinum-900 dark:text-white truncate">
                      {s.employee.full_name}
                    </p>
                    <span
                      className={`badge ${
                        s.employee.is_active
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-platinum-200 text-platinum-500'
                      }`}
                    >
                      {s.employee.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-xs text-platinum-500 dark:text-silver-400 mt-0.5">
                    {s.employee.job_role || 'Staff'}
                  </p>
                  {s.employee.phone && (
                    <p className="text-[11px] text-platinum-400 flex items-center gap-1 mt-1">
                      <Phone size={10} /> {s.employee.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 py-2">
                  <p className="text-lg font-extrabold text-navy-700 dark:text-navy-300">{s.shifts}</p>
                  <p className="text-[10px] text-platinum-400 uppercase font-semibold">Shifts</p>
                </div>
                <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 py-2">
                  <p className="text-lg font-extrabold text-navy-700 dark:text-navy-300">{s.totalEarnings ? pkr(s.totalEarnings) : '—'}</p>
                  <p className="text-[10px] text-platinum-400 uppercase font-semibold">Earnings</p>
                </div>
                <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 py-2">
                  <p className="text-lg font-extrabold text-navy-700 dark:text-navy-300">{s.canon + s.sony}</p>
                  <p className="text-[10px] text-platinum-400 uppercase font-semibold">Shoots</p>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-4">
                <button
                  onClick={() => setProfile(s.employee)}
                  className="btn-ghost text-xs flex-1"
                >
                  <UserCheck size={13} /> Profile
                </button>
                <button
                  onClick={() => {
                    setEditing(s.employee);
                    setShowModal(true);
                  }}
                  className="btn-ghost text-xs flex-1"
                >
                  <Pencil size={13} /> Edit
                </button>
                {s.employee.is_active && (
                  <button
                    onClick={async () => {
                      await deactivateEmployee(s.employee.id);
                      toast(`${s.employee.full_name} deactivated`, 'info');
                    }}
                    className="btn-danger text-xs"
                    title="Deactivate (history preserved)"
                  >
                    <Ban size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <EmployeeModal open={showModal} onClose={() => setShowModal(false)} editing={editing} />

      <Modal
        open={!!profile}
        onClose={() => setProfile(null)}
        title={profile ? profile.full_name : ''}
        wide
      >
        {profile && data && (
          <div>
            {(() => {
              const s = data.employees.find((x) => x.employee.id === profile.id);
              if (!s) return null;
              return (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy-500 to-navy-800 text-white flex items-center justify-center text-2xl font-extrabold">
                      {profile.full_name[0]}
                    </div>
                    <div>
                      <p className="text-xs text-platinum-400 flex items-center gap-1 mt-1">
                        <CalendarDays size={11} /> Joined {fmtDDMMYYYY(profile.joining_date)}
                      </p>
                      <p className="text-sm font-semibold text-platinum-700 dark:text-platinum-200">
                        {profile.job_role}
                      </p>
                      {profile.phone && (
                        <p className="text-xs text-platinum-400 flex items-center gap-1 mt-0.5">
                          <Phone size={11} /> {profile.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 p-3">
                      <p className="text-xl font-extrabold text-navy-700 dark:text-navy-300">{s.shifts}</p>
                      <p className="text-[10px] text-platinum-400 font-semibold uppercase">Total Shifts</p>
                    </div>
                    <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 p-3 flex items-center gap-1.5">
                      <Camera size={14} className="text-photo-500" />
                      <p className="text-xl font-extrabold text-navy-700 dark:text-navy-300">{s.photoCount}</p>
                      <p className="text-[10px] text-platinum-400 font-semibold uppercase">Photo</p>
                    </div>
                    <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 p-3 flex items-center gap-1.5">
                      <Video size={14} className="text-video-500" />
                      <p className="text-xl font-extrabold text-navy-700 dark:text-navy-300">{s.videoCount}</p>
                      <p className="text-[10px] text-platinum-400 font-semibold uppercase">Video</p>
                    </div>
                    <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 p-3">
                      <p className="text-xl font-extrabold text-navy-700 dark:text-navy-300">{s.canon}</p>
                      <p className="text-[10px] text-platinum-400 font-semibold uppercase">Canon</p>
                    </div>
                    <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 p-3">
                      <p className="text-xl font-extrabold text-navy-700 dark:text-navy-300">{s.sony}</p>
                      <p className="text-[10px] text-platinum-400 font-semibold uppercase">Sony</p>
                    </div>
                    <div className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 p-3 flex items-center gap-1.5">
                      <Banknote size={14} className="text-emerald-500" />
                      <p className="text-xl font-extrabold text-navy-700 dark:text-navy-300">{s.totalEarnings ? pkr(s.totalEarnings) : '—'}</p>
                      <p className="text-[10px] text-platinum-400 font-semibold uppercase">Total</p>
                    </div>
                  </div>

                  {profile.notes && (
                    <div>
                      <p className="label">Notes</p>
                      <p className="text-sm text-platinum-600 dark:text-platinum-300">{profile.notes}</p>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </Modal>
      {renderToasts(toasts)}
    </div>
  );
};

export default EmployeesPage;
