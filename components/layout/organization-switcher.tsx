
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  ChevronDown,
  Check,
  Plus,
} from "lucide-react";

type Organization = {
  id: string;
  name: string;
  slug: string;
};

export default function OrganizationSwitcher({
  organizations,
}: {
  organizations: Organization[];
}) {
  const searchParams = useSearchParams();

  // URL menggunakan slug organisasi, bukan database ID.
  const selectedSlug = searchParams.get("organization");

  const selectedOrganization =
    organizations.find((org) => org.slug === selectedSlug) ??
    organizations[0];

  if (!selectedOrganization) {
    return null;
  }

  return (
    <div className="relative border-b border-slate-800 p-4">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-left hover:bg-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-indigo-500/20 text-indigo-300">
              <Building2 size={18} />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">
                {selectedOrganization.name}
              </p>

              <p className="text-xs text-slate-500">
                {organizations.length} Organization
                {organizations.length > 1 ? "s" : ""}
              </p>
            </div>
          </div>

          <ChevronDown
            size={16}
            className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"
          />
        </summary>

        <div className="absolute left-4 right-4 top-full z-50 mt-2 rounded-lg border border-slate-700 bg-slate-800 p-2 shadow-xl">
          {organizations.map((organization) => {
            const isSelected =
              organization.slug === selectedOrganization.slug;

            return (
              <Link
                key={organization.id}
                href={`/dashboard?organization=${organization.slug}`}
                className="flex items-center justify-between rounded-md px-3 py-2.5 text-sm text-slate-300 transition hover:bg-slate-700 hover:text-white"
              >
                <span className="truncate">
                  {organization.name}
                </span>

                {isSelected && (
                  <Check
                    size={16}
                    className="shrink-0 text-indigo-400"
                  />
                )}
              </Link>
            );
          })}

          <div className="my-2 border-t border-slate-700" />

          <Link
            href="/dashboard/organizations/new"
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-indigo-400 transition hover:bg-slate-700 hover:text-indigo-300"
          >
            <Plus size={16} />
            Create Organization
          </Link>
        </div>
      </details>
    </div>
  );
}
