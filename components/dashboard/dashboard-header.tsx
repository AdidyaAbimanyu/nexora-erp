import { ChevronRight, Command } from "lucide-react";

export default function DashboardHeader() {
  return (
    <header className="flex h-14 items-center justify-between border-b border-[#e2e6e9] bg-white px-6 lg:px-9">
      <div className="flex items-center gap-2 text-xs text-[#7b8690]">
        <Command size={14} />
        <span>Nexora</span>
        <ChevronRight size={13} />
        <span className="font-medium text-[#46515c]">Workspace</span>
      </div>
      <span className="text-xs text-[#84909a]">Business operations</span>
    </header>
  );
}