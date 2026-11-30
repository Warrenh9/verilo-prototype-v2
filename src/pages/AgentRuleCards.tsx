import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Save } from "lucide-react";
import { Button, Card, StatusPill, useToast } from "../components/ui";
import type { Agent } from "../data/agents";
import { useApp } from "../context/AppContext";
import { useRuleCardNames } from "./Agents";
import { cn } from "../lib/cn";

/** Choose which signed rule cards an agent is tested against. */
export function AgentRuleCards({ agent }: { agent: Agent }) {
  const { mapping, setMapping, persona, scenario: sc } = useApp();
  const names = useRuleCardNames();
  const toast = useToast();
  const nav = useNavigate();
  const [sel, setSel] = useState<string[]>(mapping[agent.id] ?? []);
  const ids = Object.keys(names);
  const superseded = new Set(sc.ruleLibrary.filter((r) => r.superseded).map((r) => r.id));
  const dirty = JSON.stringify([...sel].sort()) !== JSON.stringify([...(mapping[agent.id] ?? [])].sort());
  const ro = !persona.can.sign && !persona.can.manageIntegrations;
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Card title="Rule cards this agent is tested against"
      actions={<Button size="sm" variant="primary" icon={Save} disabled={!dirty || ro} disabledReason={ro ? "Your role can't change mappings" : "No changes"} onClick={() => { setMapping(agent.id, sel); toast({ tone: "success", title: "Mapping saved", body: `${agent.name} is now tested against ${sel.length} rule card${sel.length === 1 ? "" : "s"}. The next run uses them.` }); }}>Save</Button>}>
      <p className="mb-3 text-[13px] text-text-3">Every test case is checked against each card you tick here. Where two cards cover the same topic, the card's own precedence rule decides which wins.</p>
      <ul className="space-y-2">
        {ids.map((id) => {
          const on = sel.includes(id);
          return (
            <li key={id}>
              <button role="checkbox" aria-checked={on} disabled={ro || superseded.has(id)} onClick={() => toggle(id)}
                className={cn("flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left", on ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted", superseded.has(id) && "cursor-not-allowed opacity-50")}>
                <span className={cn("flex size-4 shrink-0 items-center justify-center rounded border", on ? "border-ink bg-ink text-white" : "border-border-strong")} aria-hidden>{on && <Check className="size-3" />}</span>
                <span className="flex-1 text-[14px] text-text">{names[id]}</span>
                {superseded.has(id) && <StatusPill>Superseded</StatusPill>}
              </button>
            </li>
          );
        })}
      </ul>
      <Button className="mt-4" variant="ghost" size="sm" onClick={() => nav("/rule-cards")}>Create a new rule card</Button>
    </Card>
  );
}
