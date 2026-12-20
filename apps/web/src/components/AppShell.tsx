'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Truck,
  Users,
  Warehouse,
  Send,
  MapPin,
  Navigation,
  Wrench,
  Bell,
  BarChart3,
  Bot,
  Menu,
  LogOut,
  Search,
  ChevronLeft,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['FLEET_ADMIN', 'DISPATCHER', 'WAREHOUSE_OPERATOR'] },
  { href: '/shipments', label: 'Shipments', icon: Package, roles: ['FLEET_ADMIN', 'DISPATCHER', 'WAREHOUSE_OPERATOR', 'CUSTOMER'] },
  { href: '/dispatch', label: 'Dispatch Center', icon: Send, roles: ['FLEET_ADMIN', 'DISPATCHER'] },
  { href: '/routes', label: 'Route Planning', icon: Navigation, roles: ['FLEET_ADMIN', 'DISPATCHER'] },
  { href: '/tracking', label: 'Live GPS Tracking', icon: MapPin, roles: ['FLEET_ADMIN', 'DISPATCHER'] },
  { href: '/fleet', label: 'Fleet & Drivers', icon: Truck, roles: ['FLEET_ADMIN', 'DISPATCHER'] },
  { href: '/warehouses', label: 'Warehouses', icon: Warehouse, roles: ['FLEET_ADMIN', 'WAREHOUSE_OPERATOR'] },
  { href: '/driver', label: 'Driver Tasks', icon: Users, roles: ['DRIVER', 'FLEET_ADMIN'] },
  { href: '/customer-tracking', label: 'Track Shipment', icon: Search, roles: ['CUSTOMER', 'FLEET_ADMIN'] },
  { href: '/maintenance', label: 'Maintenance', icon: Wrench, roles: ['FLEET_ADMIN', 'DISPATCHER'] },
  { href: '/notifications', label: 'Notifications', icon: Bell, roles: ['FLEET_ADMIN', 'DISPATCHER', 'DRIVER', 'WAREHOUSE_OPERATOR', 'CUSTOMER'] },
  { href: '/analytics', label: 'Analytics', icon: BarChart3, roles: ['FLEET_ADMIN', 'DISPATCHER'] },
  { href: '/ai-assistant', label: 'AI Assistant', icon: Bot, roles: ['FLEET_ADMIN', 'DISPATCHER', 'WAREHOUSE_OPERATOR'] },
];

export function AppShell({ children, title }: { children: React.ReactNode; title: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState<{ fullName: string; role: string; tenantName: string } | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('rs_user');
    if (!raw) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(raw));
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('rs_access_token');
    localStorage.removeItem('rs_refresh_token');
    localStorage.removeItem('rs_user');
    router.push('/login');
  };

  const visibleItems = NAV_ITEMS.filter((item) => !user || item.roles.includes(user.role));

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className={`${collapsed ? 'w-16' : 'w-64'} bg-slate-900 text-slate-100 flex flex-col transition-all duration-200`}>
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
          {!collapsed && <span className="font-bold text-lg tracking-tight text-white">Route<span className="text-teal-400">Sphere</span></span>}
          <button onClick={() => setCollapsed(!collapsed)} className="p-1.5 rounded hover:bg-slate-800 text-slate-300">
            {collapsed ? <Menu className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>

        <nav className="flex-1 py-4 space-y-1 px-2 overflow-y-auto">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active ? 'bg-blue-700 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            {user && <p className="text-xs text-slate-500">{user.tenantName} • {user.role.replace('_', ' ')}</p>}
          </div>
          <div className="flex items-center gap-4">
            <Link href="/notifications" className="p-2 rounded-full hover:bg-slate-100 text-slate-600">
              <Bell className="w-5 h-5" />
            </Link>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-800">{user?.fullName || 'Loading...'}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
