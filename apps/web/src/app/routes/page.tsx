'use client';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function RoutesPage() {
  const { data: routes } = useQuery({ queryKey: ['routes'], queryFn: () => apiFetch<any[]>('/routes') });
  return (
    <AppShell title="Route Planning & Optimization">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
        {(routes || []).map((r: any) => (
          <div key={r.id} className="p-4 border border-slate-200 rounded-lg flex justify-between items-center">
            <div>
              <p className="font-medium text-sm">{r.name}</p>
              <p className="text-xs text-slate-500">{r.totalDistanceKm} km • Est. {r.estimatedMins} mins</p>
            </div>
            <span className="px-2.5 py-1 text-xs rounded-full bg-teal-100 text-teal-800">{r.status}</span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
