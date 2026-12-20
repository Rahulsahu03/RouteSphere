'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { MapPin, Play } from 'lucide-react';

export default function TrackingPage() {
  const queryClient = useQueryClient();
  const { data: positions, isLoading } = useQuery({
    queryKey: ['tracking-latest'],
    queryFn: () => apiFetch<any[]>('/tracking/latest'),
  });

  const simulateMutation = useMutation({
    mutationFn: (vehicleId: string) =>
      apiFetch('/tracking/events', {
        method: 'POST',
        body: JSON.stringify({
          eventId: `sim-${Date.now()}`,
          vehicleId,
          latitude: 23.2599 + (Math.random() - 0.5) * 0.1,
          longitude: 77.4126 + (Math.random() - 0.5) * 0.1,
          speedKmh: Math.round(40 + Math.random() * 30),
          heading: 90,
          occurredAt: new Date().toISOString(),
        }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tracking-latest'] }),
  });

  return (
    <AppShell title="Live GPS Tracking & Simulator">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Active Fleet Telemetry</h2>
        </div>
        {isLoading ? (
          <div className="h-48 bg-slate-100 animate-pulse rounded-lg" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(positions || []).map((p: any) => (
              <div key={p.id} className="p-4 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900">{p.vehicle?.vehicleNumber}</span>
                  <span className="text-xs px-2 py-0.5 bg-teal-100 text-teal-800 rounded-full">{p.speedKmh} km/h</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>{p.latitude.toFixed(4)}, {p.longitude.toFixed(4)}</span>
                </div>
                <button
                  onClick={() => simulateMutation.mutate(p.vehicleId)}
                  className="w-full mt-2 flex items-center justify-center gap-1.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg"
                >
                  <Play className="w-3.5 h-3.5" /> Simulate GPS Ping
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
