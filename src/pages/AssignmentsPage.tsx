import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  Pencil,
  Trash2,
  Camera,
  Video,
  Calendar,
  Search,
  ChevronDown,
  CircleCheck,
} from 'lucide-react';
import { db } from '../db/dexie';
import { deleteAssignment } from '../services/api';
import { Assignment, pkr, fmtDDMMYYYY } from '../types';
import { Card, EmptyState, useToasts, renderToasts, Modal } from '../components/ui';
import AssignmentForm from '../components/AssignmentForm';

const STATUS_COLORS: Record<Assignment['status'], string> = {
  scheduled: 'bg-platinum-100 text-platinum-600',
  confirmed: 'bg-blue-100 text-blue-700',
  completed: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-red-100 text-red-600',
};

const AssignmentsPage: React.FC = () => {
  const [params] = useSearchParams();
  const { toasts, toast } = useToasts();
  const [showForm, setShowForm] = useState(params.get('edit') !== null || false);
  const [editingId, setEditingId] = useState<string | undefined>(params.get('edit') || undefined);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | Assignment['status']>('all');
  const [confirmDelete, setConfirmDelete] = useState<Assignment | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    const [assignments, employees, ae, asrv, shifts] = await Promise.all([
      db.assignments.filter((a) => !a.deleted).toArray(),
      db.employees.filter((e) => !e.deleted).toArray(),
      db.assignment_employees.toArray(),
      db.assignment_services.toArray(),
      db.shifts.filter((s) => !s.deleted).toArray(),
    ]);
    const empById = new Map(employees.map((e) => [e.id, e]));
    const shiftById = new Map(shifts.map((s) => [s.id, s]));
    const aeByAssignment = new Map<string, string[]>();
    ae.forEach((x) => {
      const arr = aeByAssignment.get(x.assignment_id) || [];
      arr.push(empById.get(x.employee_id)?.full_name || 'Unknown');
      aeByAssignment.set(x.assignment_id, arr);
    });
    const asrvByAssignment = new Map<string, typeof asrv>();
    asrv.forEach((s) => {
      const arr = asrvByAssignment.get(s.assignment_id) || [];
      arr.push(s);
      asrvByAssignment.set(s.assignment_id, arr);
    });
    const list = assignments
      .filter((a) => {
        if (filterStatus !== 'all' && a.status !== filterStatus) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const names = (aeByAssignment.get(a.id) || []).join(' ').toLowerCase();
          return (
            a.event_name?.toLowerCase().includes(q) ||
            a.client_name?.toLowerCase().includes(q) ||
            a.duty_date.includes(q) ||
            names.includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.duty_date < b.duty_date ? 1 : -1));
    return {
      list,
      all: assignments,
      total: assignments.length,
      aeByAssignment,
      asrvByAssignment,
      empById,
      shiftById,
    };
  }, [filterStatus, search]);

  const openNew = () => {
    setEditingId(undefined);
    setShowForm(true);
  };

  const openEdit = (a: Assignment) => {
    setEditingId(a.id);
    setShowForm(true);
  };

  if (!data) return <EmptyState title="Loading assignments…" />;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-platinum-900 dark:text-white tracking-tight">
            Assignments
          </h1>
          <p className="text-sm text-platinum-500 dark:text-silver-400">
            {data.total} total shoots scheduled.
          </p>
        </div>
        <button onClick={openNew} className="btn-primary">
          <Plus size={15} /> New Assignment
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-platinum-400" />
          <input
            className="input pl-10"
            placeholder="Search by event, client, employee or date…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative">
          <select
            className="input w-auto"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | Assignment['status'])}
          >
            <option value="all">All statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <ChevronDown
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-platinum-400 pointer-events-none"
          />
        </div>
      </div>

      {data.list.length === 0 ? (
        <EmptyState
          icon={<Calendar size={32} />}
          title="No assignments found"
          sub="Create a new shift assignment to schedule your photography and videography shoots."
        />
      ) : (
        <div className="space-y-2">
          {data.list.map((a) => {
            const names = data.aeByAssignment.get(a.id) || [];
            const services = data.asrvByAssignment.get(a.id) || [];
            const hasPhoto = services.some((s) => s.service_type === 'photography');
            const hasVideo = services.some((s) => s.service_type === 'videography');
            const expanded = expandedId === a.id;
            return (
              <Card key={a.id} className="card-hover p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-platinum-900 dark:text-white">
                        {a.event_name || `${a.duty_date}`}
                      </p>
                      {hasPhoto && (
                        <span className="badge bg-photo-500/15 text-photo-600 dark:text-photo-400">
                          <Camera size={11} /> Photo
                        </span>
                      )}
                      {hasVideo && (
                        <span className="badge bg-video-500/15 text-video-600 dark:text-video-400">
                          <Video size={11} /> Video
                        </span>
                      )}
                      <span className={`badge ${STATUS_COLORS[a.status]}`}>{a.status}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-2 flex-wrap text-xs text-platinum-500 dark:text-silver-400">
                      <span className="flex items-center gap-1">
                        <Calendar size={12} /> {fmtDDMMYYYY(a.duty_date)}
                      </span>
                      {a.shift_id && data.shiftById.get(a.shift_id) && (
                        <span>{data.shiftById.get(a.shift_id)?.label}</span>
                      )}
                      {names.length > 0 && <span>· {names.join(', ')}</span>}
                    </div>
                    {a.event_location && (
                      <p className="text-xs text-platinum-400 mt-1">📍 {a.event_location}</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-lg font-extrabold text-navy-700 dark:text-navy-300">
                      {pkr(a.total_value)}
                    </p>
                    <button
                      onClick={() => setExpandedId(expanded ? null : a.id)}
                      className="text-[11px] font-semibold text-platinum-400 hover:text-navy-600 flex items-center gap-1 ml-auto"
                    >
                      {expanded ? 'Hide' : 'Details'} <ChevronDown size={11} />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-4 pt-4 border-t border-platinum-100 dark:border-navy-800 grid sm:grid-cols-2 gap-3">
                    {services.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl bg-platinum-50 dark:bg-navy-800/50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold flex items-center gap-1.5">
                            {s.service_type === 'photography' ? (
                              <Camera size={12} className="text-photo-500" />
                            ) : (
                              <Video size={12} className="text-video-500" />
                            )}
                            {s.camera_label}
                          </span>
                          <span className="font-extrabold text-navy-700 dark:text-navy-300">
                            {pkr(s.agreed_rate)}
                          </span>
                        </div>
                        <p className="text-platinum-400">
                          Suggested {pkr(s.suggested_min)}–{pkr(s.suggested_max)}
                        </p>
                      </div>
                    ))}
                    {a.notes && <p className="text-xs text-platinum-500 sm:col-span-2">{a.notes}</p>}
                  </div>
                )}

                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-platinum-100 dark:border-navy-800">
                  <button onClick={() => openEdit(a)} className="btn-ghost text-xs flex-1">
                    <Pencil size={13} /> Edit
                  </button>
                  {a.status !== 'completed' && (
                    <button
                      onClick={async () => {
                        const updated = { ...a, status: 'completed' as const };
                        await db.assignments.put(updated);
                        toast('Marked completed', 'success');
                      }}
                      className="btn-ghost text-xs flex-1"
                    >
                      <CircleCheck size={13} /> Complete
                    </button>
                  )}
                  <button onClick={() => setConfirmDelete(a)} className="btn-danger text-xs">
                    <Trash2 size={13} />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Inline create / edit */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm overflow-y-auto p-0 sm:p-6">
          <div className="max-w-2xl mx-auto card rounded-none sm:rounded-2xl shadow-premium min-h-full sm:min-h-auto my-0 sm:my-4 p-5">
            <AssignmentForm
              key={editingId || 'new'}
              editingId={editingId}
              onClose={() => {
                setShowForm(false);
                setEditingId(undefined);
              }}
            />
          </div>
        </div>
      )}

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete Assignment">
        {confirmDelete && (
          <div>
            <p className="text-sm text-platinum-600 dark:text-platinum-300 mb-4">
              Delete this assignment ({confirmDelete.event_name || confirmDelete.duty_date})?
              Historical service records will be removed.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(null)} className="btn-ghost flex-1">
                Cancel
              </button>
              <button
                onClick={async () => {
                  await deleteAssignment(confirmDelete.id);
                  toast('Assignment deleted', 'success');
                  setConfirmDelete(null);
                }}
                className="btn-danger flex-1"
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        )}
      </Modal>

      {renderToasts(toasts)}
    </div>
  );
};

export default AssignmentsPage;
