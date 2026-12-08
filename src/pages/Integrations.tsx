import { useState } from "react";
import { Activity, Building2, Store } from "lucide-react";
import { Card, PageHeader } from "../components/ui";
import { GovExportButton } from "../components/governance";
import { govPlatforms } from "../data/governance";
import { useApp } from "../context/AppContext";
import { VendorFlow } from "../integrations/VendorFlow";
import { DirectConnect, BackLink, OtelWizard } from "../integrations/DirectConnect";
import { GovSetup } from "../integrations/GovSetup";
import { PlatformLogo } from "../integrations/platforms";
import { ArrowRight } from "lucide-react";
import { cn } from "../lib/cn";

export function IntegrationsPage() {
  const { workspace } = useApp();
  const [path, setPath] = useState<"vendor" | "direct" | "live" | null>(workspace.id === "cobaltline" ? "vendor" : null);
  const [gov, setGov] = useState<string | null>(null);
  const g = govPlatforms.find((x) => x.id === gov);
  const Big = ({ id, icon: Icon, title, body }: { id: "vendor" | "direct"; icon: typeof Store; title: string; body: string }) => (
    <button onClick={() => setPath(id)} aria-pressed={path === id}
      className={cn("rounded-lg border p-6 text-left", path === id ? "border-ink ring-1 ring-ink" : "border-border bg-bg hover:bg-bg-muted")}>
      <Icon className="mb-3 size-6 text-text-2" aria-hidden />
      <div className="text-[16px] font-semibold text-text">{title}</div>
      <p className="mt-1 text-[13px] text-text-3">{body}</p>
    </button>
  );
  return (
    <>
      <PageHeader title="Integrations" description="Two ways in, one harness. Every connection declares the agent's model family and an exact pinned version, because reviewer agents from the same family are excluded." />
      {g ? <GovSetup g={g} onBack={() => setGov(null)} /> : !path ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Big id="vendor" icon={Store} title="I sell an AI agent to banks and insurers" body="Install the Verilo Connect plug-in, gate every release, and certify once on Verilo's locked standard suite. Every insurer using your agent benefits." />
          <Big id="direct" icon={Building2} title="I run an agent in my organization" body="Connect your own agent — built in-house or bought — and test it on your own signed rules." />
          <Card className="md:col-span-2" title={<span className="inline-flex items-center gap-2"><Activity className="size-4" aria-hidden />Verilo Live: check real decisions</span>}
            actions={<button className="text-[13px] font-medium text-brand-ink hover:underline" onClick={() => setPath("live")}>Set up</button>}>
            <p className="text-[13px] text-text-3">Separate from testing. Verilo reads a copy of each agent's activity log (OpenTelemetry) and checks real decisions and their end results against your signed rulebook. It never sits in the live path.</p>
          </Card>
          <Card className="md:col-span-2" title="Governance platforms" actions={<GovExportButton size="sm" label="Send now" />}>
            <p className="mb-3 text-[13px] text-text-3">Verilo is the independent tester; your GRC or AI governance platform stays the system of record. After every decision Verilo updates the system's record there with the risk tier, decision, conditions, fairness results and a link to the audit log.</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {govPlatforms.filter((g) => g.id !== "file").map((g) => (
                <button key={g.id} onClick={() => setGov(g.id)} className="flex items-start gap-3 rounded-lg border border-border p-3 text-left hover:border-border-strong hover:bg-bg-subtle">
                  <PlatformLogo abbr={g.abbr} color={g.color} ink={g.ink} size={36} />
                  <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium text-text">{g.name}</span><span className="mt-0.5 block text-[12px] text-text-3">{g.how}</span></span>
                  <ArrowRight className="mt-1 size-4 text-text-3" aria-hidden />
                </button>
              ))}
            </div>
          </Card>
        </div>
      ) : (
        <>
          {path === "live" ? <><div className="mb-4"><BackLink onClick={() => setPath(null)} /></div><h2 className="mb-4 text-[16px]">Verilo Live: activity log (OpenTelemetry)</h2><OtelWizard /></> : path === "vendor" ? <><div className="mb-4"><BackLink onClick={() => setPath(null)} /></div><h2 className="mb-4 text-[16px]">Verilo Connect for AI agent vendors</h2><VendorFlow /></> : <DirectConnect onExit={() => setPath(null)} />}
        </>
      )}
    </>
  );
}
