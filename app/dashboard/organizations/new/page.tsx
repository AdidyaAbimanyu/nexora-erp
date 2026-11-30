import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import CreateOrganizationForm from "@/components/dashboard/create-organization-form";
import { getUserOrganizations } from "@/lib/db/queries/organizations";

export default async function NewOrganizationPage() {
  await connection();
  const organizations = await getUserOrganizations();

  if (organizations.length === 0) {
    redirect("/dashboard/onboarding");
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <Link
          href="/dashboard"
          className="text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          ← Back to Dashboard
        </Link>

        <p className="mt-8 text-sm font-semibold uppercase tracking-wider text-indigo-600">
          Organization Management
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          Create another organization
        </h1>

        <p className="mt-4 text-sm leading-7 text-slate-600">
          Create an additional organization. You will become its Owner.
        </p>

        <div className="mt-8">
          <CreateOrganizationForm />
        </div>
      </div>
    </main>
  );
}