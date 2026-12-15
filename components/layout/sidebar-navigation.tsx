"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutDashboard, Users, Building2, Package, ShoppingCart, Wallet, FolderKanban, Boxes, ClipboardList, ReceiptText, BookOpen, CalendarDays, FileText, CreditCard, BarChart3, ShieldCheck } from "lucide-react";

const navigation = [
  { title: "OVERVIEW", items: [{ label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" }] },
  { title: "ORGANIZATION", items: [
    { label: "Employees", icon: Users, href: "/dashboard/employees" },
    { label: "Members & Access", icon: ShieldCheck, href: "/dashboard/organization/members" },
    { label: "Departments", icon: Building2, href: "/dashboard/departments" },
  ]},
  { title: "OPERATIONS", items: [
    { label: "Inventory", icon: Boxes, href: "/dashboard/inventory" },
    { label: "Products", icon: Package, href: "/products" },
    { label: "Procurement", icon: ShoppingCart, href: "/dashboard/procurement" },
    { label: "Projects", icon: FolderKanban, href: "/dashboard/projects" },
  ]},
  { title: "FINANCE", items: [
    { label: "Finance Overview", icon: Wallet, href: "/dashboard/finance" },
    { label: "Chart of Accounts", icon: BookOpen, href: "/dashboard/finance/accounts" },
    { label: "Financial Periods", icon: CalendarDays, href: "/dashboard/finance/periods" },
    { label: "Expenses", icon: ReceiptText, href: "/dashboard/finance/expenses" },
    { label: "Invoices", icon: FileText, href: "/dashboard/finance/invoices" },
    { label: "Payments", icon: CreditCard, href: "/dashboard/finance/payments" },
    { label: "Journal Entries", icon: ClipboardList, href: "/dashboard/finance/journal" },
  ]},
  { title: "INSIGHTS", items: [
    { label: "Reports & Analytics", icon: BarChart3, href: "/dashboard/reports" },
  ]},
];

export default function SidebarNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const organization = searchParams.get("organization");

  return <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
    {navigation.map(group => <div key={group.title}>
      <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.15em] text-slate-500">{group.title}</p>
      <div className="space-y-1">{group.items.map(item => {
        const Icon = item.icon;
        const active = item.href === "/dashboard" ? pathname === "/dashboard" : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const href = item.href.startsWith("/dashboard") && organization ? `${item.href}?organization=${organization}` : item.href;
        return <Link key={item.label} href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${active ? "bg-blue-600 text-white shadow-sm" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
          <Icon size={18}/><span>{item.label}</span>
        </Link>;
      })}</div>
    </div>)}
  </nav>;
}
