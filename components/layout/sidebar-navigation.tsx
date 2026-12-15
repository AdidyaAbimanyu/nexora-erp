"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutDashboard, Users, ShoppingCart, Wallet, FolderKanban, Boxes, ClipboardList, ReceiptText, BookOpen, CalendarDays, FileText, CreditCard, BarChart3, ShieldCheck } from "lucide-react";

const navigation = [
  { title: "Overview", items: [{ label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" }] },
  { title: "Organization", items: [
    { label: "Employees", icon: Users, href: "/dashboard/employees" },
    { label: "Members & Access", icon: ShieldCheck, href: "/dashboard/organization/members" },
  ]},
  { title: "Operations", items: [
    { label: "Inventory", icon: Boxes, href: "/dashboard/inventory" },
    { label: "Procurement", icon: ShoppingCart, href: "/dashboard/procurement" },
    { label: "Projects", icon: FolderKanban, href: "/dashboard/projects" },
  ]},
  { title: "Finance", items: [
    { label: "Finance Overview", icon: Wallet, href: "/dashboard/finance" },
    { label: "Chart of Accounts", icon: BookOpen, href: "/dashboard/finance/accounts" },
    { label: "Financial Periods", icon: CalendarDays, href: "/dashboard/finance/periods" },
    { label: "Expenses", icon: ReceiptText, href: "/dashboard/finance/expenses" },
    { label: "Invoices", icon: FileText, href: "/dashboard/finance/invoices" },
    { label: "Payments", icon: CreditCard, href: "/dashboard/finance/payments" },
    { label: "Journal Entries", icon: ClipboardList, href: "/dashboard/finance/journal" },
  ]},
  { title: "Insights", items: [
    { label: "Reports & Analytics", icon: BarChart3, href: "/dashboard/reports" },
  ]},
];

export default function SidebarNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const organization = searchParams.get("organization");

  return <nav aria-label="Workspace navigation" className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
    {navigation.map(group => <div key={group.title}>
      <p className="mb-2 px-3 text-[11px] font-medium text-slate-500">{group.title}</p>
      <div className="space-y-0.5">{group.items.map(item => {
        const Icon = item.icon;
        const active = item.href === "/dashboard" ? pathname === "/dashboard" : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const href = item.href.startsWith("/dashboard") && organization ? `${item.href}?organization=${organization}` : item.href;
        return <Link key={item.label} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors ${active ? "bg-[#29425a] text-white" : "text-slate-400 hover:bg-[#202d3a] hover:text-slate-100"}`}>
          <Icon size={16} strokeWidth={1.8}/><span>{item.label}</span>
        </Link>;
      })}</div>
    </div>)}
  </nav>;
}
