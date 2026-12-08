/** SHA-256 via the Web Crypto API (browser and Node ≥ 20). */
export async function sha256Hex(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Deterministic JSON: object keys sorted at every level, so the same content always hashes the same. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
}

export const hashObject = (v: unknown) => sha256Hex(canonicalJson(v));

/** Seed commitment: publish H(seed) before generation, reveal the seed afterwards. */
export const commitSeed = (seed: string) => sha256Hex(`verilo-seed:${seed}`);
export const verifySeed = async (seed: string, commitment: string) => (await commitSeed(seed)) === commitment;

/* ---------- hash-chained ledger ---------- */

export interface LedgerInput { type: string; at: string; payload: unknown }
export interface LedgerEntry extends LedgerInput { index: number; payloadHash: string; prevHash: string; hash: string }
export const GENESIS = "0".repeat(64);

const entryHash = (index: number, type: string, at: string, payloadHash: string, prevHash: string) =>
  sha256Hex(`${index}|${type}|${at}|${payloadHash}|${prevHash}`);

export async function buildLedger(items: LedgerInput[]): Promise<LedgerEntry[]> {
  const out: LedgerEntry[] = [];
  let prev = GENESIS;
  for (const [index, it] of items.entries()) {
    const payloadHash = await hashObject(it.payload);
    const hash = await entryHash(index, it.type, it.at, payloadHash, prev);
    out.push({ ...it, index, payloadHash, prevHash: prev, hash });
    prev = hash;
  }
  return out;
}

export interface EntryCheck { index: number; payloadOk: boolean; linkOk: boolean; hashOk: boolean; ok: boolean }

/**
 * Recompute every hash from the stored payloads. An edited entry fails its payload check, and every
 * later entry fails because the chain no longer links to recomputed hashes.
 */
export async function verifyLedger(entries: LedgerEntry[]): Promise<{ ok: boolean; firstBroken: number | null; checks: EntryCheck[] }> {
  const checks: EntryCheck[] = [];
  let prev = GENESIS;
  let broken = false;
  for (const e of entries) {
    const payloadHash = await hashObject(e.payload);
    const hash = await entryHash(e.index, e.type, e.at, payloadHash, prev);
    const payloadOk = payloadHash === e.payloadHash;
    const linkOk = e.prevHash === prev;
    const hashOk = hash === e.hash;
    broken = broken || !(payloadOk && linkOk && hashOk);
    checks.push({ index: e.index, payloadOk, linkOk, hashOk, ok: !broken });
    prev = hash; // recomputed, so a tamper propagates forward
  }
  const firstBroken = checks.find((c) => !c.ok)?.index ?? null;
  return { ok: firstBroken === null, firstBroken, checks };
}

/* ---------- case records: a Merkle tree, so any one case can be proved without the others ---------- */

const pairHash = (a: string, b: string) => sha256Hex(`node|${a}|${b}`);
export const leafHash = (record: unknown) => hashObject({ leaf: record });

/** Each step: the sibling's hash and which side it sits on. */
export interface ProofStep { sibling: string; side: "left" | "right" }

/** Root of the tree over the leaf hashes; an odd node is paired with itself. */
export async function merkleTree(leaves: string[]): Promise<string[][]> {
  const levels: string[][] = [leaves];
  while (levels[levels.length - 1].length > 1) {
    const cur = levels[levels.length - 1];
    const next: string[] = [];
    for (let i = 0; i < cur.length; i += 2) next.push(await pairHash(cur[i], cur[i + 1] ?? cur[i]));
    levels.push(next);
  }
  return levels;
}
export const merkleRoot = (levels: string[][]) => levels[levels.length - 1][0] ?? GENESIS;

export function merkleProof(levels: string[][], index: number): ProofStep[] {
  const proof: ProofStep[] = [];
  let i = index;
  for (const level of levels.slice(0, -1)) {
    const isRight = i % 2 === 1;
    const sib = isRight ? level[i - 1] : level[i + 1] ?? level[i];
    proof.push({ sibling: sib, side: isRight ? "left" : "right" });
    i = Math.floor(i / 2);
  }
  return proof;
}

/** Walk from a recomputed leaf up to the root. Returns the hash reached at each step. */
export async function walkProof(leaf: string, proof: ProofStep[]): Promise<string[]> {
  const path = [leaf];
  let h = leaf;
  for (const s of proof) { h = s.side === "left" ? await pairHash(s.sibling, h) : await pairHash(h, s.sibling); path.push(h); }
  return path;
}
