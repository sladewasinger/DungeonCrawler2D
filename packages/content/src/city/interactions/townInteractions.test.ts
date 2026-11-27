/** Unit checks for Havenhold readables & daily notice rotation [REQ-P14-19]. */
import { describe, expect, it } from "vitest";
import { ALL_TOWN_READABLES, NOTICE_BOARD_POSTS, findReadableById, pickDailyNoticePosts } from "./townReadables.js";

describe("Havenhold Town Readables [REQ-P14-19]", () => {
  it("provides >= 40 readables across categories and rotates daily notice posts from >= 30 entries", () => {
    expect(ALL_TOWN_READABLES.length).toBeGreaterThanOrEqual(40);
    expect(NOTICE_BOARD_POSTS.length).toBeGreaterThanOrEqual(30);
    const categories = new Set(ALL_TOWN_READABLES.map((r) => r.category));
    expect(categories.size).toBeGreaterThanOrEqual(5);

    const day0 = pickDailyNoticePosts(0, 4).map((p) => p.id);
    const day1 = pickDailyNoticePosts(1, 4).map((p) => p.id);
    expect(day0).toHaveLength(4);
    expect(day1).toHaveLength(4);
    expect(day0).not.toEqual(day1);
    expect(findReadableById("plaque-founder")?.category).toBe("statue-plaque");
  });
});
