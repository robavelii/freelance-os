import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { PAGE_SIZE, pageArgs, pageCount, parsePage } from "../pagination";

describe("pagination", () => {
  it("reads ?page= and falls back to 1", () => {
    expect(parsePage("3")).toBe(3);
    for (const bad of [undefined, "", "0", "-2", "2.5", "abc", "9999999", ["2"]]) {
      expect(parsePage(bad)).toBe(1);
    }
  });

  it("covers every row exactly once across pages", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 500 }), (total) => {
        const seen: number[] = [];
        for (let p = 1; p <= pageCount(total); p++) {
          const { skip, take } = pageArgs(p);
          for (let i = skip; i < Math.min(skip + take, total); i++) seen.push(i);
        }
        expect(seen).toEqual(Array.from({ length: total }, (_, i) => i));
      })
    );
  });

  it("has at least one page", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(PAGE_SIZE)).toBe(1);
    expect(pageCount(PAGE_SIZE + 1)).toBe(2);
  });
});
