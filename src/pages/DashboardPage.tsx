import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Users,
  UserCheck,
  CalendarClock,
  Calendar,
  Camera,
  Banknote,
  Plus,
  FileBarChart2,
  ClipboardList,
  TrendingUp,
  CircleDollarSign,
  UserPlus,
} from 'lucide-react';
import { db } from '../db/dexie';
import { pkr, todayISO, fmtDDMMYYYY } from '../types';
import { Card, StatCard, SectionHeader, EmptyState } from '../components/ui';

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const today = todayISO();
  const monthStart = today.slice(0, 8);
  const monthEnd = today.slice(0, 8) + '31';

  const data = useLiveQuery(async () => {
    const [employees, shifts, assignments, ae, asrv, payments] = await Promise.all([
      db.employees.filter((e) => !e.deleted).toArray(),
      db.shifts.filter((s) => !s.deleted).toArray(),
      db.assignments.filter((a) => !a.deleted).toArray(),
      db.assignment_employees.toArray(),
      db.assignment_services.toArray(),
      db.employee_payments.filter((p) => !p.deleted).toArray(),
    ]);

    const monthAssignments = assignments.filter(
      (a) => a.duty_date >= monthStart && a.duty_date <= monthEnd
    );
    const todayAssignments = assignments.filter((a) => a.duty_date === today && a.status !== 'cancelled');
    const upcomingAssignments = assignments.filter(
      (a) => a.duty_date > today && a.status !== 'cancelled'
    );

    const monthPhoto = asrv.filter(
      (s) => s.service_type === 'photography' && monthAssignments.some((a) => a.id === s.assignment_id)
    );
    const monthVideo = asrv.filter(
      (s) => s.service_type === 'videography' && monthAssignments.some((a) => a.id === s.assignment_id)
    );
    const monthTotal = monthPhoto.reduce((s, x) => s + x.agreed_rate, 0) + monthVideo.reduce((s, x) => s + x.agreed_rate, 0);

    // Employee earnings in month
    const empEarnings = new Map<string, number>();
    [...monthPhoto, ...monthVideo].forEach((s) => {
      empEarnings.set(s.employee_id, (empEarnings.get(s.employee_id) || 0) + s.agreed_rate);
    });

    // Camera-wise shoots
    const cameraStats = new Map<string, { count: number; revenue: number }>();
    [...monthPhoto, ...monthVideo].forEach((s) => {
      const c = cameraStats.get(s.camera_label) || { count: 0, revenue: 0 };
      c.count += 1;
      c.revenue += s.agreed_rate;
      cameraStats.set(s.camera_label, c);
    });

    const pendingPayments = payments
      .filter((p) => p.status !== 'paid')
      .reduce((s, p) => s + p.amount, 0);

    return {
      employees,
      activeEmployees: employees.filter((e) => e.is_active).length,
      todayAssignments,
      upcomingAssignments,
      monthPhotoCount: monthPhoto.length,
      monthVideoCount: monthVideo.length,
      monthTotal,
      empEarnings: employees
        .map((e) => ({
          name: e.full_name,
          role: e.job_role,
          total: empEarnings.get(e.id) || 0,
        }))
        .filter((x) => x.total > 0)
        .sort((a, b) => b.total - a.total),
      cameraStats: Array.from(cameraStats.entries()).map(([label, v]) => ({ label, ...v })),
      pendingPayments,
      shifts,
      recent: [...assignments].sort((a, b) => (a.duty_date < b.duty_date ? 1 : -1)).slice(0, 5),
      empById: new Map(employees.map((e) => [e.id, e])),
      aeById: ae,
    };
  }, []);

  const quickActions = useMemo(
    () => [
      { label: 'Add Employee', icon: UserPlus, to: '/employees' },
      { label: 'New Assignment', icon: ClipboardList, to: '/assignments' },
      { label: 'Calendar', icon: Calendar, to: '/calendar' },
      { label: 'Earnings', icon: Banknote, to: '/earnings' },
      { label: 'Reports', icon: FileBarChart2, to: '/reports' },
    ],
    []
  );

  if (!data) {
    return <EmptyState title="Loading dashboard…" />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionHeader
        title="Business Overview"
        action={
          <button
            onClick={() => navigate('/assignments')}
            className="btn-primary text-xs"
          >
            <Plus size={14} /> New Shift
          </button>
        }
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Employees"
          value={data.employees.length}
          sub={`${data.activeEmployees} active`}
          icon={<Users size={18} />}
          accent="navy"
        />
        <StatCard
          title="Today's Assignments"
          value={data.todayAssignments.length}
          sub={data.todayAssignments[0]?.event_name || 'No shoots today'}
          icon={<CalendarClock size={18} />}
          accent="photo"
        />
        <StatCard
          title="Upcoming Shoots"
          value={data.upcomingAssignments.length}
          sub="In the pipeline"
          icon={<Calendar size={18} />}
          accent="video"
        />
        <StatCard
          title="Monthly Earnings"
          value={pkr(data.monthTotal)}
          sub={`${data.monthPhotoCount} photo · ${data.monthVideoCount} video shoots`}
          icon={<TrendingUp size={18} />}
          accent="emerald"
        />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {quickActions.map((qa) => (
          <button
            key={qa.label}
            onClick={() => navigate(qa.to)}
            className="card card-hover p-4 flex flex-col items-start gap-2 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-navy-700 text-white flex items-center justify-center">
              <qa.icon size={17} />
            </div>
            <span className="text-xs font-bold text-platinum-700 dark:text-platinum-200">
              {qa.label}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Employee earnings */}
        <Card className="p-5">
          <SectionHeader title="Employee Earnings (This Month)" />
          {data.empEarnings.length === 0 ? (
            <EmptyState
              icon={<UserCheck size={32} />}
              title="No earnings yet this month"
              sub="Assign shoots to see per-employee revenue here."
            />
          ) : (
            <div className="space-y-3">
              {data.empEarnings.map((e, i) => (
                <button
                  key={i}
                  onClick={() => navigate(`/employees?focus=${i}`)}
                  className="w-full flex items-center justify-between text-sm hover:bg-platinum-50 dark:hover:bg-navy-800/50 rounded-lg px-2 py-1.5 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-navy-500 to-navy-700 text-white flex items-center justify-center text-xs font-bold">
                      {e.name[0]}
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-platinum-800 dark:text-platinum-100">
                        {e.name}
                      </p>
                      <p className="text-[10px] text-platinum-400">{e.role}</p>
                    </div>
                  </div>
                  <span className="font-bold text-navy-700 dark:text-navy-300">
                    {pkr(e.total)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Camera stats */}
        <Card className="p-5">
          <SectionHeader title="Camera-Wise Shoots (This Month)" />
          {data.cameraStats.length === 0 ? (
            <EmptyState
              icon={<Camera size={32} />}
              title="No shoots recorded this month"
              sub="Camera usage statistics will appear here."
            />
          ) : (
            <div className="space-y-4">
              {data.cameraStats.map((c) => {
                const max = Math.max(...data.cameraStats.map((x) => x.count));
                return (
                  <div key={c.label}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-platinum-600 dark:text-silver-300">
                        {c.label}
                      </span>
                      <span className="text-xs font-bold text-navy-700 dark:text-navy-300">
                        {c.count} shoots · {pkr(c.revenue)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-platinum-100 dark:bg-navy-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-navy-500 to-photo-500 transition-all"
                        style={{ width: `${(c.count / Math.max(max, 1)) * 100}%` }}
                      />
                    </div>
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
              data.pendingPayments > 0 ? (
                <span className="badge bg-amber-100 text-amber-700">
                  <CircleDollarSign size={11} /> {pkr(data.pendingPayments)}
                </span>
              ) : undefined
            }
          />
          {data.pendingPayments > 0 ? (
            <p className="text-sm text-platinum-500 dark:text-silver-400">
              There are outstanding payments pending. View the full breakdown in the{' '}
              <button
                onClick={() => navigate('/earnings')}
                className="font-semibold text-navy-600 dark:text-navy-300 hover:underline"
              >
                Earnings
              </button>{' '}
              module.
            </p>
          ) : (
            <EmptyState
              icon={<CircleDollarSign size={32} />}
              title="No pending payments"
              sub="All recorded payments are settled."
            />
          )}
        </Card>

        {/* Recent assignments */}
        <Card className="p-5">
          <SectionHeader
            title="Recent Assignments"
            action={
              <button
                onClick={() => navigate('/assignments')}
                className="text-xs font-semibold text-navy-600 dark:text-navy-300 hover:underline"
              >
                View all
              </button>
            }
          />
          {data.recent.length === 0 ? (
            <EmptyState
              icon={<ClipboardList size={32} />}
              title="No assignments yet"
              sub="Create your first shift assignment to get started."
            />
          ) : (
            <div className="space-y-2">
              {data.recent.map((a) => {
                const emps = data.aeById
                  .filter((x) => x.assignment_id === a.id)
                  .map((x) => data.empById.get(x.employee_id)?.full_name)
                  .filter(Boolean);
                return (
                  <div key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-platinum-50 dark:bg-navy-800/50">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-platinum-800 dark:text-platinum-100 truncate">
                        {a.event_name || a.duty_date}
                      </p>
                      <p className="text-[11px] text-platinum-400">
                        {fmtDDMMYYYY(a.duty_date)} · {emps?.join(', ') || '—'}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-navy-700 dark:text-navy-300">
                      {pkr(a.total_value)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default DashboardPage;
