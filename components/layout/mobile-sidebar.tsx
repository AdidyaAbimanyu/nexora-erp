"use client";

import { useState } from "react";
import { BriefcaseBusiness, Menu, X } from "lucide-react";
import OrganizationSwitcher from "@/components/layout/organization-switcher";
import SidebarNavigation from "@/components/layout/sidebar-navigation";
import LogoutButton from "@/components/auth/logout-button";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Organization = { id: string; name: string; slug: string };

export default function MobileSidebar({ organizations }: { organizations: Organization[] }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-[#293544] bg-[#151d27] px-4 text-white lg:hidden">
      <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#315f86]">
          <BriefcaseBusiness className="h-5 w-5" />
        </div>
        <div>
          <p className="text-base font-bold leading-5">Nexora</p>
          <p className="text-[9px] tracking-[0.12em] text-slate-400">BUSINESS SYSTEM</p>
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger aria-label="Open navigation" className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">
          <Menu className="h-5 w-5" />
        </SheetTrigger>
        <SheetContent side="left" showCloseButton={false} className="w-[min(86vw,320px)] gap-0 border-[#293544] bg-[#151d27] p-0 text-slate-200">
          <SheetHeader className="flex h-16 flex-row items-center justify-between border-b border-slate-800 px-5 py-0">
            <SheetTitle className="text-white">Nexora Navigation</SheetTitle>
            <SheetClose aria-label="Close navigation" className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 hover:text-white">
              <X className="h-5 w-5" />
            </SheetClose>
          </SheetHeader>
          <div className="shrink-0 border-b border-slate-800">
            <OrganizationSwitcher organizations={organizations} />
          </div>
          <SidebarNavigation onNavigate={() => setOpen(false)} />
          <div className="border-t border-slate-800 p-4">
            <LogoutButton />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}