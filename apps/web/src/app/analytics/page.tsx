'use client';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AnalyticsPage() {
  const { data: kpis } = useQuery({ queryKey: ['analytics'], queryFn: () => apiFetch<any>('/analytics') });
  return (
    <AppShell title="Analytics & Reports">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-semibold">Operational Metrics</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="p-4 bg-slate-50 rounded-lg"><p className="text-slate-500">On-Time Rate</p><p className="text-xl font-bold">{kpis?.onTimeDeliveryPct ?? 0}%</p></div>
          <div className="p-4 bg-slate-50 rounded-lg"><p className="text-slate-500">Fleet Utilization</p><p className="text-xl font-bold">{kpis?.fleetUtilizationPct ?? 0}%</p></div>
          <div className="p-4 bg-slate-50 rounded-lg"><p className="text-slate-500">Active Drivers</p><p className="text-xl font-bold">{kpis?.activeDrivers ?? 0}</p></div>
          <div className="p-4 bg-slate-50 rounded-lg"><p className="text-slate-500">Pending Dispatches</p><p className="text-xl font-bold">{kpis?.pendingDispatches ?? 0}</p></div>
        </div>
      </div>
    </AppShell>
  );
}
