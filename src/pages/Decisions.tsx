import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarClock, CheckCircle2, ClipboardCheck, FileWarning, Plus } from "lucide-react";
import { Button, Card, DataTable, Drawer, KeyValue, Modal, PageHeader, StatTile, StatusPill, Tabs, useToast } from "../components/ui";
import { GovExportButton } from "../components/governance";
import { useApp } from "../context/AppContext";
import type { DecisionItem, DecisionKind, DecisionStatus } from "../data/governance";
import { sd } from "../lib/demoClock";

type Tab = "all" | "gonogo" | "conditions" | "exceptions";
const isGo = (d: DecisionItem) => d.kind === "Qualification decision" || d.kind === "Routine test";
const tone = (s: DecisionStatus) => (s === "Open" || s === "Active" ? "warning" : s === "Overdue" || s === "Expired" ? "danger" : s === "Met" ? "success" : "neutral");
const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function DecisionsPage() {
  const { decisions, addDecision, updateDecision, agents, persona, workspace } = useApp();
  const toast = useToast();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>("all");
  const [open, setOpen] = useState<DecisionItem | null>(null);
  const [adding, setAdding] = useState(false);
  const rows = decisions.filter((d) => tab === "all" ? true : tab === "gonogo" ? isGo(d) : tab === "conditions" ? d.kind === "Condition" : d.kind === "Exception" || d.kind === "Risk acceptance");
  const openConds = decisions.filter((d) => d.kind === "Condition" && d.status === "Open").length;
  const accept = decisions.filter((d) => d.kind === "Risk acceptance" && d.status === "Active").length;
  const canAct = persona.can.sign || persona.can.review;
  const cur = open && decisions.find((d) => d.id === open.id);

  return (
    <>
      <PageHeader title="Decisions and conditions" description={`Every go or no-go on ${workspace.name}'s agents, the conditions attached, and any exceptions or accepted risks, each with an owner and a due date.`}
        actions={<><GovExportButton /><Button variant="primary" icon={Plus} disabled={!canAct} disabledReason="Your role can view but not record decisions" onClick={() => setAdding(true)}>Record exception or risk acceptance</Button></>} />

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Go / no-go decisions this quarter" value={decisions.filter(isGo).length} icon={ClipboardCheck} hint="Every test ends in one" onClick={() => setTab("gonogo")} cta="See the decisions" />
        <StatTile label="Open conditions" value={openConds} icon={CalendarClock} tone={openConds ? "warning" : undefined} hint="Each has an owner and due date" onClick={() => setTab("conditions")} />
        <StatTile label="Accepted risks" value={accept} icon={FileWarning} hint="Expire automatically" onClick={() => setTab("exceptions")} />
        <StatTile label="Overdue" value={decisions.filter((d) => d.status === "Overdue").length} icon={CheckCircle2} hint="Nothing overdue" onClick={() => setTab("conditions")} cta="See conditions" />
      </div>

      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[
        { key: "all", label: "All", count: decisions.length },
        { key: "gonogo", label: "Go / no-go decisions", count: decisions.filter(isGo).length },
        { key: "conditions", label: "Conditions", count: decisions.filter((d) => d.kind === "Condition").length },
        { key: "exceptions", label: "Exceptions and risk acceptances", count: decisions.filter((d) => d.kind === "Exception" || d.kind === "Risk acceptance").length },
      ]} />

      <Card padded={false}>
        <DataTable<DecisionItem> rows={rows} rowKey={(r) => r.id} onRowClick={setOpen}
          empty="Nothing recorded yet."
          columns={[
            { key: "kind", header: "Type", render: (r) => <span className="text-text-2">{r.kind}</span>, nowrap: true },
            { key: "agent", header: "Agent", render: (r) => r.agent },
            { key: "title", header: "What", render: (r) => <div><div className="font-medium text-text">{r.title}</div><div className="line-clamp-1 text-[12px] text-text-3">{r.detail}</div></div> },
            { key: "owner", header: "Owner", render: (r) => r.owner },
            { key: "due", header: "Due or expires", render: (r) => r.due ?? <span className="text-text-3">—</span>, nowrap: true },
            { key: "status", header: "Status", render: (r) => <StatusPill tone={tone(r.status)}>{r.status}</StatusPill> },
          ]} />
      </Card>
      <p className="mt-3 text-[12px] text-text-3">Conditions come straight from the scorer, so nobody has to copy them across. Reminders go to the owner 14 and 3 days before the due date.</p>

      <Drawer open={!!cur} onClose={() => setOpen(null)} title={cur?.title ?? ""} subtitle={cur && <StatusPill tone={tone(cur.status)}>{cur.status}</StatusPill>} width={560}>
        {cur && (
          <div className="space-y-5">
            <p className="text-[14px] text-text-2">{cur.detail}</p>
            <KeyValue items={[
              { k: "Type", v: cur.kind }, { k: "Agent", v: cur.agent }, { k: "Owner", v: cur.owner },
              { k: "Approved by", v: cur.approvedBy ?? "Waiting" }, { k: "Recorded", v: cur.date }, ...(cur.due ? [{ k: cur.kind === "Risk acceptance" ? "Expires" : "Due", v: cur.due }] : []),
              ...(cur.evidence ? [{ k: "Audit record", v: cur.evidence, mono: true }] : []),
            ]} />
            <div className="flex flex-wrap gap-2">
              {isGo(cur) && <Button onClick={() => nav(cur.kind === "Routine test" ? "/runs" : "/evidence")}>{cur.kind === "Routine test" ? "Open in test history" : "Open audit log"}</Button>}
              {cur.kind === "Condition" && cur.status === "Open" && <Button variant="primary" disabled={!canAct} disabledReason="Your role can't close conditions"
                onClick={() => { updateDecision(cur.id, { status: "Met" }); toast({ tone: "success", title: "Condition marked met", body: "Logged in Activity with your name and the time." }); }}>Mark condition met</Button>}
              {cur.kind === "Risk acceptance" && cur.status === "Active" && <Button disabled={!canAct} disabledReason="Your role can't revoke risk acceptances"
                onClick={() => { updateDecision(cur.id, { status: "Closed" }); toast({ tone: "info", title: "Risk acceptance closed" }); }}>Close early</Button>}
            </div>
          </div>
        )}
      </Drawer>

      <AddModal open={adding} onClose={() => setAdding(false)} agents={agents.map((a) => a.name)}
        onSave={(x) => { addDecision({ ...x, id: `d_${Date.now()}`, owner: persona.name, date: today(), status: x.kind === "Risk acceptance" ? "Active" : "Closed", approvedBy: undefined });
          setAdding(false); toast({ tone: "success", title: `${x.kind} recorded`, body: "Sent to the accountable executive to approve. Logged in Activity." }); }} />
    </>
  );
}

function AddModal({ open, onClose, agents, onSave }: { open: boolean; onClose: () => void; agents: string[]; onSave: (x: Pick<DecisionItem, "kind" | "agent" | "title" | "detail" | "due">) => void }) {
  const [kind, setKind] = useState<DecisionKind>("Risk acceptance");
  const [agent, setAgent] = useState(agents[0]);
  const [title, setTitle] = useState("Go live while the fairness review finishes");
  const [detail, setDetail] = useState("Two counterfactual pairs changed outcome near the referral line. Accepting for 30 days with weekly re-tests and human review of every referral decision in the affected ZIP codes.");
  const [due, setDue] = useState(sd("Dec 14, 2026"));
  const field = "mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-[13px]";
  return (
    <Modal open={open} onClose={onClose} title="Record an exception or risk acceptance" width={560}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!title.trim()} onClick={() => onSave({ kind, agent, title, detail, due })}>Record</Button></>}>
      <div className="space-y-3 text-[13px]">
        <label className="block text-text-2">Type
          <select className={field} value={kind} onChange={(e) => setKind(e.target.value as DecisionKind)}><option>Risk acceptance</option><option>Exception</option></select></label>
        <label className="block text-text-2">Agent
          <select className={field} value={agent} onChange={(e) => setAgent(e.target.value)}>{agents.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label className="block text-text-2">What is being accepted
          <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="block text-text-2">Why, and what limits the risk
          <textarea className={field} rows={3} value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
        <label className="block text-text-2">{kind === "Risk acceptance" ? "Expires" : "Applies until"}
          <input className={field} value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <p className="text-[12px] text-text-3">Risk acceptances expire on their date and the agent goes back to normal testing. The accountable executive approves before it takes effect.</p>
      </div>
    </Modal>
  );
}
