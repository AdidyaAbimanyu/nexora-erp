
import { redirect } from "next/navigation";

import CreateOrganizationForm from "@/components/dashboard/create-organization-form";
import { getUserOrganizations } from "@/lib/db/queries/organizations";

export default async function OnboardingPage() {
  const organizations = await getUserOrganizations();

  // Redirect users who already have an organization.
  if (organizations.length > 0) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-xl font-bold text-white">
          N
        </div>

        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
          Welcome to Nexora ERP
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          Create your organization
        </h1>

        <p className="mt-4 text-sm leading-7 text-slate-600">
          Get started by creating your organization. You will become its Owner
          and have full access to manage members, roles, and business
          operations.
        </p>

        <div className="mt-8">
          <CreateOrganizationForm />
        </div>
      </div>
    </main>
  );
}
