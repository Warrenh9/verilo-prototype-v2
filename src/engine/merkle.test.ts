import { describe, expect, it } from "vitest";
import { leafHash, merkleProof, merkleRoot, merkleTree, walkProof } from "./hash";

describe("case-record tree", () => {
  it("proves every case of an odd-sized set and rejects an edited one", async () => {
    const recs = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, answer: i }));
    const leaves = await Promise.all(recs.map(leafHash));
    const tree = await merkleTree(leaves);
    const root = merkleRoot(tree);
    for (let i = 0; i < recs.length; i++) {
      const path = await walkProof(leaves[i], merkleProof(tree, i));
      expect(path[path.length - 1]).toBe(root);
    }
    const edited = await walkProof(await leafHash({ ...recs[3], answer: 99 }), merkleProof(tree, 3));
    expect(edited[edited.length - 1]).not.toBe(root);
  });
});
