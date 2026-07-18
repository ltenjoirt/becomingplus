import { db } from "./firebase";
import { doc, runTransaction } from "firebase/firestore";

// Shuffle-bag randomizer for challenge outcomes (rewards, consequences, and
// any other "pick one at random from a list" mystery reveal).
//
// Rather than Math.random-ing the full list on every draw (which can repeat
// the same item any number of times in a row), each couple gets a shared,
// Firebase-persisted queue per bag: the full pool is shuffled once, drawn
// from front-to-back with no repeats, and only reshuffled once every option
// has been used. A draw that would repeat one of the last 5 outcomes is
// rotated to the back of the queue and re-tried, so boundary repeats across
// a reshuffle (this cycle's last item vs. next cycle's first) get caught too.
//
// `bagKey` scopes the persisted queue — callers drawing from genuinely
// different pools (e.g. Goal wizard rewards vs. Challenges tab rewards) must
// use different keys, since mixing pools under one key would make the
// "already used this cycle" tracking meaningless.

type RandomizerState = {
  queue:   string[]; // remaining shuffled items for this cycle, front = next draw
  history: string[]; // most-recently-drawn items first, capped at HISTORY_CAP
};

const HISTORY_CAP = 5;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stateRef(coupleId: string, bagKey: string) {
  return doc(db, "couples", coupleId, "outcomeRandomizer", bagKey);
}

export async function drawFromBag(coupleId: string, bagKey: string, pool: string[]): Promise<string> {
  const ref = stateRef(coupleId, bagKey);

  return runTransaction(db, async (tx) => {
    const snap  = await tx.get(ref);
    const state: RandomizerState = snap.exists()
      ? (snap.data() as RandomizerState)
      : { queue: [], history: [] };

    // Drop any stale items (pool changed since this couple's queue was
    // written) so a renamed/removed option can't get stuck at the front.
    let queue = (state.queue ?? []).filter(item => pool.includes(item));
    const history = state.history ?? [];

    // Bag is empty — every option has been drawn this cycle. Reshuffle fresh.
    if (queue.length === 0) queue = shuffle(pool);

    // Rotate past a candidate that would repeat one of the last 5 draws
    // (bounded so a tiny pool can't spin forever — with 1-2 items some
    // repetition is unavoidable).
    let rotations = 0;
    while (rotations < queue.length - 1 && history.slice(0, HISTORY_CAP).includes(queue[0])) {
      queue.push(queue.shift()!);
      rotations++;
    }

    const candidate   = queue[0];
    const nextQueue   = queue.slice(1);
    const nextHistory = [candidate, ...history].slice(0, HISTORY_CAP);

    tx.set(ref, { queue: nextQueue, history: nextHistory });
    return candidate;
  });
}
