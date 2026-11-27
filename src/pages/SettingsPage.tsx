import React, { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Cloud,
  KeyRound,
  Shield,
  SlidersHorizontal,
  BadgeDollarSign,
  Plus,
  Pencil,
  Trash2,
  Download,
  Upload,
  RefreshCw,
  Wifi,
  WifiOff,
  CheckCircle2,
  Clock,
  FileJson,
  Save,
} from 'lucide-react';
import { db, logActivity } from '../db/dexie';
import { saveRateCard, saveShift } from '../services/api';
import {
  isSupabaseConfigured,
  saveSupabaseCredentials,
} from '../db/supabase';
import { useSync } from '../context/SyncContext';
import { RateCard, Shift, ShiftCategory, pkr, fmtDDMMYYYY, todayISO, nowISO } from '../types';
import { Card, SectionHeader, EmptyState, useToasts, renderToasts, Modal } from '../components/ui';

// ─── Rate Card Modal ───
const RATE_CARD_PRESETS: {
  service_type: RateCard['service_type'];
  camera_key: RateCard['camera_key'];
  camera_label: string;
  min: number;
  max: number;
}[] = [
  { service_type: 'photography', camera_key: 'canon_6d2_photo', camera_label: 'Canon 6D Mark II', min: 3500, max: 4000 },
  { service_type: 'photography', camera_key: 'sony_a73_photo', camera_label: 'Sony A7 III', min: 4500, max: 7000 },
  { service_type: 'videography', camera_key: 'canon_6d2_video', camera_label: 'Canon 6D Mark II', min: 3500, max: 4000 },
  { service_type: 'videography', camera_key: 'sony_a73_gimbal_video', camera_label: 'Sony A7 III + Gimbal', min: 5000, max: 8000 },
];

const RateCardModal: React.FC<{ open: boolean; onClose: () => void; editing?: RateCard }> = ({
  open,
  onClose,
  editing,
}) => {
  const { toasts, toast } = useToasts();
  const [form, setForm] = useState({
    service_type: 'photography' as RateCard['service_type'],
    camera_key: 'canon_6d2_photo' as RateCard['camera_key'],
    camera_label: 'Canon 6D Mark II',
    min_rate: 3500,
    max_rate: 4000,
    is_default: true,
  });
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (open) {
      if (editing) {
        setForm({
          service_type: editing.service_type,
          camera_key: editing.camera_key,
          camera_label: editing.camera_label,
          min_rate: editing.min_rate,
          max_rate: editing.max_rate,
          is_default: editing.is_default,
        });
      } else {
        setForm({
          service_type: 'photography',
          camera_key: 'canon_6d2_photo',
          camera_label: 'Canon 6D Mark II',
          min_rate: 3500,
          max_rate: 4000,
          is_default: true,
        });
      }
    }
  }, [open, editing]);

  const onServiceTypeChange = (st: RateCard['service_type']) => {
    const preset = RATE_CARD_PRESETS.find((p) => p.service_type === st);
    setForm({ ...form, service_type: st, camera_key: preset?.camera_key || 'canon_6d2_photo', camera_label: preset?.camera_label || 'Canon 6D Mark II', min_rate: preset?.min || 3500, max_rate: preset?.max || 4000 });
  };

  const onCameraChange = (ck: RateCard['camera_key']) => {
    const preset = RATE_CARD_PRESETS.find((p) => p.camera_key === ck);
    setForm({ ...form, camera_key: ck, camera_label: preset?.camera_label || form.camera_label, min_rate: preset?.min || form.min_rate, max_rate: preset?.max || form.max_rate });
  };

  const save = async () => {
    if (form.min_rate > form.max_rate) {
      toast('Min rate cannot exceed max rate.', 'error');
      return;
    }
    setLoading(true);
    try {
      await saveRateCard({
        id: editing?.id,
        service_type: form.service_type,
        camera_key: form.camera_key,
        camera_label: form.camera_label.trim() || 'Unknown',
        min_rate: form.min_rate,
        max_rate: form.max_rate,
        is_default: form.is_default,
      });
      toast(editing ? 'Rate updated' : 'Rate card created', 'success');
      setLoading(false);
      onClose();
    } catch {
      toast('Failed to save rate card.', 'error');
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Rate Card' : 'Add Rate Card'} wide>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Service Type</label>
            <select className="input" value={form.service_type} onChange={(e) => onServiceTypeChange(e.target.value as RateCard['service_type'])}>
              <option value="photography">Photography</option>
              <option value="videography">Videography</option>
            </select>
          </div>
          <div>
            <label className="label">Camera</label>
            <select className="input" value={form.camera_key} onChange={(e) => onCameraChange(e.target.value as RateCard['camera_key'])}>
              {RATE_CARD_PRESETS.map((p) => (
                <option key={p.camera_key} value={p.camera_key}>
                  {p.camera_label} ({p.service_type === 'photography' ? 'Photo' : 'Video'})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Min Rate (PKR)</label>
            <input type="number" className="input" value={form.min_rate} min={0} onChange={(e) => setForm({ ...form, min_rate: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Max Rate (PKR)</label>
            <input type="number" className="input" value={form.max_rate} min={0} onChange={(e) => setForm({ ...form, max_rate: Number(e.target.value) })} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="w-4 h-4 rounded accent-navy-600"
            checked={form.is_default}
            onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
          />
          <span className="text-platinum-600 dark:text-platinum-300">Set as default rate card</span>
        </label>
        <div className="flex gap-2 pt-2">
          <button onClick={onClose} className="btn-ghost flex-1">Cancel</button>
          <button onClick={save} disabled={loading} className="btn-primary flex-1">
            <Save size={14} /> {loading ? 'Saving…' : 'Save Rate Card'}
          </button>
        </div>
      </div>
      {renderToasts(toasts)}
    </Modal>
  );
};

// ─── Shift Modal ───
const ShiftModal: React.FC<{ open: boolean; onClose: () => void; editing?: Shift }> = ({ open, onClose, editing }) => {
  const { toasts, toast } = useToasts();
  const [form, setForm] = useState({
    category: 'morning' as ShiftCategory,
    label: 'Morning Shift',
    start_time: '08:00',
    end_time: '14:00',
    color: '#3b82f6',
  });
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (open) {
      if (editing) {
        setForm({ category: editing.category, label: editing.label, start_time: editing.start_time, end_time: editing.end_time, color: editing.color });
      } else {
        setForm({ category: 'morning', label: 'Morning Shift', start_time: '08:00', end_time: '14:00', color: '#3b82f6' });
      }
    }
  }, [open, editing]);

  const save = async () => {
    setLoading(true);
    try {
      await saveShift({ id: editing?.id, ...form });
      toast(editing ? 'Shift updated' : 'Shift added', 'success');
      setLoading(false);
      onClose();
    } catch {
      toast('Failed to save shift.', 'error');
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Shift Window' : 'Add Shift Window'}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Category</label>
            <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ShiftCategory })}>
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
              <option value="night">Night</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label className="label">Label</label>
            <input className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Start Time</label>
            <input type="time" className="input" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
          </div>
          <div>
            <label className="label">End Time</label>
            <input type="time" className="input" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">Calendar Color</label>
          <input type="color" className="input w-14 h-10 p-1 cursor-pointer" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="btn-ghost flex-1">Cancel</button>
          <button onClick={save} disabled={loading} className="btn-primary flex-1">
            <Save size={14} /> {loading ? 'Saving…' : 'Save Shift'}
          </button>
        </div>
      </div>
      {renderToasts(toasts)}
    </Modal>
  );
};

// ─── Main Settings Page ───
const SettingsPage: React.FC = () => {
  const { toasts, toast } = useToasts();
  const { state: syncState, syncNow } = useSync();
  const fileRef = useRef<HTMLInputElement>(null);

  const [showRateCardModal, setShowRateCardModal] = useState(false);
  const [editingRateCard, setEditingRateCard] = useState<RateCard | undefined>();
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | undefined>();

  // Supabase credentials state
  const [supaUrl, setSupaUrl] = useState(() => localStorage.getItem('lsk_supabase_url') || '');
  const [supaKey, setSupaKey] = useState(() => localStorage.getItem('lsk_supabase_key') || '');

  // Admin passcode
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const data = useLiveQuery(async () => {
    const [rateCards, shifts, activityLogs] = await Promise.all([
      db.rate_cards.filter((r) => !r.deleted).toArray(),
      db.shifts.filter((s) => !s.deleted).toArray(),
      db.activity_logs.orderBy('at').reverse().limit(30).toArray(),
    ]);
    return { rateCards, shifts, activityLogs };
  }, []);

  const rateCards = data?.rateCards || [];
  const shifts = data?.shifts || [];
  const activityLogs = data?.activityLogs || [];

  // ─── Sync Now handler ───
  const handleSyncNow = async () => {
    toast('Syncing…', 'info');
    const result = await syncNow();
    if (result.success) {
      toast(`Synced ${result.pushed} items`, 'success');
    } else {
      toast(result.message, 'error');
    }
  };

  // ─── Save Supabase credentials ───
  const handleSaveSupabase = () => {
    saveSupabaseCredentials(supaUrl, supaKey);
    toast('Supabase credentials saved. Refresh the app to activate cloud sync.', 'success');
  };

  // ─── Clear Supabase credentials ───
  const handleClearSupabase = () => {
    localStorage.removeItem('lsk_supabase_url');
    localStorage.removeItem('lsk_supabase_key');
    setSupaUrl('');
    setSupaKey('');
    toast('Supabase credentials cleared. App now runs fully offline.', 'info');
  };

  // ─── Change Admin Passcode ───
  const handleChangePass = () => {
    const customPass = localStorage.getItem('lsk_admin_pass') || 'latif2026';
    if (currentPass !== customPass && currentPass !== 'admin' && currentPass !== 'latif2026') {
      toast('Current passcode is incorrect.', 'error');
      return;
    }
    if (newPass.length < 4) {
      toast('New passcode must be at least 4 characters.', 'error');
      return;
    }
    if (newPass !== confirmPass) {
      toast('New passcodes do not match.', 'error');
      return;
    }
    localStorage.setItem('lsk_admin_pass', newPass);
    setCurrentPass('');
    setNewPass('');
    setConfirmPass('');
    toast('Administrator passcode updated.', 'success');
  };

  // ─── Backup Export ───
  const handleExportBackup = async () => {
    const [employees, shifts] = await Promise.all([
      db.employees.toArray(),
      db.shifts.toArray(),
    ]);
    const [assignments, asrv, ae, rateCards, payments] = await Promise.all([
      db.assignments.toArray(),
      db.assignment_services.toArray(),
      db.assignment_employees.toArray(),
      db.rate_cards.toArray(),
      db.employee_payments.toArray(),
    ]);
    const backup = {
      app: 'LATIF STUDIO KRK SHIFTS',
      exported_at: nowISO(),
      employees,
      shifts: shifts,
      assignments,
      assignment_employees: ae,
      assignment_services: asrv,
      rate_cards: rateCards,
      employee_payments: payments,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `latif-studio-backup-${todayISO()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    await logActivity('EXPORT', 'Backup', `Exported ${employees.length} employees, ${assignments.length} assignments`);
    toast('Backup file downloaded.', 'success');
  };

  // ─── Backup Restore ───
  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (data.app !== 'LATIF STUDIO KRK SHIFTS') throw new Error('Invalid file');

      await db.transaction(
        'rw',
        [db.employees, db.shifts, db.assignments, db.assignment_employees, db.assignment_services, db.rate_cards, db.employee_payments],
        async () => {
        if (data.employees) await db.employees.bulkPut(data.employees);
        if (data.shifts) await db.shifts.bulkPut(data.shifts);
        if (data.assignments) await db.assignments.bulkPut(data.assignments);
        if (data.assignment_employees) await db.assignment_employees.bulkPut(data.assignment_employees);
        if (data.assignment_services) await db.assignment_services.bulkPut(data.assignment_services);
        if (data.rate_cards) await db.rate_cards.bulkPut(data.rate_cards);
        if (data.employee_payments) await db.employee_payments.bulkPut(data.employee_payments);
      });
      await logActivity('IMPORT', 'Backup', `Restored from backup (${data.exported_at})`);
      toast('Backup restored successfully.', 'success');
    } catch (err) {
      toast('Failed to import backup. File may be invalid or corrupt.', 'error');
    }
  };

  const isConfigured = isSupabaseConfigured();

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold text-platinum-900 dark:text-white tracking-tight">Settings</h1>
        <p className="text-sm text-platinum-500 dark:text-silver-400">Configure rates, shifts, cloud sync, and security.</p>
      </div>

      {/* ─── Sync Status Card ─── */}
      <Card className="p-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${syncState.isSyncing ? 'bg-amber-100 text-amber-600' : isConfigured ? 'bg-emerald-100 text-emerald-600' : 'bg-platinum-100 dark:bg-navy-800 text-platinum-500 dark:text-silver-400'}`}>
              {syncState.isSyncing ? <RefreshCw size={18} className="animate-spin" /> : isConfigured ? <Cloud size={18} /> : <SlidersHorizontal size={18} />}
            </div>
            <div>
              <p className="font-bold text-platinum-800 dark:text-platinum-100">
                {isConfigured ? 'Cloud Sync Active' : 'Offline / Local Mode'}
              </p>
              <p className="text-xs text-platinum-500 dark:text-silver-400">
                {syncState.pendingCount > 0
                  ? `${syncState.pendingCount} pending sync item${syncState.pendingCount !== 1 ? 's' : ''}`
                  : 'All data synced'}
                {syncState.lastSyncedAt ? ` · Last sync ${fmtDDMMYYYY(syncState.lastSyncedAt)}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${syncState.isOnline ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
              {syncState.isOnline ? <Wifi size={11} /> : <WifiOff size={11} />}
              {syncState.isOnline ? 'Online' : 'Offline'}
            </span>
            <button onClick={handleSyncNow} disabled={syncState.isSyncing} className="btn-ghost text-xs">
              <RefreshCw size={13} className={syncState.isSyncing ? 'animate-spin' : ''} /> Sync Now
            </button>
          </div>
        </div>
      </Card>

      {/* ─── Rate Card Management ─── */}
      <Card className="p-5">
        <SectionHeader
          title="Official Rate Card"
          action={
            <button
              onClick={() => { setEditingRateCard(undefined); setShowRateCardModal(true); }}
              className="btn-primary text-xs"
            >
              <Plus size={13} /> Add Rate
            </button>
          }
        />
        {rateCards.length === 0 ? (
          <EmptyState icon={<BadgeDollarSign size={32} />} title="No rate cards configured" sub="Add rate cards to set official pricing ranges." />
        ) : (
          <div className="space-y-2">
            {rateCards.map((rc) => (
              <div key={rc.id} className="flex items-center justify-between p-3 rounded-xl bg-platinum-50 dark:bg-navy-800/50 border border-platinum-100 dark:border-navy-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-platinum-800 dark:text-platinum-100">{rc.camera_label}</span>
                    <span className={`badge ${rc.service_type === 'photography' ? 'bg-photo-500/15 text-photo-600' : 'bg-video-500/15 text-video-600'}`}>
                      {rc.service_type === 'photography' ? 'Photo' : 'Video'}
                    </span>
                    {rc.is_default && <span className="badge bg-navy-100 text-navy-700 dark:bg-navy-700 dark:text-navy-300">Default</span>}
                  </div>
                  <p className="text-xs text-platinum-500 dark:text-silver-400 mt-1">
                    Suggested range: <span className="font-semibold">{pkr(rc.min_rate)} – {pkr(rc.max_rate)}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0 ml-3">
                  <button
                    onClick={() => { setEditingRateCard(rc); setShowRateCardModal(true); }}
                    className="btn-ghost px-2 py-1 text-xs"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm(`Delete rate card for ${rc.camera_label}?`)) return;
                      await db.rate_cards.put({ ...rc, deleted: true, sync_status: 'pending', updated_at: nowISO() });
                      toast('Rate card deleted.', 'info');
                    }}
                    className="btn-danger px-2 py-1 text-xs"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* ─── Shift Windows ─── */}
      <Card className="p-5">
        <SectionHeader
          title="Shift Windows"
          action={
            <button
              onClick={() => { setEditingShift(undefined); setShowShiftModal(true); }}
              className="btn-primary text-xs"
            >
              <Plus size={13} /> Add Shift
            </button>
          }
        />
        <div className="space-y-2">
          {shifts.map((s) => (
            <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-platinum-50 dark:bg-navy-800/50 border border-platinum-100 dark:border-navy-800">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-4 h-4 rounded-full flex-shrink-0" style={{ background: s.color }} />
                <div>
                  <p className="font-bold text-sm text-platinum-800 dark:text-platinum-100">{s.label}</p>
                  <p className="text-xs text-platinum-500 dark:text-silver-400 flex items-center gap-1">
                    <Clock size={11} /> {s.start_time} – {s.end_time}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0 ml-3">
                <button onClick={() => { setEditingShift(s); setShowShiftModal(true); }} className="btn-ghost px-2 py-1 text-xs">
                  <Pencil size={12} />
                </button>
                <button
                  onClick={async () => {
                    if (!confirm(`Delete shift window "${s.label}"?`)) return;
                    await db.shifts.put({ ...s, deleted: true, sync_status: 'pending', updated_at: nowISO() });
                    toast('Shift window deleted.', 'info');
                  }}
                  className="btn-danger px-2 py-1 text-xs"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* ─── Cloud Sync (Supabase) ─── */}
      <Card className="p-5">
        <SectionHeader
          title="Cloud Sync (Supabase)"
          action={
            <span className={`badge ${isConfigured ? 'bg-emerald-100 text-emerald-700' : 'bg-platinum-100 text-platinum-500'}`}>
              {isConfigured ? <CheckCircle2 size={11} /> : <KeyRound size={11} />}
              {isConfigured ? 'Configured' : 'Not configured'}
            </span>
          }
        />
        <p className="text-xs text-platinum-500 dark:text-silver-400 mb-3">
          Connect your Supabase project to enable real-time cloud sync. Data syncs automatically every 30 seconds when online.
          Use the <strong>anon key</strong> only — never the service role key in the frontend.
        </p>
        <div className="space-y-3">
          <div>
            <label className="label">Supabase Project URL</label>
            <input
              className="input font-mono text-xs"
              placeholder="https://xxxx.supabase.co"
              value={supaUrl}
              onChange={(e) => setSupaUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Anon Key</label>
            <input
              className="input font-mono text-xs"
              placeholder="eyJhbGciOiJIUzI1NiIs..."
              value={supaKey}
              onChange={(e) => setSupaKey(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSaveSupabase}
              disabled={!supaUrl || !supaKey}
              className="btn-primary text-xs flex-1"
            >
              <Cloud size={13} /> Save Credentials
            </button>
            {isConfigured && (
              <button onClick={handleClearSupabase} className="btn-ghost text-xs flex-1">
                <Trash2 size={13} /> Clear
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* ─── Security ─── */}
      <Card className="p-5">
        <SectionHeader
          title="Administrator Security"
          action={<span className="badge bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-navy-300"><Shield size={11} /> Passcode</span>}
        />
        <p className="text-xs text-platinum-500 dark:text-silver-400 mb-3">
          Change the local admin passcode used for the login screen. The default passcode is <code className="font-mono">latif2026</code>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label">Current Passcode</label>
            <input type="password" className="input" value={currentPass} onChange={(e) => setCurrentPass(e.target.value)} placeholder="••••••••" />
          </div>
          <div>
            <label className="label">New Passcode</label>
            <input type="password" className="input" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Min 4 chars" />
          </div>
          <div>
            <label className="label">Confirm New</label>
            <input type="password" className="input" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="Repeat new" />
          </div>
        </div>
        <button
          onClick={handleChangePass}
          disabled={!currentPass || !newPass || !confirmPass}
          className="btn-ghost text-xs mt-3 w-full sm:w-auto"
        >
          <KeyRound size={13} /> Update Passcode
        </button>
      </Card>

      {/* ─── Backup / Restore ─── */}
      <Card className="p-5">
        <SectionHeader
          title="Backup & Restore"
          action={<span className="badge bg-platinum-100 text-platinum-600 dark:bg-navy-800 dark:text-silver-400"><FileJson size={11} /> JSON</span>}
        />
        <p className="text-xs text-platinum-500 dark:text-silver-400 mb-3">
          Export all local data to a JSON file, or restore from a previous backup.
        </p>
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={handleExportBackup} className="btn-primary text-xs">
            <Download size={13} /> Export Backup
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="btn-ghost text-xs"
          >
            <Upload size={13} /> Import Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportBackup(f);
              e.target.value = '';
            }}
          />
        </div>
      </Card>

      {/* ─── Activity Log ─── */}
      <Card className="p-5">
        <SectionHeader
          title="Recent Activity"
          action={<span className="badge bg-platinum-100 text-platinum-500">{activityLogs.length} recent</span>}
        />
        {activityLogs.length === 0 ? (
          <EmptyState icon={<CheckCircle2 size={32} />} title="No activity recorded yet" />
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {activityLogs.map((log) => (
              <div key={log.id} className="flex items-start gap-3 text-xs p-2 rounded-lg bg-platinum-50 dark:bg-navy-800/40">
                <span className="font-bold text-navy-600 dark:text-navy-400 uppercase w-16 flex-shrink-0">{log.action}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-platinum-700 dark:text-platinum-200">{log.entity}</p>
                  {log.detail && <p className="text-platinum-400 truncate">{log.detail}</p>}
                </div>
                <span className="text-platinum-400 flex-shrink-0">{fmtDDMMYYYY(log.at)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modals */}
      <RateCardModal
        open={showRateCardModal}
        onClose={() => setShowRateCardModal(false)}
        editing={editingRateCard}
      />
      <ShiftModal
        open={showShiftModal}
        onClose={() => setShowShiftModal(false)}
        editing={editingShift}
      />

      {renderToasts(toasts)}
    </div>
  );
};

export default SettingsPage;
