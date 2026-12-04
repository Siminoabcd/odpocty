import Link from "next/link";
import { logoutAction } from "./actions";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto max-w-xl px-4">
      <header className="flex items-center justify-between py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Odpočty
        </Link>
        <form action={logoutAction}>
          <button type="submit" className="text-sm text-muted hover:text-ink">
            Odhlásiť
          </button>
        </form>
      </header>
      {children}
    </div>
  );
}
