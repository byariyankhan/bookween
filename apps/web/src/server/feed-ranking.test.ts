import { describe, expect, it } from "vitest";
import {
  CLAMP_MIN,
  personalizeAndRank,
  type PersonalizationContext,
  type RankableCandidate,
} from "./feed-ranking";

// The reader's explicit topic controls (0073). These are the only
// multiplier in the ranker that a reader sets by hand, so they are the one
// most worth pinning: a tuning change to any weight above them must not
// quietly stop "Show me more" from moving the feed.

function candidate(id: string, matchTags: string[]): RankableCandidate {
  // Equal base scores throughout: what is under test is the multiplier, and
  // a difference in reach score would hide it.
  return { id, authorId: `author-${id}`, matchTags, capCategory: null, baseScore: 1 };
}

const NO_SIGNALS: PersonalizationContext = {
  interests: new Set(),
  historyTags: new Set(),
  followedAuthorIds: new Set(),
  impressionCounts: new Map(),
};

const order = (candidates: RankableCandidate[], ctx: PersonalizationContext) =>
  personalizeAndRank(candidates, ctx, candidates.length).map((c) => c.id);

describe("personalizeAndRank topic controls", () => {
  const history = candidate("history", ["history", "empires"]);
  const economics = candidate("economics", ["business-economy"]);
  const technology = candidate("technology", ["technology"]);

  it("leaves the order alone when the reader has asked for nothing", () => {
    expect(order([history, economics, technology], NO_SIGNALS)).toEqual([
      "history",
      "economics",
      "technology",
    ]);
  });

  it("lifts a topic the reader asked for more of", () => {
    // Deliberately last in the input, so passing means it really moved.
    expect(
      order([economics, technology, history], {
        ...NO_SIGNALS,
        topicMore: new Set(["history", "empires"]),
      }),
    ).toEqual(["history", "economics", "technology"]);
  });

  it("demotes a topic the reader asked for less of without dropping it", () => {
    const ranked = order([history, economics, technology], {
      ...NO_SIGNALS,
      topicLess: new Set(["history"]),
    });
    expect(ranked.at(-1)).toBe("history");
    // A demotion, never a filter — the whole reason 'less' is not the
    // per-post 'hidden' state.
    expect(ranked).toHaveLength(3);
  });

  it("ranks two matching 'more' tags above one", () => {
    expect(
      order([candidate("one", ["history"]), candidate("two", ["history", "empires"])], {
        ...NO_SIGNALS,
        topicMore: new Set(["history", "empires"]),
      }),
    ).toEqual(["two", "one"]);
  });

  it("lets an explicit 'less' beat every inferred signal for that topic", () => {
    // The reader's own instruction has to win over interests + history +
    // follow, which is exactly why it is applied outside the clamp.
    expect(
      order([history, economics], {
        interests: new Set(["history"]),
        historyTags: new Set(["history"]),
        followedAuthorIds: new Set(["author-history"]),
        impressionCounts: new Map(),
        topicLess: new Set(["history"]),
      }),
    ).toEqual(["economics", "history"]);
  });

  it("keeps an article carrying both a 'more' and a 'less' tag between the two", () => {
    // "More history, less economics" on a piece about economic history is
    // genuinely ambiguous; it must land between a purely boosted article
    // and a purely demoted one rather than swinging to either extreme.
    const ctx = {
      ...NO_SIGNALS,
      topicMore: new Set(["history"]),
      topicLess: new Set(["business-economy"]),
    };
    expect(
      order(
        [
          candidate("demoted", ["business-economy"]),
          candidate("mixed", ["history", "business-economy"]),
          candidate("boosted", ["history"]),
        ],
        ctx,
      ),
    ).toEqual(["boosted", "mixed", "demoted"]);
  });

  it("lets a 'less' demotion reach below the inference clamp floor", () => {
    // The point of applying the controls outside the clamp: two 'less' tags
    // (0.5 x 0.5 = 0.25) must sink below an article the inference layer has
    // already pushed all the way down to CLAMP_MIN (0.35). Clamping the
    // reader's own instruction into that band would cap it at "as ignored
    // as the ranker's worst guess", which is not what they asked for.
    const clampedByInference = candidate("faded", ["technology"]);
    const askedForLess = candidate("rejected", ["business-economy", "economics"]);
    const ranked = order([askedForLess, clampedByInference], {
      ...NO_SIGNALS,
      // Enough unclicked impressions that the fade bottoms out at CLAMP_MIN.
      impressionCounts: new Map([["faded", 20]]),
      topicLess: new Set(["business-economy", "economics"]),
    });
    expect(CLAMP_MIN).toBe(0.35);
    expect(ranked).toEqual(["faded", "rejected"]);
  });

  it("ignores the controls entirely when a caller passes none", () => {
    // The fields are optional so callers written before 0073 still rank
    // exactly as they did.
    expect(order([history, economics], NO_SIGNALS)).toEqual(["history", "economics"]);
  });
});
