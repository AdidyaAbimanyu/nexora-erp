"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { loginAction } from "@/lib/actions/auth";
import { useActionState } from "react";


const initialState = {
  success: false,
  message: "",
};

export default function LoginForm() {

  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  const router = useRouter();

  useEffect(() => {
    if (state.success) {
      router.push("/dashboard");
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <main className="nx-auth-shell">
      <div className="nx-auth-card">
        <Link href="/" className="nx-wordmark nx-auth-brand"><span className="nx-mark">N</span><span>Nexora</span></Link>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Sign in to Nexora</h1>
          <p className="text-sm text-gray-500">
            Access your organization workspace.
          </p>
        </div>

        {state.message && (
          <div
            className={`rounded-md p-3 text-sm ${
              state.success
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {state.message}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Your password"
              className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-black"
            />
          </div>

            <button
              type="submit"
              disabled={isPending}
              className="nx-auth-submit"
          >
            {isPending ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-[#245b91] underline-offset-4 hover:underline">
            Create account
          </Link>
        </p>
      </div>
    </main>
  );
}
