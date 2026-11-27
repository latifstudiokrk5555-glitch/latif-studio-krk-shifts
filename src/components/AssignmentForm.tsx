import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Video,
  Users,
  Clock,
  Save,
  Sparkles,
  Wallet,
  AlertTriangle,
  Check,
  Plus,
  X,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/dexie';
import { Assignment, CameraKey, pkr, todayISO } from '../types';
import { AssignmentInput, saveAssignment, findOverlaps } from '../services/api';
import { useToasts, renderToasts, Modal } from './ui';

interface PerEmployeeDraft {
  employee_id: string;
  services: Array<{
    service_type: 'photography' | 'videography';
    camera_key: CameraKey;
    agreed_rate: number;
  }>;
}

interface ServiceDraft {
  service_type: 'photography' | 'videography';
  camera_key: CameraKey;
  agreed_rate: number;
}

const ASSIGNMENT_FORM: React.FC<{
  editingId?: string;
  defaultDate?: string;
  onClose?: () => void;
  embedded?: boolean;
}> = ({ editingId, defaultDate, onClose, embedded }) => {
  const navigate = useNavigate();
  const { toasts, toast } = useToasts();
  const [showOverlapModal, setShowOverlapModal] = useState(false);

  // Data
  const employees = useLiveQuery(() => db.employees.filter((e) => !e.deleted).toArray(), []) || [];
  const shifts = useLiveQuery(() => db.shifts.filter((s) => !s.deleted).toArray(), []) || [];
  const rateCards = useLiveQuery(() => db.rate_cards.filter((rc) => !rc.deleted).toArray(), []) || [];

  // Form state
  const [dutyDate, setDutyDate] = useState<string>(editingId ? '' : defaultDate || todayISO());
  const [shiftId, setShiftId] = useState<string>('');
  const [status, setStatus] = useState<Assignment['status']>('scheduled');
  const [eventName, setEventName] = useState('');
  const [clientName, setClientName] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [perEmployee, setPerEmployee] = useState<PerEmployeeDraft[]>([]);
  const [overlap, setOverlap] = useState<string[]>([]);

  // Loading existing assignment
  const editing = useLiveQuery(
    () => (editingId ? db.assignments.get(editingId) : undefined),
    [editingId]
  );

  useEffect(() => {
    if (!editing) return;
    setDutyDate(editing.duty_date);
    setShiftId(editing.shift_id || '');
    setStatus(editing.status);
    setEventName(editing.event_name || '');
    setClientName(editing.client_name || '');
    setEventLocation(editing.event_location || '');
    setStartTime(editing.start_time || '');
    setEndTime(editing.end_time || '');
    setNotes(editing.notes || '');
  }, [editing]);

  const existingAssociations = useLiveQuery(
    async () => {
      if (!editing) return { aemp: [], asrv: [] };
      const aemp = await db.assignment_employees.where('assignment_id').equals(editing.id).toArray();
      const asrv = await db.assignment_services.where('assignment_id').equals(editing.id).toArray();
      return { aemp, asrv };
    },
    [editing]
  );

  useEffect(() => {
    if (!existingAssociations) return;
    const { aemp, asrv } = existingAssociations;
    if (aemp.length) {
      setSelectedEmployeeIds(aemp.map((a) => a.employee_id));
    }
    if (asrv.length) {
      const byEmployee = new Map<string, ServiceDraft[]>();
      asrv.forEach((s) => {
        const arr = byEmployee.get(s.employee_id) || [];
        arr.push({
          service_type: s.service_type,
          camera_key: s.camera_key,
          agreed_rate: s.agreed_rate,
        });
        byEmployee.set(s.employee_id, arr);
      });
      setPerEmployee(
        Array.from(byEmployee.entries()).map(([employee_id, services]) => ({
          employee_id,
          services,
        }))
      );
    }
  }, [existingAssociations]);

  // Overlap check when date or employees change
  useEffect(() => {
    if (!dutyDate || !selectedEmployeeIds.length) {
      setOverlap([]);
      return;
    }
    let cancelled = false;
    findOverlaps(dutyDate, selectedEmployeeIds, editingId).then((names) => {
      if (!cancelled) {
        setOverlap(names);
        if (names.length) setShowOverlapModal(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [dutyDate, selectedEmployeeIds.join(','), editingId]);

  // Per-employee rate helpers
  const getRateRange = (serviceType: 'photography' | 'videography', cameraKey: CameraKey) => {
    const rc = rateCards.find(
      (r) => r.service_type === serviceType && r.camera_key === cameraKey
    );
    return rc ? { min: rc.min_rate, max: rc.max_rate, label: rc.camera_label } : { min: 0, max: 0, label: cameraKey };
  };

  const defaultCameraForService = (serviceType: 'photography' | 'videography'): CameraKey => {
    const candidates: CameraKey[] =
      serviceType === 'photography'
        ? ['canon_6d2_photo', 'sony_a73_photo']
        : ['canon_6d2_video', 'sony_a73_gimbal_video'];
    const first = rateCards.find((r) => r.service_type === serviceType);
    return (first?.camera_key as CameraKey) || candidates[0];
  };

  // Handlers
  const toggleEmployee = (id: string) => {
    setSelectedEmployeeIds((prev) => {
      if (prev.includes(id)) {
        setPerEmployee((pe) => pe.filter((p) => p.employee_id !== id));
        return prev.filter((x) => x !== id);
      }
      setPerEmployee((pe) => [
        ...pe,
        { employee_id: id, services: [] },
      ]);
      return [...prev, id];
    });
  };

  const addService = (employeeId: string) => {
    const lastService = perEmployee.find((p) => p.employee_id === employeeId)?.services?.[0];
    const alreadyHas = lastService;
    const nextService: ServiceDraft = {
      service_type: 'photography',
      camera_key: defaultCameraForService('photography'),
      agreed_rate: 0,
    };
    if (!alreadyHas) {
      setPerEmployee((prev) =>
        prev.map((p) =>
          p.employee_id === employeeId
            ? { ...p, services: [nextService, ...p.services] }
            : p
        )
      );
    } else {
      // If we already have photography, add videography
      setPerEmployee((prev) =>
        prev.map((p) =>
          p.employee_id === employeeId
            ? { ...p, services: [{ service_type: 'videography', camera_key: defaultCameraForService('videography'), agreed_rate: 0 }, ...p.services] }
            : p
        )
      );
    }
  };

  const removeService = (employeeId: string, index: number) => {
    setPerEmployee((prev) =>
      prev.map((p) =>
        p.employee_id === employeeId
          ? { ...p, services: p.services.filter((_, i) => i !== index) }
          : p
      )
    );
  };

  const updateService = (
    employeeId: string,
    index: number,
    patch: Partial<ServiceDraft>
  ) => {
    setPerEmployee((prev) =>
      prev.map((p) =>
        p.employee_id === employeeId
          ? { ...p, services: p.services.map((s, i) => (i === index ? { ...s, ...patch } : s)) }
          : p
      )
    );
  };

  // Total calc
  const totalValue = useMemo(() => {
    return perEmployee.reduce(
      (sum, p) => sum + p.services.reduce((s, svc) => s + (svc.agreed_rate || 0), 0),
      0
    );
  }, [perEmployee]);

  const photoTotal = useMemo(
    () =>
      perEmployee.reduce(
        (sum, p) => sum + p.services.filter((s) => s.service_type === 'photography').reduce((s, x) => s + x.agreed_rate, 0),
        0
      ),
    [perEmployee]
  );
  const videoTotal = useMemo(
    () =>
      perEmployee.reduce(
        (sum, p) => sum + p.services.filter((s) => s.service_type === 'videography').reduce((s, x) => s + x.agreed_rate, 0),
        0
      ),
    [perEmployee]
  );

  const handleSave = async () => {
    if (!dutyDate) {
      toast('Select a duty date.', 'error');
      return;
    }
    const flatServices = perEmployee.flatMap((p) =>
      p.services.map((svc) => {
        const range = getRateRange(svc.service_type, svc.camera_key);
        return {
          employee_id: p.employee_id,
          service_type: svc.service_type,
          camera_key: svc.camera_key,
          camera_label: range.label,
          gimbal_included: svc.camera_key.includes('gimbal'),
          suggested_min: range.min,
          suggested_max: range.max,
          agreed_rate: Number(svc.agreed_rate) || 0,
        };
      })
    );
    const input: AssignmentInput = {
      id: editingId,
      duty_date: dutyDate,
      shift_id: shiftId || null,
      status,
      event_name: eventName.trim() || undefined,
      client_name: clientName.trim() || undefined,
      event_location: eventLocation.trim() || undefined,
      start_time: startTime || undefined,
      end_time: endTime || undefined,
      notes: notes.trim() || undefined,
      employee_ids: selectedEmployeeIds,
      services: flatServices,
    };

    const saved = await saveAssignment(input);
    toast(
      editingId ? 'Assignment updated' : `Assignment saved (${pkr(saved.total_value)})`,
      'success'
    );
    if (onClose) {
      onClose();
    } else {
      navigate('/assignments');
    }
  };

  const form = (
    <div className="space-y-5">
      {/* General info */}
      <section>
        <h3 className="text-xs font-bold uppercase tracking-wider text-platinum-400 mb-3 flex items-center gap-1.5">
          <Clock size={13} /> General
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Duty Date</label>
            <input
              type="date"
              className="input"
              value={dutyDate}
              onChange={(e) => setDutyDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Shift</label>
            <select
              className="input"
              value={shiftId}
              onChange={(e) => setShiftId(e.target.value)}
            >
              <option value="">— No shift —</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.start_time}–{s.end_time})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as Assignment['status'])}
            >
              <option value="scheduled">Scheduled</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="label">Event Name</label>
            <input
              className="input"
              placeholder="e.g. Wedding - Ali"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div>
            <label className="label">Client Name</label>
            <input
              className="input"
              placeholder="Optional"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Event Location</label>
            <input
              className="input"
              placeholder="Optional"
              value={eventLocation}
              onChange={(e) => setEventLocation(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Start Time</label>
            <input
              type="time"
              className="input"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div>
            <label className="label">End Time</label>
            <input
              type="time"
              className="input"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Employees */}
      <section>
        <h3 className="text-xs font-bold uppercase tracking-wider text-platinum-400 mb-3 flex items-center gap-1.5">
          <Users size={13} /> Assign Employees
        </h3>
        <div className="flex flex-wrap gap-2">
          {employees.filter((e) => e.is_active).map((emp) => {
            const selected = selectedEmployeeIds.includes(emp.id);
            return (
              <button
                key={emp.id}
                onClick={() => toggleEmployee(emp.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  selected
                    ? 'bg-navy-700 text-white border-navy-700'
                    : 'bg-white dark:bg-navy-800 border-platinum-200 dark:border-navy-700 text-platinum-600 dark:text-silver-300 hover:border-navy-300'
                }`}
              >
                {emp.full_name}
              </button>
            );
          })}
        </div>
        {selectedEmployeeIds.length === 0 && (
          <p className="text-xs text-platinum-400 mt-3">
            Select one or more active employees to assign to this duty.
          </p>
        )}
      </section>

      {/* Per-employee services */}
      {selectedEmployeeIds.map((empId) => {
        const emp = employees.find((e) => e.id === empId);
        const drafts = perEmployee.find((p) => p.employee_id === empId)?.services || [];
        return (
          <div
            key={empId}
            className="rounded-2xl border border-platinum-200 dark:border-navy-800 bg-platinum-50/50 dark:bg-navy-900/40 p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-navy-500 to-navy-700 flex items-center justify-center text-white text-xs font-bold">
                  {emp?.full_name?.[0] || '?'}
                </div>
                <div>
                  <p className="font-bold text-sm text-platinum-800 dark:text-platinum-100">
                    {emp?.full_name}
                  </p>
                  <p className="text-[10px] text-platinum-400">{emp?.job_role}</p>
                </div>
              </div>
              <button
                onClick={() => addService(empId)}
                className="text-xs font-semibold text-navy-600 dark:text-navy-300 flex items-center gap-1 hover:underline"
              >
                <Plus size={12} /> Add service
              </button>
            </div>

            {drafts.length === 0 && (
              <p className="text-xs text-platinum-400 py-2">
                No services yet. Tap “Add service” to assign photography or videography.
              </p>
            )}

            {drafts.map((draft, i) => {
              const range = getRateRange(draft.service_type, draft.camera_key);
              const isPhoto = draft.service_type === 'photography';
              return (
                <div
                  key={i}
                  className="rounded-xl bg-white dark:bg-navy-800 p-3 mb-2 border border-platinum-100 dark:border-navy-700"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <button
                      onClick={() =>
                        updateService(empId, i, {
                          service_type: isPhoto ? 'videography' : 'photography',
                          camera_key: defaultCameraForService(
                            isPhoto ? 'videography' : 'photography'
                          ),
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
                        isPhoto
                          ? 'bg-photo-500/15 text-photo-600 dark:text-photo-400'
                          : 'bg-video-500/15 text-video-600 dark:text-video-400'
                      }`}
                    >
                      {isPhoto ? <Camera size={12} /> : <Video size={12} />}
                      {isPhoto ? 'Photography' : 'Videography'}
                    </button>
                    <button
                      onClick={() => removeService(empId, i)}
                      className="ml-auto text-platinum-400 hover:text-red-500"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Camera / Equipment</label>
                      <select
                        className="input"
                        value={draft.camera_key}
                        onChange={(e) =>
                          updateService(empId, i, {
                            camera_key: e.target.value as CameraKey,
                          })
                        }
                      >
                        {rateCards
                          .filter((rc) => rc.service_type === draft.service_type)
                          .map((rc) => (
                            <option key={rc.id} value={rc.camera_key}>
                              {rc.camera_label}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="label flex items-center justify-between">
                        <span>Agreed Rate</span>
                        <span className="normal-case text-emerald-600 font-normal flex items-center gap-1">
                          <Sparkles size={10} /> {pkr(range.min)}–{pkr(range.max)}
                        </span>
                      </label>
                      <input
                        type="number"
                        className="input"
                        min={0}
                        placeholder={`0`}
                        value={draft.agreed_rate || ''}
                        onChange={(e) =>
                          updateService(empId, i, { agreed_rate: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                  {draft.agreed_rate > range.max && (
                    <p className="text-[11px] text-amber-600 flex items-center gap-1 mt-2">
                      <AlertTriangle size={11} /> Above card range — override allowed.
                    </p>
                  )}
                  {!draft.agreed_rate && draft.agreed_rate !== 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateService(empId, i, {
                          agreed_rate: Math.round((range.min + range.max) / 2),
                        })
                      }
                      className="text-[11px] text-navy-600 dark:text-navy-300 font-semibold mt-2 flex items-center gap-1 hover:underline"
                    >
                      <Check size={11} /> Use mid-range {pkr(Math.round((range.min + range.max) / 2))}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}

      {/* Notes */}
      <section>
        <label className="label">Assignment Notes</label>
        <textarea
          className="input min-h-[70px]"
          placeholder="Setup, lens requirements, client requests…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </section>

      {/* Financial summary */}
      <section className="rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 text-white p-5">
        <div className="flex items-center gap-2 mb-4">
          <Wallet size={16} className="text-platinum-300" />
          <h3 className="text-sm font-bold">Financial Summary</h3>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-[11px] text-platinum-300 flex items-center gap-1">
              <Camera size={11} /> Photography
            </p>
            <p className="font-bold text-lg">{pkr(photoTotal)}</p>
          </div>
          <div>
            <p className="text-[11px] text-platinum-300 flex items-center gap-1">
              <Video size={11} /> Videography
            </p>
            <p className="font-bold text-lg">{pkr(videoTotal)}</p>
          </div>
        </div>
        <div className="border-t border-white/15 mt-4 pt-3 flex items-center justify-between">
          <span className="text-sm text-platinum-300">Total Assignment Value</span>
          <span className="text-xl font-extrabold">{pkr(totalValue)}</span>
        </div>
      </section>

      {overlap.length > 0 && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-700 dark:text-amber-300 flex gap-2">
          <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
          <div>
            <strong>Schedule overlap:</strong> {overlap.join(', ')} already have a shift on this date. Save anyway?
          </div>
        </div>
      )}

      <div className="flex gap-3">
        {onClose && (
          <button
            onClick={onClose}
            className="btn-ghost flex-1"
          >
            Cancel
          </button>
        )}
        <button onClick={handleSave} className="btn-primary flex-1">
          <Save size={15} /> {editingId ? 'Update Assignment' : 'Save Assignment'}
        </button>
      </div>

      <Modal open={showOverlapModal} onClose={() => setShowOverlapModal(false)} title="Schedule Overlap">
        <div className="text-sm text-platinum-600 dark:text-platinum-300">
          <p className="mb-3">
            The following employees already have another assignment on{' '}
            <strong>{dutyDate}</strong>:
          </p>
          <ul className="list-disc pl-5 space-y-1 mb-4">
            {overlap.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
          <p>
            Overlapping schedules are allowed but you may want to reschedule. Saving will keep both
            assignments.
          </p>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={() => setShowOverlapModal(false)} className="btn-primary flex-1">
            Save anyway
          </button>
        </div>
      </Modal>
    </div>
  );

  if (embedded) {
    return (
      <>
        <div className="space-y-5">{form}</div>
        {renderToasts(toasts)}
      </>
    );
  }

  return (
    <>
      <div className="card p-4 sm:p-6 space-y-5">{form}</div>
      {renderToasts(toasts)}
    </>
  );
};

export default ASSIGNMENT_FORM;
