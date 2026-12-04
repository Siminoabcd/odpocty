"use server";

import { redirect } from "next/navigation";
import { verifyAdminPassword } from "@/lib/password";
import { createSession } from "@/lib/session";

export type LoginState = { error?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  const ok = password.length > 0 && (await verifyAdminPassword(password));

  if (!ok) {
    // Slow down guessing. A long password is the real protection.
    await new Promise((r) => setTimeout(r, 1000));
    return { error: "Nesprávne heslo." };
  }

  await createSession();
  redirect("/");
}
