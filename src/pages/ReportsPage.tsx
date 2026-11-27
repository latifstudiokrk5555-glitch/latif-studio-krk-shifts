import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  FileDown,
  FileText,
  Download,
  Table,
  Filter,
  Camera,
  Video,
  Banknote,
  Receipt,
  Users,
  Calendar,
  Clock,
} from 'lucide-react';
import { db } from '../db/dexie';
import { todayISO, fmtDDMMYYYY, AssignmentService } from '../types';
import { Card, EmptyState, useToasts, renderToasts } from '../components/ui';

// ─── Report definitions ───
interface ReportDef {
  key: string;
  title: string;
  icon: React.ReactNode;
  desc: string;
  // which dataset to build rows from
  kind: 'shifts' | 'services' | 'earnings' | 'payments';
  serviceFilter?: 'photography' | 'videography';
  cameraFilter?: (s: AssignmentService) => boolean;
}

const REPORTS: ReportDef[] = [
  { key: 'daily', title: 'Daily Shift Report', icon: <Calendar size={16} />, desc: 'All shifts on the selected date', kind: 'shifts' },
  { key: 'monthly', title: 'Monthly Shift Report', icon: <Clock size={16} />, desc: 'All shifts in the selected month', kind: 'shifts' },
  { key: 'employee', title: 'Employee-Wise Report', icon: <Users size={16} />, desc: 'Shifts and earnings per employee', kind: 'services' },
  { key: 'photo', title: 'Photography Report', icon: <Camera size={16} />, desc: 'All photography services', kind: 'services', serviceFilter: 'photography' },
  { key: 'video', title: 'Videography Report', icon: <Video size={16} />, desc: 'All videography services', kind: 'services', serviceFilter: 'videography' },
  { key: 'canon', title: 'Canon 6D II Report', icon: <Camera size={16} />, desc: 'Canon 6D Mark II shoots', kind: 'services', cameraFilter: (s) => s.camera_key.startsWith('canon_6d2') },
  { key: 'sony', title: 'Sony A7 III Report', icon: <Camera size={16} />, desc: 'Sony A7 III shoots', kind: 'services', cameraFilter: (s) => s.camera_key === 'sony_a73_photo' },
  { key: 'sonygimbal', title: 'Sony A7 III + Gimbal Report', icon: <Camera size={16} />, desc: 'Sony A7 III + Gimbal video shoots', kind: 'services', cameraFilter: (s) => s.camera_key === 'sony_a73_gimbal_video' },
  { key: 'earnings', title: 'Monthly Earnings Report', icon: <Banknote size={16} />, desc: 'Earnings by employee and camera', kind: 'earnings' },
  { key: 'payments', title: 'Payment History Report', icon: <Receipt size={16} />, desc: 'All employee payments', kind: 'payments' },
];

interface FilterState {
  start: string;
  end: string;
  employee: string; // 'all' or id
  service: 'all' | 'photography' | 'videography';
  camera: 'all' | string; // camera_key
  shift: 'all' | string; // shift category
}

const defaultFilters = (): FilterState => ({
  start: todayISO().slice(0, 8) + '01',
  end: todayISO(),
  employee: 'all',
  service: 'all',
  camera: 'all',
  shift: 'all',
});

// Branding block (LATIF STUDIO KRK)
const BRAND = {
  name: 'LATIF STUDIO KRK',
  category: 'Photography & Videography Services',
  location: 'Kot Radha Kishen, Pakistan',
  owner: 'Muhammad Latif',
  manager: 'Faheem Latif',
  currency: 'PKR',
};

const ReportsPage: React.FC = () => {
  const { toasts, toast } = useToasts();
  const [selected, setSelected] = useState<ReportDef>(REPORTS[0]);
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [showFilters, setShowFilters] = useState(true);

  const data = useLiveQuery(async () => {
    const [employees, shifts, assignments, ae, asrv, payments] = await Promise.all([
      db.employees.filter((e) => !e.deleted).toArray(),
      db.shifts.filter((s) => !s.deleted).toArray(),
      db.assignments.filter((a) => !a.deleted).toArray(),
      db.assignment_employees.toArray(),
      db.assignment_services.toArray(),
      db.employee_payments.filter((p) => !p.deleted).toArray(),
    ]);
    return { employees, shifts, assignments, ae, asrv, payments };
  }, []);

  const employees = data?.employees || [];
  const shifts = data?.shifts || [];
  const assignments = data?.assignments || [];
  const asrv = data?.asrv || [];
  const payments = data?.payments || [];

  const empById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const shiftById = useMemo(() => new Map(shifts.map((s) => [s.id, s])), [shifts]);
  const cameraOptions = useMemo(
    () => Array.from(new Set(asrv.map((s) => s.camera_key))).sort(),
    [asrv]
  );

  // Filtered services
  const filteredServices = useMemo(() => {
    return asrv.filter((s) => {
      const a = assignments.find((x) => x.id === s.assignment_id);
      if (!a) return false;
      if (a.duty_date < filters.start || a.duty_date > filters.end) return false;
      if (filters.employee !== 'all' && s.employee_id !== filters.employee) return false;
      if (filters.service !== 'all' && s.service_type !== filters.service) return false;
      if (filters.camera !== 'all' && s.camera_key !== filters.camera) return false;
      if (filters.shift !== 'all') {
        const sh = a.shift_id ? shiftById.get(a.shift_id) : undefined;
        if (!sh || sh.category !== filters.shift) return false;
      }
      if (selected.kind === 'services') {
        if (selected.serviceFilter && s.service_type !== selected.serviceFilter) return false;
        if (selected.cameraFilter && !selected.cameraFilter(s)) return false;
      }
      return true;
    });
  }, [asrv, assignments, filters, selected, shiftById]);

  const filteredAssignments = useMemo(() => {
    const svcAssignmentIds = new Set(filteredServices.map((s) => s.assignment_id));
    return assignments.filter((a) => {
      if (a.duty_date < filters.start || a.duty_date > filters.end) return false;
      if (filters.employee !== 'all') {
        const hasEmp = filteredServices.some((s) => s.assignment_id === a.id && s.employee_id === filters.employee);
        if (!hasEmp) return false;
      }
      if (filters.shift !== 'all') {
        const sh = a.shift_id ? shiftById.get(a.shift_id) : undefined;
        if (!sh || sh.category !== filters.shift) return false;
      }
      if (selected.kind !== 'shifts' && selected.kind !== 'earnings') {
        // for service-based reports, only assignments with matching services
        if (!svcAssignmentIds.has(a.id)) return false;
      }
      return true;
    });
  }, [assignments, filteredServices, filters, selected, shiftById]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (p.payment_date < filters.start || p.payment_date > filters.end) return false;
      if (filters.employee !== 'all' && p.employee_id !== filters.employee) return false;
      return true;
    });
  }, [payments, filters]);

  // Build report rows
  interface ReportRow {
    columns: string[];
    rows: string[][];
    footer?: [string, string][];
  }

  const buildReport = (): ReportRow => {
    const shiftLabel = (id: string | null) => {
      const sh = id ? shiftById.get(id) : undefined;
      return sh ? `${sh.label} (${sh.start_time}–${sh.end_time})` : '—';
    };

    switch (selected.kind) {
      case 'shifts': {
        const cols = ['Date', 'Event', 'Client', 'Shift', 'Employees', 'Services', 'Status', 'Value (PKR)'];
        const rows = filteredAssignments
          .sort((a, b) => (a.duty_date > b.duty_date ? -1 : 1))
          .map((a) => {
            const names = filteredServices
              .filter((s) => s.assignment_id === a.id)
              .map((s) => empById.get(s.employee_id)?.full_name)
              .filter(Boolean)
              .join(', ');
            const svcs = new Set(filteredServices.filter((s) => s.assignment_id === a.id).map((s) => s.service_type));
            const svcText = Array.from(svcs).join(' + ') || '—';
            return [
              fmtDDMMYYYY(a.duty_date),
              a.event_name || '—',
              a.client_name || '—',
              shiftLabel(a.shift_id),
              names || 'Unassigned',
              svcText,
              a.status,
              String(a.total_value),
            ];
          });
        const total = filteredAssignments.reduce((s, a) => s + a.total_value, 0);
        return { columns: cols, rows, footer: [['TOTAL', total.toLocaleString('en-PK')]] };
      }
      case 'services':
      case 'earnings': {
        const cols = [
          'Date',
          'Employee',
          'Service',
          'Camera',
          'Agreed Rate (PKR)',
          'Suggested Range (PKR)',
        ];
        const rows = filteredServices
          .slice()
          .sort((a, b) => {
            const da = assignments.find((x) => x.id === a.assignment_id)?.duty_date || '';
            const db_ = assignments.find((x) => x.id === b.assignment_id)?.duty_date || '';
            if (da !== db_) return da > db_ ? -1 : 1;
            const ea = empById.get(a.employee_id)?.full_name || '';
            const eb = empById.get(b.employee_id)?.full_name || '';
            return ea.localeCompare(eb);
          })
          .map((s) => {
            const a = assignments.find((x) => x.id === s.assignment_id);
            return [
              fmtDDMMYYYY(a?.duty_date || ''),
              empById.get(s.employee_id)?.full_name || 'Unknown',
              s.service_type === 'photography' ? 'Photography' : 'Videography',
              s.camera_label,
              String(s.agreed_rate),
              `${s.suggested_min}–${s.suggested_max}`,
            ];
          });
        const total = filteredServices.reduce((s, x) => s + x.agreed_rate, 0);
        return { columns: cols, rows, footer: [['TOTAL', total.toLocaleString('en-PK')]] };
      }
      case 'payments': {
        const cols = ['Payment Date', 'Employee', 'Amount (PKR)', 'Status', 'Notes'];
        const rows = filteredPayments
          .slice()
          .sort((a, b) => (a.payment_date > b.payment_date ? -1 : 1))
          .map((p) => [
            fmtDDMMYYYY(p.payment_date),
            empById.get(p.employee_id)?.full_name || 'Unknown',
            String(p.amount),
            p.status.replace('_', ' '),
            p.notes || '—',
          ]);
        const total = filteredPayments.reduce((s, p) => s + p.amount, 0);
        return { columns: cols, rows, footer: [['TOTAL', total.toLocaleString('en-PK')]] };
      }
      default:
        return { columns: ['—'], rows: [] };
    }
  };

  const rangeLabel = `${fmtDDMMYYYY(filters.start)} → ${fmtDDMMYYYY(filters.end)}`;

  // ─── CSV export ───
  const exportCSV = () => {
    const { columns, rows, footer } = buildReport();
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      [columns.map(escape).join(', ')],
      ...rows.map((r) => r.map(escape).join(', ')),
      ...(footer ? [footer.map((f) => escape(f[0]) + ', ' + escape(f[1])).join('\n').split('\n')] : []),
    ];
    const csv = lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selected.key}_report_${fmtDDMMYYYY(filters.start).replace(/-/g, '_')}_to_${fmtDDMMYYYY(filters.end).replace(/-/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast('CSV report downloaded', 'success');
  };

  // ─── PDF export (with LSK branding) ───
  const exportPDF = () => {
    const { columns, rows, footer } = buildReport();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt' });
    const pageW = doc.internal.pageSize.getWidth();

    // Branding header
    doc.setFillColor(18, 34, 74);
    doc.rect(0, 0, pageW, 64, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(BRAND.name, 32, 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(199, 210, 254);
    doc.text(`${BRAND.category}  •  ${BRAND.location}`, 32, 40);
    doc.text(`Owner: ${BRAND.owner}   |   Manager: ${BRAND.manager}`, 32, 52);

    // Report title + meta
    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(selected.title, 32, 88);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Period: ${rangeLabel}   |   Generated: ${fmtDDMMYYYY(todayISO())}   |   Currency: ${BRAND.currency} (PKR)`,
      32,
      104
    );

    autoTable(doc, {
      startY: 116,
      head: [columns],
      body: rows.length ? rows : [['No records in the selected period']].map((r) => (r.length === 1 && r[0].startsWith('No records') ? r : r)),
      foot: footer ?? undefined,
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [18, 34, 74], textColor: 255, halign: 'left' },
      footStyles: { fillColor: [228, 231, 239], textColor: [18, 34, 74], fontSize: 8.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 32, right: 32 },
      didDrawPage: () => {
        const pageH = doc.internal.pageSize.getHeight();
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `${BRAND.name} — Internal Report  •  Page ${doc.getCurrentPageInfo().pageNumber}`,
          32,
          pageH - 16
        );
      },
    });

    doc.save(`${selected.key}_report_${fmtDDMMYYYY(filters.start).replace(/-/g, '_')}_to_${fmtDDMMYYYY(filters.end).replace(/-/g, '_')}.pdf`);
    toast('PDF report downloaded', 'success');
  };

  const preview = buildReport();

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-platinum-900 dark:text-white tracking-tight">
            Reports
          </h1>
          <p className="text-sm text-platinum-500 dark:text-silver-400">
            {REPORTS.length} report types · PDF & CSV export
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportCSV} className="btn-ghost">
            <Download size={15} /> CSV
          </button>
          <button onClick={exportPDF} className="btn-primary">
            <FileDown size={15} /> Download PDF
          </button>
        </div>
      </div>

      {/* Report type selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {REPORTS.map((r) => (
          <button
            key={r.key}
            onClick={() => setSelected(r)}
            className={`card p-3 flex flex-col items-start gap-1.5 text-left transition ${
              selected.key === r.key
                ? 'ring-2 ring-navy-500 dark:ring-navy-400'
                : 'card-hover'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                selected.key === r.key
                  ? 'bg-navy-700 text-white'
                  : 'bg-platinum-100 dark:bg-navy-800 text-platinum-500 dark:text-silver-400'
              }`}
            >
              {r.icon}
            </div>
            <span className="text-xs font-bold text-platinum-800 dark:text-platinum-100 leading-tight">
              {r.title}
            </span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <button
          onClick={() => setShowFilters((s) => !s)}
          className="flex items-center gap-2 text-xs font-bold text-platinum-600 dark:text-silver-300 w-full"
        >
          <Filter size={14} /> Filters
          <span className="ml-auto text-[10px] text-platinum-400">{showFilters ? 'Hide' : 'Show'}</span>
        </button>
        {showFilters && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-3">
            <div>
              <label className="label">From</label>
              <input
                type="date"
                className="input"
                value={filters.start}
                onChange={(e) => e.target.value && setFilters({ ...filters, start: e.target.value })}
              />
            </div>
            <div>
              <label className="label">To</label>
              <input
                type="date"
                className="input"
                value={filters.end}
                onChange={(e) => e.target.value && setFilters({ ...filters, end: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Employee</label>
              <select
                className="input"
                value={filters.employee}
                onChange={(e) => setFilters({ ...filters, employee: e.target.value })}
              >
                <option value="all">All employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Service</label>
              <select
                className="input"
                value={filters.service}
                onChange={(e) => setFilters({ ...filters, service: e.target.value as FilterState['service'] })}
              >
                <option value="all">All services</option>
                <option value="photography">Photography</option>
                <option value="videography">Videography</option>
              </select>
            </div>
            <div>
              <label className="label">Camera</label>
              <select
                className="input"
                value={filters.camera}
                onChange={(e) => setFilters({ ...filters, camera: e.target.value })}
              >
                <option value="all">All cameras</option>
                {cameraOptions.map((c) => (
                  <option key={c} value={c}>
                    {asrv.find((s) => s.camera_key === c)?.camera_label || c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Shift</label>
              <select
                className="input"
                value={filters.shift}
                onChange={(e) => setFilters({ ...filters, shift: e.target.value })}
              >
                <option value="all">All shifts</option>
                <option value="morning">Morning</option>
                <option value="evening">Evening</option>
                <option value="night">Night</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>
        )}
      </Card>

      {/* Preview */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-platinum-100 dark:border-navy-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-navy-700 text-white flex items-center justify-center flex-shrink-0">
                {selected.icon}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-platinum-900 dark:text-white truncate">{selected.title}</p>
                <p className="text-[11px] text-platinum-400">
                  {rangeLabel} · {preview.rows.length} records
                </p>
              </div>
            </div>
            <span className="badge bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-navy-300 flex-shrink-0">
              <FileText size={11} /> {selected.desc}
            </span>
          </div>
        </div>

        {preview.rows.length === 0 ? (
          <EmptyState
            icon={<Table size={32} />}
            title="No records for this report"
            sub="Try widening the date range or clearing filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-platinum-50 dark:bg-navy-800/60 text-left">
                  {preview.columns.map((c, i) => (
                    <th key={i} className="px-3 py-2.5 font-bold text-platinum-500 dark:text-silver-400 uppercase tracking-wider text-[10px] whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r, ri) => (
                  <tr key={ri} className={ri % 2 ? 'bg-platinum-50/50 dark:bg-navy-900/30' : ''}>
                    {r.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 text-platinum-700 dark:text-platinum-200 whitespace-nowrap">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {preview.footer && (
                <tfoot>
                  <tr className="bg-navy-50 dark:bg-navy-800 font-extrabold text-navy-700 dark:text-navy-300">
                    <td className="px-3 py-2.5">{preview.footer[0][0]}</td>
                    <td className="px-3 py-2.5" colSpan={preview.columns.length - 1}>
                      {preview.footer[0][1]}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </Card>

      {renderToasts(toasts)}
    </div>
  );
};

export default ReportsPage;
