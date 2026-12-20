'use client';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function MaintenancePage() {
  const { data: records } = useQuery({ queryKey: ['maintenance'], queryFn: () => apiFetch<any[]>('/maintenance') });
  return (
    <AppShell title="Maintenance Management">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
        {(records || []).map((r: any) => (
          <div key={r.id} className="p-4 border border-slate-200 rounded-lg flex justify-between items-center text-sm">
            <div>
              <p className="font-medium">{r.vehicle?.vehicleNumber} — {r.serviceType}</p>
              <p className="text-xs text-slate-500">Cost: ₹{r.cost}</p>
            </div>
            <span className="px-2.5 py-1 text-xs rounded-full bg-slate-100">{r.status}</span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
