import { NavLink } from "react-router-dom";
import { Bot, BookLock, Presentation, ClipboardCheck, ClipboardList, FlaskConical, LayoutDashboard, Plug, Radar, ScrollText, Settings, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn";
import { useApp } from "../../context/AppContext";

export const navItems: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/board", label: "Board dashboard", icon: Presentation },
  { to: "/register", label: "AI register", icon: ClipboardList },
  { to: "/agents", label: "Connect an agent", icon: Bot },
  { to: "/rule-cards", label: "Create rule cards", icon: ScrollText },
  { to: "/detect", label: "Detect changes", icon: Radar },
  { to: "/runs", label: "Test an agent", icon: FlaskConical },
  { to: "/reviews", label: "Human review", icon: UserCheck },
  { to: "/decisions", label: "Decisions", icon: ClipboardCheck },
  { to: "/evidence", label: "Audit log", icon: BookLock },
  { to: "/integrations", label: "Integrations", icon: Plug },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const { region } = useApp();
  return (
    <nav aria-label="Main" className="fixed left-0 top-14 bottom-0 flex w-[240px] flex-col border-r border-border bg-bg-subtle">
      <ul className="flex-1 space-y-0.5 px-3 py-4">
        {navItems.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} end={to === "/"}
              className={({ isActive }) => cn(
                "relative flex h-9 items-center gap-2.5 rounded-md px-3 text-[14px]",
                isActive ? "bg-bg font-medium text-text border border-border" : "text-text-2 border border-transparent hover:bg-bg-muted hover:text-text",
              )}>
              {({ isActive }) => (
                <>
                  {isActive && <span aria-hidden className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r bg-brand" />}
                  <Icon className={cn("size-4", isActive ? "text-text" : "text-text-3")} aria-hidden />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="border-t border-border px-5 py-4 text-[12px] text-text-3 space-y-1.5">
        <div className="flex items-center gap-2 text-text-2"><ShieldCheck className="size-4 text-brand-ink" aria-hidden />{region.hosting}</div>
        <div>Demo data — fictional companies</div>
      </div>
    </nav>
  );
}
