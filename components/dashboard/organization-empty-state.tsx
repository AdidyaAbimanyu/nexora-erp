
import Link from "next/link";
import { Building2, Plus } from "lucide-react";

export default function OrganizationEmptyState() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-6">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50">
          <Building2 size={30} className="text-blue-600" />
        </div>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900">
          Welcome to Nexora ERP
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          You don&apos;t belong to any organization yet.
          Create your organization to start managing
          your business operations in Nexora ERP.
        </p>

        <Link
          href="/dashboard/organizations/new"
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus size={17} />
          Create Organization
        </Link>
      </div>
    </div>
  );
}
