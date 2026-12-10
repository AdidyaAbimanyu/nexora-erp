import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./server";

export const getAuthenticatedUser = cache(async function getAuthenticatedUser() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (error || !userId) {
    return null;
  }

  // getClaims verifies the JWT signature without requiring a user-record
  // lookup on every authenticated server request.
  return { id: userId };
});

export async function requireAuth() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function redirectIfAuthenticated() {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect("/dashboard");
  }
}