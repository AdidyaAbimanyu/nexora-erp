
import LogoutButton from "@/components/auth/logout-button";
import OrganizationSwitcher from "@/components/layout/organization-switcher";
import SidebarNavigation from "@/components/layout/sidebar-navigation";

import {
  BriefcaseBusiness,
} from "lucide-react";

type Organization = { id: string; name: string; slug: string };

export default function Sidebar({ organizations }: { organizations: Organization[] }) {

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[#293544] bg-[#151d27] text-slate-300 lg:flex">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-[#293544] px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#315f86] text-white">
          <BriefcaseBusiness size={20} />
        </div>

        <div>
          <h1 className="text-lg font-bold tracking-tight text-white">
            Nexora
          </h1>

          <p className="text-[10px] tracking-[0.2em] text-slate-500">
            BUSINESS SYSTEM
          </p>
        </div>
      </div>

      {/* Organization Switcher */}
      <div className="shrink-0 border-b border-[#293544]">
        <OrganizationSwitcher organizations={organizations} />
      </div>

      {/* Navigation */}
      <SidebarNavigation />

      {/* Footer */}
      <div className="shrink-0 border-t border-[#293544] p-4">
        <div>
          <LogoutButton />
        </div>
      </div>
    </aside>
  );
}
