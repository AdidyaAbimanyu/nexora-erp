import { Suspense } from "react";
import { connection } from "next/server";
import { redirectIfAuthenticated } from "@/lib/supabase/auth";
import RegisterForm from "./register-form";

async function RegisterPageContent() {
  await connection();
  await redirectIfAuthenticated();
  return <RegisterForm />;
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center"><p className="text-sm text-gray-500">Loading...</p></main>}>
      <RegisterPageContent />
    </Suspense>
  );
}