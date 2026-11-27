import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Banknote,
  Camera,
  Video,
  Wallet,
  Plus,
  CircleDollarSign,
  CheckCircle2,
  Clock,
  Calendar,
} from 'lucide-react';
import { db } from '../db/dexie';
import { savePayment } from '../services/api';
import { pkr, todayISO, fmtDDMMYYYY, PaymentStatus } from '../types';
import { Card, SectionHeader, EmptyState, Modal, useToasts, renderToasts } from '../components/ui';

type Period = 'daily' | 'weekly' | 'monthly' | 'custom';

const EarningsPage: React.FC = () => {
  const { toasts } = useToasts();
  const [period, setPeriod] = useState<Period>('monthly');
  const [customStart, setCustomStart] = useState(todayISO().slice(0, 8) + '01');
  const [customEnd, setCustomEnd] = useState(todayISO());
  const [showPayment, setShowPayment] = useState(false);

  const data = useLiveQuery(async () => {
    const [employees, asrv, payments] = await Promise.all([
      db.employees.filter((e) => !e.deleted).toArray(),
      db.assignment_services.toArray(),
      db.employee_payments.filter((p) => !p.deleted).toArray(),
    ]);
    const assignments = await db.assignments.filter((a) => !a.deleted).toArray();
    const asrvById = new Map<string, string>();
    assignments.forEach((a) => asrvById.set(a.id, a.duty_date));

    const inRange = (dutyDate: string) => {
      if (period === 'daily') return dutyDate === todayISO();
      if (period === 'weekly') {
        const today = new Date();
        const day = (today.getDay() + 6) % 7;
        const start = new Date(today);
        start.setDate(today.getDate() - day);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        const pad = (n: number) => String(n).padStart(2, '0');
        return dutyDate >= `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}` &&
          dutyDate <= `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
      }
      if (period === 'monthly') {
        const m = todayISO().slice(0, 7);
        return dutyDate.startsWith(m);
      }
      return dutyDate >= customStart && dutyDate <= customEnd;
    };

    const filtered = asrv.filter((s) => {
      const date = asrvById.get(s.assignment_id);
      return date ? inRange(date) : false;
    });

    const photoTotal = filtered.filter((s) => s.service_type === 'photography').reduce((x, s) => x + s.agreed_rate, 0);
    const videoTotal = filtered.filter((s) => s.service_type === 'videography').reduce((x, s) => x + s.agreed_rate, 0);

    const byEmployee = new Map<string, number>();
    filtered.forEach((s) => {
      byEmployee.set(s.employee_id, (byEmployee.get(s.employee_id) || 0) + s.agreed_rate);
    });
    const empEarnings = employees
      .map((e) => ({ name: e.full_name, role: e.job_role, total: byEmployee.get(e.id) || 0 }))
      .filter((e) => e.total > 0)
      .sort((a, b) => b.total - a.total);

    const byCamera = new Map<string, { total: number; count: number }>();
    filtered.forEach((s) => {
      const c = byCamera.get(s.camera_label) || { total: 0, count: 0 };
      c.total += s.agreed_rate;
      c.count += 1;
      byCamera.set(s.camera_label, c);
    });

    const pending = payments.filter((p) => p.status !== 'paid');
    const totalPayments = payments.reduce((s, p) => s + p.amount, 0);

    const dailyMap = new Map<string, number>();
    filtered.forEach((s) => {
      const d = asrvById.get(s.assignment_id);
      if (d) dailyMap.set(d, (dailyMap.get(d) || 0) + s.agreed_rate);
    });
    const daily = Array.from(dailyMap.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .slice(0, 14);

    return {
      photoTotal,
      videoTotal,
      combined: photoTotal + videoTotal,
      empEarnings,
      byCamera: Array.from(byCamera.entries()).map(([label, v]) => ({ label, ...v })).sort((a, b) => b.total - a.total),
      daily,
      pending,
      totalPayments,
      empById: new Map(employees.map((e) => [e.id, e])),
    };
  }, [period, customStart, customEnd]);

  const periodLabel = useMemo(() => {
    const labels: Record<Period, string> = {
      daily: `Today (${fmtDDMMYYYY(todayISO())})`,
      weekly: 'This week',
      monthly: todayISO().slice(0, 4) + '-' + todayISO().slice(5, 7) + ' (month)',
      custom: `${fmtDDMMYYYY(customStart)} → ${fmtDDMMYYYY(customEnd)}`,
    };
    return labels[period];
  }, [period, customStart, customEnd]);

  if (!data) return <EmptyState title="Calculating earnings…" />;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-platinum-900 dark:text-white tracking-tight">
            Earnings
          </h1>
          <p className="text-sm text-platinum-500 dark:text-silver-400">{periodLabel}</p>
        </div>
        <button onClick={() => setShowPayment(true)} className="btn-primary">
          <Plus size={15} /> Record Payment
        </button>
      </div>

      {/* Period selector */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['daily', 'weekly', 'monthly', 'custom'] as Period[]).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize transition ${
              period === p
                ? 'bg-navy-700 text-white shadow-card'
                : 'bg-platinum-100 dark:bg-navy-800 text-platinum-500 dark:text-silver-400'
            }`}
          >
            {p}
          </button>
        ))}
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              className="input w-auto py-1.5 text-xs"
              value={customStart}
              onChange={(e) => e.target.value && setCustomStart(e.target.value)}
            />
            <span className="text-xs text-platinum-400">to</span>
            <input
              type="date"
              className="input w-auto py-1.5 text-xs"
              value={customEnd}
              onChange={(e) => e.target.value && setCustomEnd(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-photo-500 mb-2">
            <Camera size={16} />
            <p className="text-[11px] font-bold uppercase tracking-wider text-platinum-500 dark:text-silver-400">Photography</p>
          </div>
          <p className="text-2xl font-extrabold text-platinum-900 dark:text-white">{pkr(data.photoTotal)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-video-500 mb-2">
            <Video size={16} />
            <p className="text-[11px] font-bold uppercase tracking-wider text-platinum-500 dark:text-silver-400">Videography</p>
          </div>
          <p className="text-2xl font-extrabold text-platinum-900 dark:text-white">{pkr(data.videoTotal)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-emerald-500 mb-2">
            <Banknote size={16} />
            <p className="text-[11px] font-bold uppercase tracking-wider text-platinum-500 dark:text-silver-400">Combined</p>
          </div>
          <p className="text-2xl font-extrabold text-platinum-900 dark:text-white">{pkr(data.combined)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-amber-500 mb-2">
            <CircleDollarSign size={16} />
            <p className="text-[11px] font-bold uppercase tracking-wider text-platinum-500 dark:text-silver-400">Outstanding</p>
          </div>
          <p className="text-2xl font-extrabold text-platinum-900 dark:text-white">
            {pkr(data.pending.reduce((s, p) => s + p.amount, 0))}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Employee-wise */}
        <Card className="p-5">
          <SectionHeader title="Employee-Wise Earnings" />
          {data.empEarnings.length === 0 ? (
            <EmptyState icon={<Wallet size={32} />} title="No earnings in this period" />
          ) : (
            <div className="space-y-3">
              {data.empEarnings.map((e) => (
                <div key={e.name} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-bold text-platinum-800 dark:text-platinum-100">{e.name}</p>
                    <p className="text-[10px] text-platinum-400">{e.role}</p>
                  </div>
                  <span className="font-extrabold text-navy-700 dark:text-navy-300">{pkr(e.total)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Camera-wise */}
        <Card className="p-5">
          <SectionHeader title="Camera-Wise Earnings" />
          {data.byCamera.length === 0 ? (
            <EmptyState icon={<Camera size={32} />} title="No camera activity in this period" />
          ) : (
            <div className="space-y-3">
              {data.byCamera.map((c) => {
                const max = Math.max(...data.byCamera.map((x) => x.total));
                return (
                  <div key={c.label}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-platinum-600 dark:text-silver-300">{c.label}</span>
                      <span className="text-xs font-bold text-navy-700 dark:text-navy-300">
                        {pkr(c.total)} · {c.count}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-platinum-100 dark:bg-navy-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-navy-500 to-photo-500"
                        style={{ width: `${(c.total / Math.max(max, 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Daily earnings */}
        <Card className="p-5">
          <SectionHeader title="Daily Earnings" />
          {data.daily.length === 0 ? (
            <EmptyState icon={<Calendar size={32} />} title="No daily data in this period" />
          ) : (
            <div className="flex items-end gap-1.5 h-40">
              {data.daily.map(([date, total]) => {
                const max = Math.max(...data.daily.map((x) => x[1]));
                return (
                  <div key={date} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[9px] font-bold text-platinum-500 dark:text-silver-400">
                      {total ? pkr(total) : ''}
                    </span>
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-navy-600 to-navy-400"
                      style={{ height: `${Math.max((total / Math.max(max, 1)) * 140, 4)}px` }}
                      title={`${fmtDDMMYYYY(date)}: ${pkr(total)}`}
                    />
                    <span className="text-[9px] text-platinum-400">{fmtDDMMYYYY(date).slice(0, 5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Pending payments */}
        <Card className="p-5">
          <SectionHeader
            title="Pending Payments"
            action={
              data.pending.length > 0 ? (
                <span className="badge bg-amber-100 text-amber-700">
                  <Clock size={11} /> {data.pending.length} open
                </span>
              ) : (
                <span className="badge bg-emerald-100 text-emerald-700">
                  <CheckCircle2 size={11} /> All settled
                </span>
              )
            }
          />
          {data.pending.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={32} />}
              title="No outstanding payments"
              sub="All recorded payments have been settled."
            />
          ) : (
            <div className="space-y-2">
              {data.pending.map((p) => {
                const empName = data.empById.get(p.employee_id)?.full_name;
                return (
                  <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-amber-50/60 dark:bg-amber-900/15 border border-amber-100 dark:border-amber-900/30">
                    <div className="text-sm">
                      <p className="font-bold text-platinum-800 dark:text-platinum-100">
                        {p.status === 'partially_paid' ? 'Partially Paid' : 'Pending'}
                        {empName ? <span className="font-semibold text-platinum-500 dark:text-silver-400"> · {empName}</span> : null}
                      </p>
                      <p className="text-[11px] text-platinum-400">{fmtDDMMYYYY(p.payment_date)} {p.notes ? `· ${p.notes}` : ''}</p>
                    </div>
                    <span className="font-extrabold text-amber-600 dark:text-amber-400">{pkr(p.amount)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <PaymentModal open={showPayment} onClose={() => setShowPayment(false)} />
      {renderToasts(toasts)}
    </div>
  );
};

const PaymentModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { toasts, toast } = useToasts();
  const [form, setForm] = useState({
    employee_id: '',
    amount: 0,
    status: 'paid' as PaymentStatus,
    payment_date: todayISO(),
    notes: '',
  });
  const employees = useLiveQuery(() => db.employees.filter((e) => !e.deleted).toArray(), []) || [];
  const [loading, setLoading] = useState(false);

  const save = async () => {
    if (!form.employee_id) {
      toast('Select an employee.', 'error');
      return;
    }
    if (!form.amount) {
      toast('Enter a payment amount.', 'error');
      return;
    }
    setLoading(true);
    await savePayment({
      employee_id: form.employee_id,
      amount: form.amount,
      status: form.status,
      payment_date: form.payment_date,
      notes: form.notes.trim() || undefined,
    });
    setLoading(false);
    toast('Payment recorded', 'success');
    onClose();
    setForm({ employee_id: '', amount: 0, status: 'paid', payment_date: todayISO(), notes: '' });
  };

  return (
    <Modal open={open} onClose={onClose} title="Record Employee Payment">
      <div className="space-y-3">
        <div>
          <label className="label">Employee</label>
          <select
            className="input"
            value={form.employee_id}
            onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
          >
            <option value="">Select employee…</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.full_name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Amount (PKR)</label>
            <input
              type="number"
              className="input"
              min={0}
              value={form.amount || ''}
              onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="label">Payment Date</label>
            <input
              type="date"
              className="input"
              value={form.payment_date}
              onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as PaymentStatus })}
            >
              <option value="pending">Pending</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div>
            <label className="label">Notes</label>
            <input
              className="input"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional"
            />
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <button onClick={onClose} className="btn-ghost flex-1">
            Cancel
          </button>
          <button onClick={save} disabled={loading} className="btn-primary flex-1">
            <Wallet size={14} /> {loading ? 'Saving…' : 'Record Payment'}
          </button>
        </div>
      </div>
      {renderToasts(toasts)}
    </Modal>
  );
};

export default EarningsPage;
