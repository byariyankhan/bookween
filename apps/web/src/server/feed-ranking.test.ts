import { describe, expect, it } from "vitest";
import {
  AFF_BOOKMARK,
  AFF_DISLIKE,
  AFF_LIKE,
  AFF_MEANINGFUL_READ,
  AFF_SHARE,
  affinityMultiplier,
  AFFINITY_CAP,
  AFFINITY_FLOOR,
  buildTopicAffinity,
  CLAMP_MIN,
  DISLIKE_TOPIC_MIN,
  personalizeAndRank,
  type PersonalizationContext,
  type RankableCandidate,
} from "./feed-ranking";

// The implicit affinity engine (0073). Nothing in the product asks the
// reader what they want any more, so these are the rules that decide
// whether their behaviour was read correctly — the one layer where a
// tuning change to any weight can quietly stop the feed from listening.

function candidate(id: string, matchTags: string[]): RankableCandidate {
  // Equal base scores throughout: what is under test is the multiplier, and
  // a difference in reach score would hide it.
  return { id, authorId: `author-${id}`, matchTags, capCategory: null, baseScore: 1 };
}

const NO_SIGNALS: PersonalizationContext = {
  interests: new Set(),
  topicAffinity: new Map(),
  followedAuthorIds: new Set(),
  impressionCounts: new Map(),
};

const order = (candidates: RankableCandidate[], ctx: PersonalizationContext) =>
  personalizeAndRank(candidates, ctx, candidates.length).map((c) => c.id);

describe("buildTopicAffinity", () => {
  it("keeps a topic's positive signals as they are", () => {
    const affinity = buildTopicAffinity([
      { tag: "history", positive: AFF_LIKE + AFF_BOOKMARK, dislikedPosts: 0 },
    ]);
    expect(affinity.get("history")).toBe(AFF_LIKE + AFF_BOOKMARK);
  });

  it("ignores a single dislike — that is a verdict on the article", () => {
    // The guard that stops one bad piece from costing a reader a whole
    // subject. One disliked post carrying 'history' says nothing about
    // history; it says something about that article.
    const affinity = buildTopicAffinity([{ tag: "history", positive: 0, dislikedPosts: 1 }]);
    expect(affinity.has("history")).toBe(false);
  });

  it("counts dislikes once the reader has rejected DISLIKE_TOPIC_MIN posts on the topic", () => {
    const affinity = buildTopicAffinity([
      { tag: "history", positive: 0, dislikedPosts: DISLIKE_TOPIC_MIN },
    ]);
    expect(affinity.get("history")).toBe(AFF_DISLIKE * DISLIKE_TOPIC_MIN);
    expect(affinity.get("history")).toBeLessThan(0);
  });

  it("lets real interest survive a topic the reader has also disliked twice", () => {
    // Someone who reads a lot of history and disliked two pieces has not
    // stopped liking history. The two sides net off rather than one
    // switching the other off.
    const positive = AFF_LIKE * 6;
    const affinity = buildTopicAffinity([{ tag: "history", positive, dislikedPosts: 2 }]);
    expect(affinity.get("history")).toBe(positive + AFF_DISLIKE * 2);
    expect(affinity.get("history")).toBeGreaterThan(0);
  });

  it("drops a topic that nets to exactly zero rather than storing a no-op", () => {
    const affinity = buildTopicAffinity([{ tag: "history", positive: 0, dislikedPosts: 0 }]);
    expect(affinity.size).toBe(0);
  });
});

describe("affinityMultiplier", () => {
  it("leaves a topic with no signal exactly alone", () => {
    expect(affinityMultiplier(0)).toBe(1);
  });

  it("damps: the tenth signal on a topic moves the feed far less than the first", () => {
    // The whole reason the curve is logarithmic — a reader with years of
    // history on one subject must not end up with a feed made of it.
    const first = affinityMultiplier(1) - affinityMultiplier(0);
    const tenth = affinityMultiplier(10) - affinityMultiplier(9);
    expect(first).toBeGreaterThan(tenth * 5);
  });

  it("never runs past the cap or under the floor", () => {
    expect(affinityMultiplier(10_000)).toBe(AFFINITY_CAP);
    expect(affinityMultiplier(-10_000)).toBe(AFFINITY_FLOOR);
  });
});

describe("personalizeAndRank on implicit signals", () => {
  const history = candidate("history", ["history", "empires"]);
  const economics = candidate("economics", ["business-economy"]);
  const technology = candidate("technology", ["technology"]);

  it("leaves the order alone for a reader who has done nothing yet", () => {
    expect(order([history, economics, technology], NO_SIGNALS)).toEqual([
      "history",
      "economics",
      "technology",
    ]);
  });

  it("lifts a topic the reader has engaged with", () => {
    // Deliberately last in the input, so passing means it really moved.
    expect(
      order([economics, technology, history], {
        ...NO_SIGNALS,
        topicAffinity: new Map([["history", AFF_LIKE + AFF_BOOKMARK]]),
      }),
    ).toEqual(["history", "economics", "technology"]);
  });

  it("demotes a topic the reader keeps disliking without dropping it", () => {
    const ranked = order([history, economics, technology], {
      ...NO_SIGNALS,
      topicAffinity: new Map([["history", AFF_DISLIKE * 2]]),
    });
    expect(ranked.at(-1)).toBe("history");
    // A demotion, never a filter — a reader who is cool on a subject
    // should see less of it, not be walled off from it.
    expect(ranked).toHaveLength(3);
  });

  it("ranks a share above a like: the ladder is cost to the reader", () => {
    expect(AFF_SHARE).toBeGreaterThan(AFF_LIKE);
    expect(
      order([candidate("liked", ["history"]), candidate("shared", ["economics"])], {
        ...NO_SIGNALS,
        topicAffinity: new Map([
          ["history", AFF_LIKE],
          ["economics", AFF_SHARE],
        ]),
      }),
    ).toEqual(["shared", "liked"]);
  });

  it("ranks an article on two loved topics above one on a single loved topic", () => {
    expect(
      order([candidate("one", ["history"]), candidate("two", ["history", "empires"])], {
        ...NO_SIGNALS,
        topicAffinity: new Map([
          ["history", AFF_LIKE],
          ["empires", AFF_LIKE],
        ]),
      }),
    ).toEqual(["two", "one"]);
  });

  it("keeps an article carrying both a loved and a rejected topic between the two", () => {
    // A piece on economic history, for a reader who reads history and has
    // twice rejected economics, is genuinely ambiguous — it must land
    // between a purely boosted article and a purely demoted one rather
    // than swinging to either extreme.
    const ctx = {
      ...NO_SIGNALS,
      topicAffinity: new Map([
        ["history", AFF_LIKE * 2],
        ["business-economy", AFF_DISLIKE * 2],
      ]),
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

  it("never lets affinity escape the clamp the other inferences live in", () => {
    // Everything the ranker knows about a reader is read off behaviour
    // now, so all of it is clamped together: no reading of a reader may
    // bury the rest of the feed outright.
    const rejected = candidate("rejected", ["business-economy", "economics"]);
    const untouched = candidate("untouched", ["technology"]);
    const ranked = personalizeAndRank([rejected, untouched], {
      ...NO_SIGNALS,
      topicAffinity: new Map([
        ["business-economy", AFF_DISLIKE * 20],
        ["economics", AFF_DISLIKE * 20],
      ]),
    }, 2);
    expect(ranked.map((c) => c.id)).toEqual(["untouched", "rejected"]);
  });

  it("floors the whole personal multiplier at CLAMP_MIN, affinity included", () => {
    // The property the clamp exists for, stated as a number rather than
    // an ordering: a rejected topic AND a heavily ignored card together
    // multiply out to ~0.02, and the clamp has to catch that at 0.35. If
    // affinity were applied on top of the clamp instead of inside it, the
    // same article would land near 0.14 and sink below a post whose reach
    // score is a quarter of its own — a reading of a reader outweighing
    // what the platform actually thinks of the post.
    const rejectedAndIgnored = { ...candidate("sunk", ["business-economy"]), baseScore: 1 };
    const weakButClean = { ...candidate("weak", ["technology"]), baseScore: 0.25 };
    const ranked = personalizeAndRank([weakButClean, rejectedAndIgnored], {
      ...NO_SIGNALS,
      topicAffinity: new Map([["business-economy", AFF_DISLIKE * 20]]),
      impressionCounts: new Map([["sunk", 6]]),
    }, 2);
    expect(CLAMP_MIN).toBe(0.35);
    expect(ranked.map((c) => c.id)).toEqual(["sunk", "weak"]);
  });

  it("still fades a post the reader keeps scrolling past, whatever the topic", () => {
    // Affinity is one multiplier among several, not an override: a topic
    // they like cannot keep re-showing a card they have ignored six times.
    const ranked = order([candidate("faded", ["history"]), candidate("fresh", ["history"])], {
      ...NO_SIGNALS,
      topicAffinity: new Map([["history", AFF_MEANINGFUL_READ * 4]]),
      impressionCounts: new Map([["faded", 6]]),
    });
    expect(ranked).toEqual(["fresh", "faded"]);
  });
});
