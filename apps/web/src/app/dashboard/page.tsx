'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Package, Truck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function DashboardPage() {
  const { data: kpis, isLoading } = useQuery({
    queryKey: ['analytics'],
    queryFn: () => apiFetch<any>('/analytics'),
  });

  const { data: shipments } = useQuery({
    queryKey: ['shipments-recent'],
    queryFn: () => apiFetch<any[]>('/shipments?limit=5'),
  });

  const chartData = [
    { name: 'Active', count: kpis?.activeShipments || 0 },
    { name: 'Delivered', count: kpis?.deliveredShipments || 0 },
    { name: 'Delayed', count: kpis?.delayedShipments || 0 },
    { name: 'Pending', count: kpis?.pendingDispatches || 0 },
  ];

  return (
    <AppShell title="Logistics Operations Dashboard">
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <KpiCard title="Total Shipments" value={kpis?.totalShipments ?? 0} icon={Package} color="text-blue-700" />
            <KpiCard title="On-Time Delivery" value={`${kpis?.onTimeDeliveryPct ?? 100}%`} icon={CheckCircle2} color="text-teal-600" />
            <KpiCard title="Vehicles in Transit" value={kpis?.vehiclesInTransit ?? 0} icon={Truck} color="text-indigo-600" />
            <KpiCard title="Delayed Shipments" value={kpis?.delayedShipments ?? 0} icon={AlertTriangle} color="text-amber-600" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Shipment Status Breakdown</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Shipments</h2>
              <div className="space-y-3">
                {(shipments || []).map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div>
                      <p className="font-medium text-sm text-slate-900">{s.trackingNumber}</p>
                      <p className="text-xs text-slate-500">{s.pickupCity} → {s.deliveryCity}</p>
                    </div>
                    <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">{s.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function KpiCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: any; color: string }) {
  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500 uppercase">{title}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
      </div>
      <Icon className={`w-8 h-8 ${color}`} />
    </div>
  );
}
