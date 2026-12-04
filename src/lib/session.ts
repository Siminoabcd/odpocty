import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isValidSessionToken, SESSION_COOKIE, SESSION_MAX_AGE, signSessionToken } from "./session-token";

export async function createSession() {
  const token = await signSessionToken();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Call at the top of every Server Action and Route Handler.
 * proxy.ts already blocks logged-out visitors, but actions must check again on their own
 * (defense in depth: never rely on the proxy alone for authorization).
 */
export async function requireSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await isValidSessionToken(token))) {
    redirect("/login");
  }
}
