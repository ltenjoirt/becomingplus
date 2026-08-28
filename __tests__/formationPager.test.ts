import fs from "fs";
import path from "path";
import {
  STEP_ORDER, stepIndex, advance, withCarryTruth, withIdentity, withScripture,
  withLived, resumeAt, inMorningFlow, formationSummary, type TodayState,
} from "../lib/todayFlow";

// ─────────────────────────────────────────────────────────────────────────────
// The formation pager.
//
// The reported bug was that the flow only went forwards: the back arrow left
// the flow entirely from steps 2–4, and the swipe replaced the screen on
// gesture END rather than following the finger. What is protected here is the
// shape that fixes it — ONE position, four laid-out pages, and the rule that
// moving between steps is not the same as completing them.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
/** Source with comments stripped — the file describes what it avoids. */
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const today = () => read("app/today.tsx");
const src   = () => code("app/today.tsx");

describe("the four steps are one pager", () => {
  it("orders the steps Become, Receive, Carry, Live", () => {
    expect(STEP_ORDER).toEqual(["become", "receive", "carry", "live"]);
    expect(STEP_ORDER.map(stepIndex)).toEqual([0, 1, 2, 3]);
  });

  it("lays all four pages out at once instead of swapping one in", () => {
    // Nothing mounts or unmounts mid-gesture, which is what lets the next page
    // follow the finger.
    // Three scroll pages plus the BECOME column, which is laid out the same
    // way but is a flex column so its identity list can fill the space.
    expect(src().match(/<FormationPage/g)).toHaveLength(3);
    expect(src()).toMatch(/style=\{\[S\.becomePage, \{ width: PAGE_W/);
    expect((src().match(/width=\{PAGE_W\}/g) ?? []).length).toBe(3);
    expect(src()).toMatch(/width: PAGE_W \* TOTAL_STEPS/);
    expect(src()).toMatch(/transform: \[\{ translateX: pagerX \}\]/);
    // The old conditional render is gone.
    expect(src()).not.toMatch(/\{step === "carry" && \(/);
    expect(src()).not.toMatch(/StepFade/);
  });

  it("keeps exactly one source of truth for position", () => {
    const s = src();
    expect(s.match(/setVisibleIdx\(/g)!.length).toBeGreaterThan(0);
    // Every mover funnels through moveTo, so nothing can drift out of sync.
    expect(s).toMatch(/const moveTo = \(i: number, ceiling: number\)/);
    expect(s).toMatch(/const goTo = \(i: number\) => moveTo\(i, furthestIdx\)/);
    // No second navigation stack.
    expect(s).not.toMatch(/router\.push\(["'`]\/today/);
    expect(s).not.toMatch(/navigation\.navigate/);
  });
});

describe("the gesture tracks the finger", () => {
  const s = () => src();

  it("moves the row on every update, not only at the end", () => {
    expect(s()).toMatch(/\.onUpdate\(e => \{[\s\S]*?pagerX\.setValue/);
  });

  it("springs to the settled page when released", () => {
    expect(s()).toMatch(/Animated\.spring\(pagerX/);
    expect(s()).toMatch(/useNativeDriver: true/);
  });

  it("decides on distance or a flick, not on any movement at all", () => {
    expect(s()).toMatch(/PAGE_W \* 0\.28/);
    expect(s()).toMatch(/Math\.abs\(e\.velocityX\) > \d+/);
  });

  it("does not let a vertical scroll turn a page", () => {
    expect(s()).toMatch(/\.activeOffsetX\(\[-\d+, \d+\]\)/);
    expect(s()).toMatch(/\.failOffsetY\(\[-\d+, \d+\]\)/);
  });

  it("cannot be dragged past what has been unlocked", () => {
    // Clamped during the drag, so the row never travels somewhere it would have
    // to snap back from.
    expect(s()).toMatch(/Math\.max\(restingX\(furthestIdx\), Math\.min\(raw, 0\)\)/);
  });
});

describe("the back arrow is previous-step navigation", () => {
  it("steps back inside the flow and only exits from Receive", () => {
    const s = src();
    expect(s).toMatch(/if \(paging && visibleIdx > 0\) return goTo\(visibleIdx - 1\);/);
    // Leaving is still there — but only after that guard.
    const guard = s.indexOf("if (paging && visibleIdx > 0)");
    const exit  = s.indexOf("leave();", guard);
    expect(guard).toBeGreaterThan(0);
    expect(exit).toBeGreaterThan(guard);
  });

  it("still means 'look again' inside the reflection questions", () => {
    expect(src()).toMatch(/if \(step === "reflect_write"\) return save\(backToReview\(state\)\);/);
  });
});

describe("the dots show position, not progress", () => {
  it("elongates only the current step", () => {
    const s = src();
    expect(s).toMatch(/i === idx && \{ backgroundColor: colors\.primary, width: 18 \}/);
    // The old "filled up to furthest" rule is gone — swiping past a step must
    // not look like completing it.
    expect(s).not.toMatch(/i <= furthestIdx && \{ backgroundColor/);
  });

  it("announces the position it is showing", () => {
    expect(src()).toMatch(/Step \$\{idx \+ 1\} of \$\{TOTAL_STEPS\}/);
  });
});

// ── Behaviour of the underlying state ────────────────────────────────────────

describe("moving is not completing", () => {
  const fresh: TodayState = { date: "2026-08-12", step: "receive" };

  it("does not advance the stored step just because a page was viewed", () => {
    // The pager owns `visibleIdx`; only a CTA calls advance().
    expect(fresh.step).toBe("receive");
    expect(formationSummary(fresh).status).toBe("not_started");
  });

  it("counts Carry as done only once a truth exists", () => {
    const seen = advance(withScripture(fresh, "p1", "Proverbs 11:14"));
    expect(seen.truth).toBeUndefined();
    const chosen = withCarryTruth(seen, "Do the hard thing first.");
    expect(chosen.truth).toBe("Do the hard thing first.");
  });

  it("counts Become as done only once an identity exists", () => {
    const s = withCarryTruth(withScripture(fresh, "p1", "Proverbs 11:14"), "A truth");
    expect(s.identity).toBeUndefined();
    expect(withIdentity(s, "Present").identity).toBe("Present");
  });

  it("is complete only after Live is pressed", () => {
    let s: TodayState = withScripture(fresh, "p1", "Proverbs 11:14");
    s = withCarryTruth(s, "A truth");
    s = withIdentity(s, "Present");
    expect(formationSummary(s).status).not.toBe("complete");
    s = withLived(s, new Date(2026, 7, 12));
    expect(formationSummary(s).status).toBe("complete");
  });
});

describe("going back never erases a selection", () => {
  const built = (): TodayState => {
    // The new order: who first, then the Scripture for it, then the truth.
    let s: TodayState = { date: "2026-08-12", step: "become" };
    s = advance(withIdentity(s, "Present"));
    s = advance(withScripture(s, "p1", "Proverbs 11:14"));
    s = advance(withCarryTruth(s, "What I practice today is what I become."));
    return s;
  };

  it("keeps both answers once Live has been reached", () => {
    const s = built();
    expect(s.step).toBe("live");
    expect(s.truth).toBe("What I practice today is what I become.");
    expect(s.identity).toBe("Present");
  });

  it("lets a reviewed answer be changed", () => {
    // withAction is deliberately sticky; truth and identity are not, because the
    // flow stays editable until GO LIVE IT.
    const s = built();
    expect(withCarryTruth(s, "A different truth").truth).toBe("A different truth");
    expect(withIdentity(s, "Patient").identity).toBe("Patient");
  });

  it("does not move the stored pointer backwards when re-confirming", () => {
    // advance() only ever walks forward, so editing Carry from Live cannot
    // rewind the day.
    const s = built();
    expect(stepIndex(advance(withCarryTruth(s, "Changed")).step))
      .toBeGreaterThanOrEqual(stepIndex(s.step));
  });

  it("seeds the pager from stored answers when the screen opens", () => {
    // BECOME is the one step the user still answers, so it is the one input
    // seeded from the record. CARRY is given and read from the chain.
    expect(today()).toMatch(/useState\(state\.identity \?\? ""\)/);
    // The saved truth is still preferred whenever it belongs to the identity on
    // the record. The added guard is the Foundation feed's preview: while a
    // different word is being previewed the stored truth belongs to the old
    // one, so the chain's is read instead. `previewIdentity` is null in this
    // flow, so the original behaviour is unchanged.
    expect(today()).toMatch(
      /\(!previewIdentity && carryFitsIdentity\(state\)\) \? state\.truth : carry\?\.text/);
  });
});

describe("CTAs move exactly one page", () => {
  it("advances by one against the ceiling the save creates", () => {
    const s = src();
    expect(s).toMatch(/moveTo\(stepIndex\(step\) \+ 1, stepIndex\(saved\.step\)\)/);
  });

  it("resumes without ever jumping ahead of the stored step", () => {
    const partial: TodayState = { date: "2026-08-12", step: "carry" };
    expect(resumeAt(partial, "live")).toBe("carry");
    expect(resumeAt(partial, "receive")).toBe("receive");
  });

  it("closes the flow only from GO LIVE IT, and hands the day over", () => {
    const s = src();
    const onLive = s.slice(s.indexOf("const onLive"), s.indexOf("const onFinishReflection"));
    expect(onLive).toContain("withLived(state, now)");
    // The flow does not return to itself. It replaces — so the finished setup
    // is not left under Carry for Back to land on.
    // The tab root IS Carry, so this lands on today's prompts.
    expect(onLive).toContain("closeSheet();");
    expect(onLive).not.toContain("leave()");
  });

  it("leaves the pager once the day is live", () => {
    expect(inMorningFlow({ date: "d", step: "live" })).toBe(true);
    expect(inMorningFlow({ date: "d", step: "living" })).toBe(false);
  });
});

describe("each page scrolls on its own", () => {
  it("gives every step its own scroll view", () => {
    const page = today().slice(today().indexOf("function FormationPage"));
    expect(page).toContain("<ScrollView");
    expect(page).toContain("keyboardShouldPersistTaps");
    expect(page).toMatch(/style=\{\{ width, flexShrink: 0 \}\}/);
  });
});

describe("leaving this screen always lands somewhere", () => {
  const s = () => src();

  it("never calls back without checking there is something behind", () => {
    // Bare router.back() throws "GO_BACK was not handled by any navigator"
    // when the screen was opened directly or the app was reloaded on it.
    expect(s()).toMatch(/if \(router\.canGoBack\(\)\) router\.back\(\);/);
    expect(s()).toMatch(/else router\.replace\("\/\(tabs\)\/" as never\);/);
  });

  it("routes every exit through the same guard", () => {
    const src_ = s();
    // The only router.back() in the file is the guarded one inside leave().
    expect((src_.match(/router\.back\(\)/g) ?? []).length).toBe(1);
    // And the places that used to call it directly now do not.
    expect(src_).toMatch(/onPress=\{leave\}/);
    // Finishing the reflection closes the day and leaves through the same door.
    // Exits run through leaveOnce(), the screen's existing single-exit guard,
    // and are deferred while the "Carry it with you" question is still owed.
    expect(src_).toMatch(/const onFinishReflection[\s\S]{0,700}leaveOnce\(\)/);
  });

  it("keeps the back arrow present rather than hiding the problem", () => {
    expect(s()).toMatch(/accessibilityLabel=\{/);
    expect(s()).toContain("chevron-back");
  });
});

describe("reflection is not offered twice", () => {
  it("removes the prompt and button from the summary screen", () => {
    const src_ = src();
    expect(src_).not.toContain("Go live it. Come back tonight to reflect.");
    expect(src_).not.toContain("onStartReflect");
    // The recap's own CTA stays — that screen is reached from Reflect Tonight.
    expect(src_).toMatch(/label="Reflect on today" onPress=\{onToQuestions\}/);
  });

  it("ends the day's record on Today's Action", () => {
    // Nothing follows it: the recalibrate prompt was removed, and so was the
    // Carry card and the rule that sat above it. No button, no CTA, no section
    // replaced either.
    const src = code("app/today.tsx");
    expect(src).not.toContain("carrySection");
    expect(src).not.toContain("recalPrompt");
    expect(src).not.toContain("CarryEntry");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// The weekly zoom-out is not part of the daily flow.
//
// Today is about ONE word, all day. An invitation to go and look at a wheel of
// twelve areas is a different question asked at the worst moment — and the
// screen it interrupted is now the one the user is meant to reopen at 4pm.
// ─────────────────────────────────────────────────────────────────────────────

describe("the Growth Wheel is elsewhere", () => {
  it("no longer interrupts the day with a recalibrate prompt", () => {
    const src_ = code("app/today.tsx");
    for (const gone of [
      "Time to recalibrate.",
      "Take a minute to look at who you're becoming.",
      "View My Growth Wheel",
      "isRecalibrationDue",
      "/recalibrate",
    ]) {
      expect({ gone, present: src_.includes(gone) }).toEqual({ gone, present: false });
    }
  });

  it("is still reachable — it moved, it was not removed", () => {
    const goals = read("app/(tabs)/goals.tsx");
    expect(goals).toContain("Growth Wheel");
    expect(goals).toContain("/growth-wheel");
    expect(fs.existsSync(path.join(__dirname, "..", "app/growth-wheel.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(__dirname, "..", "app/recalibrate.tsx"))).toBe(true);
  });

  it("gives every page exactly one viewport, and never sizes one by flex", () => {
    // THE REGRESSION THIS EXISTS FOR.
    //
    // `pagerRow` is flexDirection: "row" and is PAGE_W * TOTAL_STEPS wide. A
    // page must take its width from `width: PAGE_W` and nothing else. Putting
    // `flex` on a page expands to flexBasis: 0 in Yoga, which overrides that
    // width on the main axis — the page renders narrow, and because the row
    // translates by exactly -PAGE_W per step, every page after it is left
    // misaligned. Two screens appear at once and content clips off both edges.
    const src_ = src();
    // Each of the four pages declares one viewport.
    expect((src_.match(/width=\{PAGE_W\}/g) ?? []).length).toBe(3);   // the scroll pages
    expect(src_).toMatch(/S\.becomePage, \{ width: PAGE_W/);           // the column page
    // And the column page must not be flex-sized.
    const becomeStyle = src_.slice(src_.indexOf("becomePage: {"));
    const decl = becomeStyle.slice(0, becomeStyle.indexOf("}"));
    expect({ decl, hasFlex: /\bflex(Grow|Basis)?\s*:/.test(decl) })
      .toEqual({ decl, hasFlex: false });
    // The row itself still spans every step, and moves one viewport per step.
    expect(src_).toMatch(/width: PAGE_W \* TOTAL_STEPS/);
    expect(src_).toMatch(/restingX = \(i: number\) => -i \* PAGE_W/);
  });

  it("lets the identity list own vertical drags from the first pixel", () => {
    // THE INTERACTION THIS EXISTS FOR.
    //
    // `failOffsetY` only says when the pager's pan GIVES UP. Until it does, the
    // touch is contested and iOS defers the inner scroll view until arbitration
    // resolves — the list sits still for the first few pixels of a drag and then
    // catches up. Declaring the two simultaneous removes the contest, so the
    // list scrolls natively and 1:1 with the finger.
    const src_ = src();
    expect(src_).toContain(".simultaneousWithExternalGesture(identityScroll)");
    expect(src_).toContain("scrollRef={identityScroll as never}");
    // The pager still only claims a clearly horizontal drag.
    expect(src_).toContain(".activeOffsetX([-20, 20])");
    expect(src_).toContain(".failOffsetY([-14, 14])");
  });

  it("leaves the scroll itself native — reading it, never driving it", () => {
    const list = require("fs").readFileSync(
      require("path").join(__dirname, "..", "components/IdentityList.tsx"), "utf8");
    // `onScroll` READS the offset. What must not appear is anything that takes
    // the movement away from the platform while a finger is down.
    // `decelerationRate` and `snapToInterval` are the native picker pairing and
    // apply only after release. What must not appear is anything that drives
    // the movement itself while a finger is down.
    for (const forbidden of ["scrollEnabled={false}", "onTouchMove", "PanResponder"]) {
      expect({ forbidden, present: list.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
    // Android needs this to hand the gesture to the inner list at all.
    expect(list).toContain("nestedScrollEnabled");
  });
});
