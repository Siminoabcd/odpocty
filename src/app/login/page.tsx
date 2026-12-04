import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Odpočty</h1>
      <p className="mt-1 mb-8 text-muted">Mesačné stavy meračov</p>
      <LoginForm />
    </main>
  );
}
