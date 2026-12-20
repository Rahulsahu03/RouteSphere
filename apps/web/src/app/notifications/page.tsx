'use client';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function NotificationsPage() {
  const { data: items } = useQuery({ queryKey: ['notifications'], queryFn: () => apiFetch<any[]>('/notifications') });
  return (
    <AppShell title="Notification Center">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
        {(items || []).map((n: any) => (
          <div key={n.id} className="p-4 bg-slate-50 rounded-lg">
            <p className="font-medium text-sm text-slate-900">{n.title}</p>
            <p className="text-xs text-slate-600 mt-1">{n.message}</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
