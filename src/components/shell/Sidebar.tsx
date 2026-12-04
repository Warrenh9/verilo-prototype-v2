import { NavLink, useLocation } from "react-router-dom";
import { Bot, BookLock, Home, ListTodo, ScrollText, Settings, ShieldCheck, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn";
import { useApp } from "../../context/AppContext";
import { useTodoCount } from "../../pages/Todo";

/** Six sections, organised around three questions: what needs me, are my agents working, can I prove it. */
export interface Section { to: string; label: string; icon: LucideIcon; pages: { to: string; label: string }[]; also?: string[] }
export const sections: Section[] = [
  { to: "/", label: "Home", icon: Home, pages: [{ to: "/", label: "Overview" }, { to: "/board", label: "Board view" }] },
  { to: "/todo", label: "To do", icon: ListTodo, pages: [{ to: "/todo", label: "To do" }, { to: "/detect", label: "Changes found" }, { to: "/reviews", label: "Human review" }] },
  { to: "/register", label: "Agents", icon: Bot, pages: [{ to: "/register", label: "AI register" }, { to: "/test", label: "Test an agent" }, { to: "/runs", label: "Test results" }], also: ["/agents"] },
  { to: "/rule-cards", label: "Rules", icon: ScrollText, pages: [{ to: "/rule-cards", label: "Your rules" }] },
  { to: "/evidence", label: "Evidence", icon: BookLock, pages: [{ to: "/evidence", label: "Audit log" }, { to: "/decisions", label: "Decisions record" }] },
  { to: "/settings", label: "Settings", icon: Settings, pages: [{ to: "/settings", label: "Settings" }, { to: "/integrations", label: "Integrations" }] },
];
export const sectionOf = (path: string) => sections.find((s) => s.pages.some((p) => p.to === path) || s.also?.some((a) => path.startsWith(a)));
/** Every page, for search. */
export const navItems = sections.flatMap((s) => s.pages.map((p) => ({ to: p.to, label: p.label === s.label ? p.label : `${s.label}: ${p.label}`, icon: s.icon })));

export function Sidebar() {
  const { region } = useApp();
  const { pathname } = useLocation();
  const current = sectionOf(pathname);
  const todo = useTodoCount();
  return (
    <nav aria-label="Main" className="fixed left-0 top-14 bottom-0 flex w-[240px] flex-col border-r border-border bg-bg-subtle">
      <ul className="flex-1 space-y-0.5 px-3 py-4">
        {sections.map((s) => {
          const isActive = current?.to === s.to;
          const Icon = s.icon;
          return (
            <li key={s.to}>
              <NavLink to={s.to} end={s.to === "/"} aria-current={isActive ? "page" : undefined}
                className={cn("relative flex h-9 items-center gap-2.5 rounded-md px-3 text-[14px]",
                  isActive ? "bg-bg font-medium text-text border border-border" : "text-text-2 border border-transparent hover:bg-bg-muted hover:text-text")}>
                {isActive && <span aria-hidden className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r bg-brand" />}
                <Icon className={cn("size-4", isActive ? "text-text" : "text-text-3")} aria-hidden />
                <span className="flex-1">{s.label}</span>
                {s.to === "/todo" && todo > 0 && <span className="rounded-full bg-warning-bg px-1.5 text-[12px] font-medium text-warning tnum">{todo}</span>}
              </NavLink>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-border px-5 py-4 text-[12px] text-text-3 space-y-1.5">
        <div className="flex items-center gap-2 text-text-2"><ShieldCheck className="size-4 text-brand-ink" aria-hidden />{region.hosting}</div>
        <div>Demo data — fictional companies</div>
      </div>
    </nav>
  );
}

/** Tabs across the top of a section with more than one page. */
export function SectionTabs() {
  const { pathname } = useLocation();
  const s = sectionOf(pathname);
  if (!s || s.pages.length < 2 || pathname.startsWith("/agents/")) return null;
  return (
    <div role="tablist" aria-label={s.label} className="mb-6 flex gap-1 border-b border-border">
      {s.pages.map((p) => (
        <NavLink key={p.to} to={p.to} end role="tab"
          className={({ isActive }) => cn("-mb-px border-b-2 px-3 py-2 text-[14px]", isActive ? "border-brand font-medium text-text" : "border-transparent text-text-3 hover:text-text")}>
          {p.label}
        </NavLink>
      ))}
    </div>
  );
}
