import Link from "next/link";
import { logout } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { ThemeBackground } from "@/components/theme-background";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function NavShell({
  fullName,
  links,
  children,
  backgroundImages,
}: {
  fullName: string;
  links: { href: string; label: string }[];
  children: React.ReactNode;
  /** One is picked at random per page load -- gives each role's pages a
   * rotating, themed backdrop instead of the same static image everywhere. */
  backgroundImages?: string[];
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      {backgroundImages && <ThemeBackground images={backgroundImages} />}
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-8">
            <span className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              LAK Associates
            </span>
            <nav className="flex gap-5 text-sm font-medium text-muted-foreground">
              {links.map((link) => (
                <Link key={link.href} href={link.href} className="transition-colors hover:text-primary">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary font-heading text-xs font-semibold text-primary-foreground">
                {initials(fullName)}
              </span>
              <span className="text-sm text-muted-foreground">{fullName}</span>
            </div>
            <form action={logout}>
              <Button type="submit" variant="ghost" size="sm">
                Log out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">{children}</main>
    </div>
  );
}
