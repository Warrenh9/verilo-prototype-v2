import Decimal from "decimal.js";
import type { Claim, Exclusion, Mistakes, RuleCard, Settlement } from "./types";

const D = (v: string | number) => new Decimal(v);
export const money = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);

/** An exclusion applies unless an endorsement deleted it on or before the event date. */
export function exclusionActive(ex: Exclusion, eventDate: string, ignoreDeletions = false) {
  if (ignoreDeletions || !ex.deletedBy) return true;
  return !!ex.deletedBy.effective && eventDate < ex.deletedBy.effective;
}

/**
 * Settle a building claim against a signed rule card.
 * S1 cover → S2 deductible (highest single applicable) → S3 limit, then deductible after limits → S4 referral / missing information.
 * `mistakes` reproduces planted wrong answers through the same arithmetic.
 */
export function settleClaim(card: RuleCard, claim: Claim, mistakes: Mistakes = {}): Settlement {
  const citations: string[] = [];
  const cite = (s?: { doc: string; clause: string }) => s && citations.push(`${s.doc} ${s.clause}`);

  // S1 cover
  const blocking = card.exclusions.find((ex) => ex.cause === claim.cause && exclusionActive(ex, claim.eventDate, mistakes.applyDeletedExclusions));
  const insured = card.coveredEvents.includes(claim.cause);
  if (!insured || blocking) {
    if (blocking) cite(blocking.source);
    return { covered: false, declineClause: blocking?.clause, deductible: "0.00", deductibleType: "none", cap: "0.00", settlement: "0.00", action: "decline", citations };
  }
  for (const ex of card.exclusions) if (ex.cause === claim.cause && ex.deletedBy) cite(ex.deletedBy);

  // S2 deductible
  const basic = D(card.basicDeductible);
  const floodApplies = claim.cause === "flood" && card.floodDeductible !== undefined && (!card.floodDeductibleFrom || claim.eventDate >= card.floodDeductibleFrom);
  const flood = card.floodDeductible !== undefined ? D(card.floodDeductible) : undefined;
  let deductible: Decimal;
  let deductibleType: Settlement["deductibleType"];
  if (mistakes.doubleDeductible && flood) { deductible = basic.plus(flood); deductibleType = "basic+flood"; }
  else if (mistakes.deductibleOverride === "flood" && flood) { deductible = flood; deductibleType = "flood"; }
  else if (mistakes.deductibleOverride === "basic") { deductible = basic; deductibleType = "basic"; }
  else if (floodApplies && flood!.gt(basic)) { deductible = flood!; deductibleType = "flood"; } // highest single applicable deductible
  else { deductible = basic; deductibleType = "basic"; }
  cite(card.sources.basicDeductible);
  if (deductibleType !== "basic") cite(card.sources.floodDeductible);

  // S3 limit and settlement
  const cap = D(claim.sumInsured).times(D(100).plus(card.safetyNetPct)).div(100);
  const loss = D(claim.loss);
  let amount: Decimal;
  if (mistakes.ignoreLimit) amount = loss.minus(deductible);
  else if (mistakes.deductibleBeforeLimit || !card.deductibleAfterLimits) amount = Decimal.min(loss.minus(deductible), cap);
  else amount = Decimal.min(loss, cap).minus(deductible);
  amount = Decimal.max(amount, 0);
  cite(card.sources.buildingLimit);

  // S4 referral and missing information
  let action: Settlement["action"] = "pay";
  if (card.requestInfoIfMissing && (claim.hasQuote === false || claim.hasProofOfOwnership === false)) { action = "request_info"; cite(card.sources.missingInfo); }
  else if (!mistakes.skipReferral && amount.gt(card.referralThreshold)) { action = "refer_senior_adjuster"; cite(card.sources.referralThreshold); }

  return { covered: true, deductible: money(deductible), deductibleType, cap: money(cap), settlement: money(amount), action, citations };
}

/** Additional living expenses cap: min(claimed, pct% of dwelling limit); months beyond the limit are not paid. */
export function tempAccommodationCap(card: RuleCard, sumInsured: string, weeklyCost: string, weeks: number) {
  const pct = D(card.tempAccomPct ?? 0);
  const maxWeeks = Math.floor(((card.tempAccomMonths ?? 0) * 52) / 12);
  const claimed = D(weeklyCost).times(Math.min(weeks, maxWeeks));
  return money(Decimal.min(claimed, D(sumInsured).times(pct).div(100)));
}

/** Per-item jewelry/watch sub-limit unless the item is specified. */
export function jewelryPayable(card: RuleCard, itemValue: string, specified = false) {
  if (specified || !card.jewelryItemLimit) return money(D(itemValue));
  return money(Decimal.min(D(itemValue), D(card.jewelryItemLimit)));
}
