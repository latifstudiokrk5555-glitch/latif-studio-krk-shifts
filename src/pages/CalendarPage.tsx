import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Camera,
  Video,
  Clock,
  User,
  Search,
} from 'lucide-react';
import { db } from '../db/dexie';
import { Assignment, pkr, fmtDDMMYYYY, todayISO } from '../types';
import { Card, EmptyState } from '../components/ui';

type View = 'month' | 'week' | 'day';

const CalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [searchEmployee, setSearchEmployee] = useState('');

  const data = useLiveQuery(async () => {
    const [employees, shifts, assignments, ae] = await Promise.all([
      db.employees.filter((e) => !e.deleted).toArray(),
      db.shifts.filter((s) => !s.deleted).toArray(),
      db.assignments.filter((a) => !a.deleted).toArray(),
      db.assignment_employees.toArray(),
    ]);
    const asrv = await db.assignment_services.toArray();
    const servicesByAssignment = new Map<string, typeof asrv>();
    asrv.forEach((s) => {
      const arr = servicesByAssignment.get(s.assignment_id) || [];
      arr.push(s);
      servicesByAssignment.set(s.assignment_id, arr);
    });
    return { employees, shifts, assignments, ae, servicesByAssignment };
  }, []);

  if (!data) return <EmptyState title="Loading calendar…" />;

  const { employees, shifts, assignments, ae, servicesByAssignment } = data;

  const empById = new Map(employees.map((e) => [e.id, e]));
  const shiftById = new Map(shifts.map((s) => [s.id, s]));

  const assignmentsByDate = useMemo(() => {
    const map = new Map<string, Assignment[]>();
    assignments
      .filter((a) => !a.deleted)
      .forEach((a) => {
        const arr = map.get(a.duty_date) || [];
        arr.push(a);
        map.set(a.duty_date, arr);
      });
    return map;
  }, [assignments]);

  const visibleAssignments = (dutyDate: string): Assignment[] => {
    let list = assignmentsByDate.get(dutyDate) || [];
    if (searchEmployee.trim()) {
      const q = searchEmployee.toLowerCase();
      list = list.filter((a) => {
        const names = ae
          .filter((x) => x.assignment_id === a.id)
          .map((x) => empById.get(x.employee_id)?.full_name.toLowerCase() || '');
        return names.some((n) => n.includes(q));
      });
    }
    return list;
  };

  const dateKey = (d: Date): string => d.toISOString().slice(0, 10);

  const isToday = (d: Date) => dateKey(d) === todayISO();

  const monthDays = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const firstDay = new Date(y, m, 1);
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday-first
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(y, m, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = new Date(cursor);
    const day = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - day);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const shiftLabel = (a: Assignment): { label: string; color: string } => {
    const s = a.shift_id ? shiftById.get(a.shift_id) : undefined;
    if (s) return { label: s.label, color: s.color };
    return { label: 'Custom', color: '#64748b' };
  };

  const AssignmentChip: React.FC<{ a: Assignment; compact?: boolean }> = ({ a, compact }) => {
    const services = servicesByAssignment.get(a.id) || [];
    const names = ae
      .filter((x) => x.assignment_id === a.id)
      .map((x) => empById.get(x.employee_id)?.full_name)
      .filter(Boolean)
      .join(', ');
    const s = shiftLabel(a);
    const hasPhoto = services.some((x) => x.service_type === 'photography');
    const hasVideo = services.some((x) => x.service_type === 'videography');
    return (
      <button
        onClick={() => navigate(`/assignments?edit=${a.id}`)}
        className="w-full text-left rounded-lg px-2 py-1.5 mb-1 text-[11px] font-semibold text-white shadow-sm hover:brightness-110 transition"
        style={{ background: s.color }}
      >
        <div className="flex items-center gap-1">
          {hasPhoto && <Camera size={10} />}
          {hasVideo && <Video size={10} />}
          <span className="truncate flex-1">{a.event_name || s.label}</span>
          <span className="opacity-80">{pkr(a.total_value)}</span>
        </div>
        {!compact && (
          <div className="text-[10px] opacity-90 truncate mt-0.5">
            <User size={9} className="inline mr-0.5" />
            {names || 'Unassigned'}
          </div>
        )}
      </button>
    );
  };

  const monthNav = (delta: number) => {
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  };
  const weekNav = (delta: number) => {
    setCursor((c) => {
      const n = new Date(c);
      n.setDate(n.getDate() + delta * 7);
      return n;
    });
  };

  const title =
    view === 'month'
      ? cursor.toLocaleString('en-US', { month: 'long', year: 'numeric' })
      : view === 'week'
        ? `Week of ${fmtDDMMYYYY(dateKey(weekDays[0]))}`
        : fmtDDMMYYYY(selectedDate);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-platinum-900 dark:text-white tracking-tight">
            Shift Calendar
          </h1>
          <p className="text-sm text-platinum-500 dark:text-silver-400">{title}</p>
        </div>
        <button onClick={() => navigate('/assignments')} className="btn-primary">
          <Plus size={15} /> New Assignment
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 bg-platinum-100 dark:bg-navy-800 rounded-xl p-1">
          {(['month', 'week', 'day'] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize transition ${
                view === v
                  ? 'bg-white dark:bg-navy-700 text-navy-700 dark:text-white shadow-sm'
                  : 'text-platinum-500 dark:text-silver-400'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-1 max-w-xs">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-platinum-400" />
            <input
              className="input pl-9 py-2 text-xs"
              placeholder="Filter by employee…"
              value={searchEmployee}
              onChange={(e) => setSearchEmployee(e.target.value)}
            />
          </div>
        </div>
      </div>

      {view === 'month' && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-platinum-200 dark:border-navy-800">
            <button onClick={() => monthNav(-1)} className="btn-ghost px-3">
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => {
                setCursor(new Date());
                setSelectedDate(todayISO());
              }}
              className="text-xs font-bold text-platinum-500 dark:text-silver-400 hover:text-navy-600"
            >
              Today
            </button>
            <button onClick={() => monthNav(1)} className="btn-ghost px-3">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[10px] font-bold uppercase tracking-wider text-platinum-400 dark:text-silver-500 py-2 border-b border-platinum-100 dark:border-navy-800">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((d, i) => {
              const dk = d ? dateKey(d) : '';
              const list = d ? visibleAssignments(dk) : [];
              return (
                <div
                  key={i}
                  onClick={() => {
                    if (d) {
                      setSelectedDate(dk);
                      setView('day');
                    }
                  }}
                  className={`min-h-[88px] sm:min-h-[100px] border border-platinum-100 dark:border-navy-800/60 p-1.5 cursor-pointer transition hover:bg-platinum-50 dark:hover:bg-navy-800/40 ${
                    d && isToday(d) ? 'bg-navy-50 dark:bg-navy-800/60' : ''
                  }`}
                >
                  {d && (
                    <div
                      className={`text-xs font-bold mb-1 ${
                        isToday(d) ? 'text-navy-700 dark:text-navy-300' : 'text-platinum-500 dark:text-silver-400'
                      }`}
                    >
                      {d.getDate()}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {list.slice(0, 3).map((a) => (
                      <AssignmentChip key={a.id} a={a} compact />
                    ))}
                    {list.length > 3 && (
                      <p className="text-[10px] font-bold text-platinum-400 px-1">
                        +{list.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {view === 'week' && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => weekNav(-1)} className="btn-ghost px-3">
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCursor(new Date())}
              className="text-xs font-bold text-platinum-500 dark:text-silver-400 hover:text-navy-600"
            >
              This week
            </button>
            <button onClick={() => weekNav(1)} className="btn-ghost px-3">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="space-y-2">
            {weekDays.map((d) => {
              const dk = dateKey(d);
              const list = visibleAssignments(dk);
              return (
                <Card key={dk} className={`p-4 ${isToday(d) ? 'ring-2 ring-navy-400' : ''}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-platinum-800 dark:text-white">
                        {d.toLocaleDateString('en-US', { weekday: 'short' })}
                      </span>
                      <span className="text-xs text-platinum-400">{fmtDDMMYYYY(dk)}</span>
                    </div>
                    <span className="text-[11px] font-bold text-navy-600 dark:text-navy-300">
                      {list.length} assignment{list.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {list.map((a) => (
                      <AssignmentChip key={a.id} a={a} />
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {view === 'day' && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => {
                const d = new Date(selectedDate);
                d.setDate(d.getDate() - 1);
                setSelectedDate(dateKey(d));
              }}
              className="btn-ghost px-3"
            >
              <ChevronLeft size={16} />
            </button>
            <input
              type="date"
              className="input w-auto py-1.5 text-xs font-bold"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            />
            <button
              onClick={() => {
                const d = new Date(selectedDate);
                d.setDate(d.getDate() + 1);
                setSelectedDate(dateKey(d));
              }}
              className="btn-ghost px-3"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          {(() => {
            const list = visibleAssignments(selectedDate);
            if (list.length === 0) {
              return (
                <EmptyState
                  icon={<Clock size={32} />}
                  title="No assignments this day"
                  sub="Tap “New Assignment” to schedule a shoot."
                />
              );
            }
            return (
              <div className="space-y-2">
                {list.map((a) => (
                  <AssignmentChip key={a.id} a={a} />
                ))}
              </div>
            );
          })()}
        </div>
      )}

      <Card className="p-4">
        <p className="label mb-2">Shift Legend</p>
        <div className="flex flex-wrap gap-3">
          {shifts.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ background: s.color }} />
              <span className="text-xs font-semibold text-platinum-600 dark:text-silver-300">
                {s.label} ({s.start_time}–{s.end_time})
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default CalendarPage;
