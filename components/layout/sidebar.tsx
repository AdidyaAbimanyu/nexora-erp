
import Link from "next/link";
import LogoutButton from "@/components/auth/logout-button";
import OrganizationSwitcher from "@/components/layout/organization-switcher";
import SidebarNavigation from "@/components/layout/sidebar-navigation";

import { getUserOrganizations } from "@/lib/db/queries/organizations";

import {
  BriefcaseBusiness,
  Settings,
} from "lucide-react";

export default async function Sidebar() {
  const organizations = await getUserOrganizations();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-800 bg-[#111827] text-slate-300 lg:flex">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-800 px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
          <BriefcaseBusiness size={20} />
        </div>

        <div>
          <h1 className="text-lg font-bold tracking-tight text-white">
            Nexora
          </h1>

          <p className="text-[10px] tracking-[0.2em] text-slate-500">
            ENTERPRISE ERP
          </p>
        </div>
      </div>

      {/* Organization Switcher */}
      <div className="shrink-0 border-b border-slate-800">
        <OrganizationSwitcher organizations={organizations} />
      </div>

      {/* Navigation */}
      <SidebarNavigation />

      {/* Footer */}
      <div className="shrink-0 border-t border-slate-800 p-4">
        <Link
          href="/settings"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <Settings size={18} />
          Settings
        </Link>

        <div className="mt-2">
          <LogoutButton />
        </div>

        <div className="mt-4 flex items-center gap-3 border-t border-slate-800 pt-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-700 text-sm font-semibold text-white">
            AA
          </div>

          <div>
            <p className="text-sm font-medium text-white">
              Admin Account
            </p>

            <p className="text-xs text-slate-500">
              Administrator
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
