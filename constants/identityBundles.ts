import type { IdentityWord } from "./todayContent";

/**
 * ── ONE LESSON PER (IDENTITY, VERSE) ────────────────────────────────────────
 *
 * A bundle is the day's whole teaching: the devotional that explains the
 * identity through its paired verse, the tip that carries that same lesson into
 * the hours after the screen closes, and the one action that puts it into
 * practice today.
 *
 * ── Why they are one object and not three lookups ───────────────────────────
 *
 * They used to be drawn separately: the devotional keyed to the verse, the tip
 * pulled from a per-identity pool of eight one-liners, and the action selected
 * from a 698-item library by THEME OVERLAP. All three were about the identity,
 * and no two of them were about the same lesson. On any given morning a person
 * read a devotional on Proverbs 14:29, a tip about notifications, and an action
 * about silence — three related things, not one.
 *
 * Storing them together makes that failure inexpressible. There is no key by
 * which a tip from one lesson can reach a devotional from another, because the
 * bundle is the unit that is fetched.
 *
 * ── The standard each part is held to ───────────────────────────────────────
 *
 *   DEVOTIONAL  Explains the identity through THIS verse, in situations a
 *               person actually meets — work, family, money, conflict, prayer.
 *               Three to five sentences. Never a paragraph that would work for
 *               another identity with the noun swapped.
 *   TIP         Guidance for carrying the identity through the day, and it must
 *               say WHY that guidance works. A tip that only issues an
 *               instruction is the thing this structure replaced.
 *   ACTION      One step, specific enough to know when it is done, small
 *               enough to finish today, and unmistakably the same lesson.
 *
 * The same verse under a DIFFERENT identity gets its own bundle. James 1:19
 * belongs to five identities here; what it asks of someone becoming Patient is
 * not what it asks of someone becoming a Better Listener.
 */
export type ContentBundle = {
  devotional: string;
  tip:        string;
  action:     string;
};

/** identity → scripture id → the one lesson written for that pairing. */
export type IdentityBundles = Partial<Record<IdentityWord, Record<string, ContentBundle>>>;

export const CONTENT_BUNDLES: IdentityBundles = {
  Patient: {
    p011: {
      devotional: "Proverbs ties being slow to anger directly to understanding — the delay is not politeness, it is comprehension catching up. A quick temper is called exalting folly because it acts before it knows what is actually happening. Patience buys you the seconds in which the real situation becomes visible. Most of what you would have said in the first moment turns out to be about something else.",
      tip: "Patience is understanding arriving before your reaction does. A quick answer tells everyone how little you knew.",
      action: "Pick the person who most reliably irritates you — a colleague, a teenager, a parent — and the next time it happens, ask one clarifying question before you respond at all.",
    },
    p012: {
      devotional: "Discretion here is the ability to see an offence clearly and decide it does not need collecting — Proverbs calls overlooking it a person's glory, not their weakness. Notice it does not say pretend it did not happen; it says choose not to press it. That is a strength, because only someone secure enough to absorb a slight can let one go. Every offence you decline to carry is weight you are not dragging into tomorrow.",
      tip: "Patience is letting a small offence go unpressed. Nothing you decline to pick up has to be carried tomorrow.",
      action: "Think of one small slight you are still holding from this week — a tone, a forgotten thing, a comment. Decide now that it is closed, and do not raise it even if the opportunity comes.",
    },
    p004: {
      devotional: "Better than the mighty is an extraordinary comparison — Proverbs rates ruling your own spirit above taking a city. It means the hardest territory you will govern is yourself, and the victory nobody applauds is the largest one available. Patience is that rule exercised in real time. It is also learnable, which is why Scripture frames it as something you take rather than something you have.",
      tip: "Patience is the quiet win nobody records. Ruling yourself is rated above taking a city, and it is harder.",
      action: "Choose one small daily irritation you always lose to, name it before it happens, and deliberately govern your reaction to it once today.",
    },
    ver_04: {
      devotional: "Impatience almost always begins as a failure of listening. We answer what we assumed rather than what was actually said, and then defend the answer. James puts hearing first for a practical reason: you cannot be patient with a version of someone you invented in four seconds. Slow down enough to hear the whole thing and most of the frustration dissolves before it forms.",
      tip: "Patience begins in the ears. Hear the whole thing and most of what you were about to say turns out to be unnecessary.",
      action: "In your next real conversation, let the other person finish completely, then say back what you heard before you offer your own view.",
    },
    ver_11: {
      devotional: "Be still and know is not advice for a calm day — the psalm it comes from is about nations raging and mountains falling into the sea. Stillness there is a deliberate act performed inside upheaval, and the knowing follows it rather than preceding it. Patience often feels like doing nothing, which is exactly why it takes strength. What is actually happening is that you are refusing to force an outcome God has not yet given.",
      tip: "Patience is staying still when everything in you wants to force the outcome. Stillness is where you find out God is God and you are not.",
      action: "Take the situation you keep trying to solve and sit with it for five minutes without planning, researching, or messaging anyone about it.",
    },
    ver_33: {
      devotional: "Love is patient is the first thing Paul says about love, before kind, before anything else — the order suggests patience is where love is tested first. It is listed as an action rather than a feeling, which makes it available on days you feel nothing warm at all. Patience is love continuing to show up after the point where it would be reasonable to stop. That is precisely why it is the first word: everything after it depends on staying.",
      tip: "Patience is love that keeps showing up after it stops being easy. It is listed first because everything else needs time.",
      action: "Identify the person whose slowness or repetition genuinely wears on you, and give them your unhurried attention once today without signalling that you are waiting.",
    },
    ver_05: {
      devotional: "Let us not grow weary in doing good treats weariness as expected rather than as a failure — Paul is writing to people already tired. The promise attached is a harvest in due season, which admits the season is not now. Patience here is agricultural: you keep doing the right thing across a gap you did not choose the length of. If you do not give up is the only condition.",
      tip: "Patience is doing good again with nothing yet to show for it. The harvest has a season; it just is not this one.",
      action: "Name the good thing you have quietly stopped doing because nothing came of it, and do it once today without checking whether it worked.",
    },
    ver_35: {
      devotional: "To everything there is a season names something we resist: that timing is not ours to set. Ecclesiastes lists seasons of tearing down and building up as equally real, which removes the assumption that only the pleasant ones are legitimate. Patience is the willingness to be in the season you are actually in rather than the one you wanted. It also quietly promises that this one will end.",
      tip: "Patience is living in the season you were given rather than the one you ordered. Seasons end, including this one.",
      action: "Write in one sentence what season you are actually in, and make one decision today that fits that season rather than the one you wish you were in.",
    },
  },
  "Slow to Anger": {
    ver_04: {
      devotional: "Anger rarely arrives out of nowhere; it is usually the compound interest on not listening and speaking too soon. James is not asking you to feel less, he is asking you to reorder. God describes Himself with this same phrase, so this is imitation rather than temperament.",
      tip: "Being slow to anger starts one step earlier, at being quick to hear. Most tempers are a listening problem in a louder coat.",
      action: "In the next conversation that starts to heat up, deliberately do the first two — hear it fully, wait before speaking — and see what happens to the third.",
    },
    ver_40: {
      devotional: "Proverbs makes patience a form of intelligence, not of mildness. The hasty temper is called folly because it commits you to a position before the facts are in. Understanding is what the delay buys: motive, context, the part of the story you had not heard. Anger is rarely wrong about something being off; it is usually wrong about what.",
      tip: "A slow temper is not a mild personality; it is a clear head. Speed only ever displays what you had not yet understood.",
      action: "The next time you feel the surge, write down in one line what you think happened, then ask the person whether that is what happened.",
    },
    p004: {
      devotional: "Proverbs sets self-rule above conquest, which reorders what strength means. Taking a city is external and finite; ruling your spirit is internal and daily. Nobody sees this victory, which is what makes it a matter of character rather than reputation. It is also the one battle where losing costs the people closest to you the most.",
      tip: "Governing your own reaction outranks conquering anything else. It is the one victory your family will actually feel.",
      action: "Pick the one provocation that reliably beats you — a name, a topic, a time of day — and win that specific battle once today.",
    },
    p021: {
      devotional: "A fool vents all his feelings, but a wise man holds them back — Proverbs is not condemning the feelings, it is describing what you do with them. Venting is presented as the easy option, and the verse quietly notes who takes it. Holding back is not suppression; it is choosing the moment and the words rather than being chosen by them. What you withhold now you can still say later, better.",
      tip: "Wisdom is not feeling less; it is holding some of it back. What you keep today you can still say tomorrow, better.",
      action: "When you feel the urge to vent about someone today, wait until evening. If it still needs saying then, say it to the person rather than about them.",
    },
    p030: {
      devotional: "Proverbs draws a straight line from speech to the trouble that follows it. Most damage in anger is done in a sentence that took two seconds and lasts years. Guarding is active language: a gate someone is standing at, not a door that happens to be shut. The trouble you avoid this way is invisible, which is why the discipline goes unrewarded.",
      tip: "Guard the mouth and you spare yourself the trouble. Almost everything anger costs you arrives through a sentence.",
      action: "Identify the sentence you can already feel forming about someone, and deliberately do not say it today.",
    },
    ver_24: {
      devotional: "Proverbs pairs the two, so slowness and letting go are one movement. Overlooking is a decision made after seeing clearly, not a failure to notice. It is called glory because it costs you the satisfaction of being visibly right. Every offence you decline to prosecute is one you are not carrying tomorrow.",
      tip: "Discretion is choosing not to press what you would be entitled to press. That choice is called a glory, not a loss.",
      action: "Choose one thing you could legitimately raise with someone this week, and decide to let it go without mentioning that you did.",
    },
    ver_06: {
      devotional: "Proverbs presents this as cause and effect, which makes gentleness a technique as much as a virtue. Your tone is one of the few variables you fully control in a heated exchange. The soft answer is not weakness; it is the deliberate refusal to add fuel that was offered to you. It also tends to end the argument faster than winning it would.",
      tip: "Your tone decides where the other person's anger goes. A gentle answer sends it somewhere other than back at you.",
      action: "In the next tense exchange, lower your volume by a step instead of raising it, and notice what the other person does.",
    },
    ver_41: {
      devotional: "Patience appears in Paul's list of the Spirit's fruit, which places it among things that grow rather than things you summon. That explains why the same provocation can find you inflamed one year and settled the next — something in you is being cultivated. Fruit also takes a season; you are not failing because it is not instant. What you can do is stay planted and stop uprooting yourself every time you react badly.",
      tip: "Patience grows; it is not summoned. Expect a season for it rather than a decision.",
      action: "Think of one situation you handle better now than you did two years ago, and let that be your evidence when you lose your temper today.",
    },
  },
  "Better Listener": {
    ver_04: {
      devotional: "Swift to hear comes first in James's list, and everything after it depends on that priority — most people are swift to speak and slow to hear, exactly reversed. Being swift to hear means moving toward someone's words with the same eagerness you normally bring to your own. It is a form of respect: it says what you are about to say is worth my full attention. Listening well also does the work of the other two commands, because it is hard to speak rashly about something you actually understood.",
      tip: "Listening is meant to be the fastest thing you do. Speaking and reacting are both told to wait.",
      action: "In one conversation today, be the first to listen rather than the first to respond, and do not prepare your reply while they talk.",
    },
    ver_21: {
      devotional: "Proverbs is unusually blunt, naming it twice. The failure is not disagreement but sequence: replying to a version of the matter you invented before it was finished. Most arguments are two people answering things neither of them said. Hearing it fully costs you nothing but the urge to be quick.",
      tip: "Answering before you have heard is named folly, not impatience. You cannot reply well to a sentence that has not finished.",
      action: "Let one person finish completely today, then ask a second and a third question before you offer any opinion at all.",
    },
    rel_18: {
      devotional: "Proverbs frames listening as something owed across a lifetime, not just in childhood. The instruction to keep listening when a parent is old assumes the temptation is to stop. Their story holds things about you that you cannot access any other way. Listening here is honour made practical.",
      tip: "Listening to your parents is not a childhood duty that expires. It gets more necessary as they get older, and harder.",
      action: "Ask a parent or older relative one question about a period of their life you know nothing about, and let the answer run long.",
    },
    rel_19: {
      devotional: "Hear, my son, your father's instruction, and do not forsake your mother's teaching — Proverbs opens its whole appeal with hear, treating listening as the doorway to wisdom rather than one skill among many. What is being described is not obedience but receptivity: a willingness to be shaped by someone who has gone before you. Instruction you refuse to hear cannot help you however true it is.",
      tip: "Wisdom begins with a word you can only obey by going quiet. What was taught to you is worth keeping hold of.",
      action: "Take one piece of guidance you were given recently and receive it today without explaining your reasons for not following it.",
    },
    p902: {
      devotional: "Proverbs makes teachability the thing that separates the wise from everyone else, and listening is how it operates. The wise person gains from correction because they hear it as information rather than as attack. That reaction is a choice, made in the first two seconds. Being a better listener means being genuinely reachable by what you did not want to hear.",
      tip: "Instruction only compounds for people who take it. The wise get wiser because they kept listening after they were competent.",
      action: "Take one piece of feedback today and respond with thank you and nothing else — no context, no explanation, no correction of the record.",
    },
    p001: {
      devotional: "The wise in heart accept commands, but a chattering fool comes to ruin — Proverbs sets receiving against filling the air, which is the essential contrast in listening. Chatter is not just talking too much; it is a way of never being reached. There is a kind of talking that exists specifically to prevent hearing. Silence is not the goal either — accepting is.",
      tip: "A heart that accepts instruction outlasts a mouth that never stops. Chatter is how people avoid being reached.",
      action: "Notice once today when you are talking to avoid taking something in, and stop mid-sentence.",
    },
    p051: {
      devotional: "Proverbs describes correction as life-giving, which is not how it feels in the moment. Heeding is more than hearing; it is letting what was said change something. The promise is belonging: this is how you end up among people worth being among. Listening of this kind is rare enough to be formative.",
      tip: "An ear that can take correction keeps you alive to your own faults. It is also how you end up among wise people.",
      action: "Act today on one correction you were given and quietly filed away without doing anything about.",
    },
    ver_37: {
      devotional: "Proverbs uses a deliberately unflattering word, because the failure is self-inflicted. The person who cannot hear correction has capped their own growth at whatever they already know. Loving instruction is not enjoying being wrong; it is wanting the truth more than wanting to be right. Listening is where that preference becomes visible.",
      tip: "Loving correction is loving knowledge in the packaging it actually comes in. Refusing it caps you at what you already know.",
      action: "Ask one person whose view of you you have been avoiding what they think you are getting wrong, and do not defend yourself.",
    },
  },
  Faithful: {
    ver_29: {
      devotional: "Jesus makes the small thing the test, not the rehearsal for the test. Faithfulness is measured where nobody is checking, because that is where your actual character is operating. The verse assumes you want to be trusted with more; it simply reorders how that happens. Nothing about the little thing is preparation — it is already the real thing.",
      tip: "Faithfulness is the same in small things as in large ones. What you do with a little is not practice, it is the report.",
      action: "Take the small task you were planning to do adequately today and do it properly instead — the one nobody will check.",
    },
    p024: {
      devotional: "Proverbs assumes the falling, which is the mercy in it. Faithfulness is not an unbroken record; it is the rising, repeated. The contrast drawn is not with people who never fall but with those who stay down. That means a failure this week does not disqualify you from being faithful; refusing to get back up would.",
      tip: "Faithfulness is measured in how many times you get back up, not in never going down. Seven falls, seven risings.",
      action: "Resume today the one good practice you dropped after the last time you let yourself down, without waiting for a cleaner starting point.",
    },
    p038: {
      devotional: "Proverbs sets wanting against doing, and only one of them arrives anywhere. Faithfulness is desire that survived contact with a Tuesday. The diligent person is not more motivated; they are simply still going after motivation left. That gap between wanting and doing is where this identity actually lives.",
      tip: "Wanting something is not the same as being faithful to it. Desire on its own comes back empty-handed every time.",
      action: "Pick the intention you have been carrying for weeks without moving on, and take the first concrete step today.",
    },
    ver_47: {
      devotional: "Proverbs names the excuse rather than the failure, because the excuse is always available and usually true. It was genuinely cold. Faithfulness does the work in conditions that would justify not doing it, which is what separates it from enthusiasm. The harvest referenced is simply what follows, stated without drama.",
      tip: "Faithfulness ploughs in cold weather. Every excuse for skipping it is real, and the harvest is unmoved by that.",
      action: "Do the thing today whose conditions are genuinely unfavourable — you are tired, it is late, you do not feel like it — and do it anyway.",
    },
    ver_16: {
      devotional: "The plans of the diligent lead surely to abundance, but everyone who is hasty comes only to poverty — Proverbs is contrasting steadiness with speed, not effort with laziness. Haste here is the desire to arrive without travelling. Faithfulness is willing to be slow because it trusts that accumulation is real. The word surely is doing quiet work: this is presented as reliable rather than as guaranteed to be quick.",
      tip: "Steady beats fast. Faithfulness makes plans; haste just wants to have arrived.",
      action: "Choose the slower, more thorough method today on one task where you were about to take the shortcut.",
    },
    ver_12: {
      devotional: "Paul relocates the audience, which changes work nobody will ever assess. Faithfulness needs this, because most faithful work is unobserved by anyone who could reward it. Once the audience is God, the invisible task and the visible one are worth the same care. That is a relief as much as a standard.",
      tip: "Faithfulness works the same whether or not anyone is watching, because the audience never changes. That is the standard and the relief.",
      action: "Identify the part of your work nobody inspects, and do that part today with the same care as the part that gets reviewed.",
    },
    p047: {
      devotional: "Proverbs observes that character shows early and shows through action. You are being read by what you repeatedly do, not by what you intend. Faithfulness is simply that reading coming out consistent over time. It is also strangely freeing: you do not have to explain yourself if your pattern speaks.",
      tip: "You are known by what you do, and it starts earlier than you think. A pattern speaks for you where a promise cannot.",
      action: "Let one action today carry the message about yourself that you have been trying to convey in words.",
    },
    p039: {
      devotional: "In all labour there is profit, but idle chatter leads only to poverty — Proverbs is blunt about the difference between talking about work and doing it. Faithfulness is unglamorous by definition; it produces rather than discusses. The verse does not promise the profit will be immediate or large, only that labour is where it comes from. Talking is easier and feels productive, which is the trap.",
      tip: "There is profit in work and none in talking about it. Faithfulness is the difference between the two.",
      action: "Spend on the actual task the time you would have spent today explaining, planning, or discussing it.",
    },
  },
  Trusting: {
    ver_01: {
      devotional: "Trust in the Lord with all your heart, and lean not on your own understanding — the second half assumes your understanding is genuinely limited, not merely inconvenient. Leaning is a weight-bearing word: it describes where you actually rest when you stop bracing. Trust does not mean you stop thinking; it means your thinking stops being the foundation. All your heart rules out the hedge of trusting mostly.",
      tip: "Trusting with all your heart means the hedge comes out too. Your own understanding is worth having and it will not hold your weight.",
      action: "Name the one situation where your own analysis has run out, and say out loud that you are handing it over rather than solving it again tonight.",
    },
    p201: {
      devotional: "Proverbs makes wisdom something received rather than achieved. That is a trust posture: you ask because you accept that you do not already have it. It also means the shortage you feel is not a verdict on you, it is an invitation. Trust is what makes asking possible without embarrassment.",
      tip: "Wisdom is given, not generated. What you lack you are allowed to ask for.",
      action: "Take one decision you are facing and ask God for wisdom about it before you ask another person.",
    },
    ver_23: {
      devotional: "Jesus does not deny that tomorrow will have trouble; He says it will have its own. Trust is the decision to carry today's portion only. Anxiety is largely the attempt to feel the weight of a day you have not been given grace for yet. The command is oddly practical: sufficient to the day is its own trouble.",
      tip: "Trust refuses to borrow tomorrow's trouble today. Tomorrow will handle its own, and you have not been given grace for it yet.",
      action: "Write down the worry that belongs to a day that has not arrived, and deliberately set it down for today.",
    },
    p3001: {
      devotional: "Proverbs pairs the reliability of what God says with protection for those who lean on it. A shield is not the absence of attack; it is what stands between you and it. Trust here rests on God's word being true rather than on circumstances being calm. That is a foundation that does not move when the situation does.",
      tip: "Trust rests on what God said, not on how the day looks. A shield does not stop the arrow being fired.",
      action: "Take God at His word today on one thing you have been quietly hedging, and act as though it is true.",
    },
    ver_50: {
      devotional: "Rest in the Lord, and wait patiently for Him — the psalm places rest and waiting together, which is not how waiting usually feels. Most waiting is agitation with nothing to do. Trust converts it into rest by changing who is responsible for the outcome. The rest of that psalm is honest that other people appear to be doing fine without waiting on anyone.",
      tip: "Trust is resting while someone else appears to be winning. Fretting is the work you do instead of waiting.",
      action: "Wait on one situation today without filling the wait with attempts to force it — no extra message, no extra call.",
    },
    ver_38: {
      devotional: "Peter makes trust and humility the same movement. Under is the operative word: it describes accepting a position rather than negotiating one. Due time is unspecified on purpose, and that is the part trust has to carry. Being lifted is God's business; staying under is yours.",
      tip: "Trust takes the lower place on purpose and leaves the timing alone. Being raised is not your department.",
      action: "Accept a lower position gracefully today — let someone else lead, decide, or be credited — without arranging your own recognition.",
    },
    p044: {
      devotional: "Commit your works to the Lord, and your thoughts will be established — Proverbs puts the committing first and the settled mind second, which reverses how we usually want it. We want to feel certain and then commit. Trust hands over the work before the clarity arrives, and the clarity follows. Establish is a building word: something becomes stable that was not.",
      tip: "Commit the work first and the mind settles afterwards. We want that order reversed, and it does not come that way.",
      action: "Hand over one project you have been gripping, then notice at the end of today whether your thinking about it has changed.",
    },
    ver_39: {
      devotional: "Renewal is tied to waiting, which sounds like the opposite of a strategy. The images Isaiah reaches for are not grand flight but walking and not fainting — the ordinary endurance most days actually require. Trust is what makes waiting restorative instead of depleting. The strength is given rather than summoned, which means the waiting is the work.",
      tip: "Trust waits until strength arrives instead of manufacturing it. What comes back is enough to walk with, which is what most days need.",
      action: "Before you try to manufacture the energy for the hard thing today, spend five minutes asking God for it instead.",
    },
  },
  Obedient: {
    ver_27: {
      devotional: "Faith without works is dead — James is not adding works to faith, he is saying a faith that never moves was never alive. Obedience is the evidence, not the payment. That reframes it kindly: you are not earning anything, you are showing that something is real. Dead is a strong word and a deliberate one.",
      tip: "Obedience is what a living faith looks like from outside. Belief that never moves has no way of proving it is there.",
      action: "Take one belief you genuinely hold and put it into an action today that someone else could actually observe.",
    },
    ver_03: {
      devotional: "Micah's point is that the requirement was never obscure; it was simply demanding. Obedience here is not decoding a hidden will but doing the plain thing in front of you. Acting justly, loving mercy and walking humbly are all relational rather than ritual — they only happen where other people are. Most days the question is not what God wants but whether you will do the part you already know.",
      tip: "What is required was never hidden, only hard. Justice, mercy and humility are all things you do where other people are.",
      action: "Pick whichever of the three is weakest in how you actually live, and do it once deliberately today.",
    },
    ver_25: {
      devotional: "The psalmist calls God's word a lamp to his feet and a light to his path — a lamp shows the next step, not the whole road, which is precisely how obedience works. You are given enough light to move, not enough to remove the need for trust. Waiting for the full route before obeying is a way of not obeying. The image assumes you are already walking.",
      tip: "God's word lights the next step, not the whole path. Obedience is moving on that much.",
      action: "Take the one next step you can currently see, today, instead of waiting until the whole plan is clear.",
    },
    p101: {
      devotional: "The fear of the Lord is the beginning of knowledge — Proverbs makes reverence the starting point rather than the conclusion. Obedience begins with knowing who is speaking; everything else follows from that. Fear here is not terror but the accurate weight given to God. Without it, commands become suggestions to be weighed against preference.",
      tip: "Obedience begins with who is speaking. Take that away and every command becomes a suggestion.",
      action: "Obey something today on the basis of who asked rather than whether you are persuaded it is the best idea.",
    },
    p014: {
      devotional: "He who covers his sins will not prosper, but whoever confesses and forsakes them will have mercy — Proverbs pairs confessing with forsaking, and obedience lives in the second word. Admission without change is only half of what is described. Mercy is promised, not withheld, which makes honesty safe rather than dangerous. Covering is exhausting in a way most of us underestimate.",
      tip: "Concealing costs more than confessing, and mercy waits on the other side. Renouncing is the half that makes the admission real.",
      action: "Name one thing you have been managing rather than turning from, and take a concrete step away from it today.",
    },
    p040: {
      devotional: "Proverbs is describing self-justification as the default setting, not as an occasional lapse. Obedience requires an external standard precisely because our internal one always clears us. The weighing is God's, which removes it from your judgement and from everyone else's. That is a relief once you stop resisting it.",
      tip: "Everyone's way looks right to them, which is why yours needs weighing by someone else. Obedience submits to a measure you did not set.",
      action: "Take one decision you have already justified to yourself and submit it today to someone whose judgement you trust.",
    },
    ver_48: {
      devotional: "Paul takes the most ordinary actions available and puts them in scope. Obedience is not confined to religious moments; it is the orientation of unremarkable ones. This makes most of your day available rather than irrelevant. It also means there is no neutral zone where the question does not apply.",
      tip: "Even eating and drinking are in scope. Obedience is the direction of ordinary hours, not the content of religious ones.",
      action: "Choose one entirely ordinary task today and do it deliberately as an offering rather than as a chore.",
    },
    p020: {
      devotional: "Proverbs sets the two side by side with unusual force. Obedience in speech is where it is tested most often, because small untruths are the cheapest available shortcut. Delight is a warm word for something as plain as accuracy. Truthful dealing is obedience made continuous rather than occasional.",
      tip: "Truthful dealing is where obedience gets tested most often. Small lies are the cheapest shortcut on offer.",
      action: "Be exact today in the one place you usually shade the story your way — the expense, the timeline, the reason you were late.",
    },
  },
  Prayerful: {
    ver_44: {
      devotional: "Paul's alternative to anxiety is not calm, it is prayer. Everything is deliberately total; nothing is too small or too large to bring. Thanksgiving is included because gratitude changes the posture of the asking. What is promised afterwards is peace guarding you, not necessarily the circumstance changing.",
      tip: "Prayer is what replaces anxiety, not calm. What comes back is peace standing guard, whatever happens to the circumstance.",
      action: "Take the specific worry you have been looping on and turn it into an actual spoken request today, out loud.",
    },
    p901: {
      devotional: "Prayer starts here, with who God is rather than what you need. Knowing Him is named as understanding itself, which reframes prayer as relationship before request. Beginning implies everything else builds on it. A prayer life without this becomes a list.",
      tip: "Prayer starts with knowing who God is. Skip that and it becomes a list.",
      action: "Start your praying today by saying who God is for two minutes before you say what you want.",
    },
    p041: {
      devotional: "The fear of the Lord is the instruction of wisdom, and before honour is humility — Proverbs puts humility ahead of anything worth receiving. Prayer is inherently humble: it is the admission that you are not the source. That is why it is difficult for capable people. Before is doing the sequencing work in that verse.",
      tip: "Prayer is humbling by design: it admits you are not the source. Capable people find it hardest for exactly that reason.",
      action: "Pray today about the specific thing you have been handling entirely on your own competence.",
    },
    p016: {
      devotional: "Without counsel plans fail, but in the multitude of counsellors they are established — Proverbs commends seeking counsel, and prayer is the first place that happens. Bringing a plan to God is asking for counsel from the one who sees what you cannot. It also slows a decision down enough for wisdom to arrive. Established is a stability word, not a speed word.",
      tip: "Plans fail without counsel, and prayer is the first counsel available. It also slows the decision enough for wisdom to catch up.",
      action: "Take one decision to God today before you take it to anyone else, and wait a day before acting.",
    },
    p010: {
      devotional: "Proverbs describes the closed loop of self-consultation. Prayer breaks that loop by introducing someone who is not you. Heeding goes past hearing: it assumes the answer may actually alter what you do. Most of us pray after deciding.",
      tip: "Praying after you have decided is announcing, not asking. Wisdom listens before the verdict.",
      action: "Pick a decision you have not settled yet and pray about it today, before you have made up your mind rather than after.",
    },
    p003: {
      devotional: "Proverbs is about conversation, and prayer is conversation. Much praying is talking without pausing to listen. Listening in prayer is unhurried and mostly silent, which is why it gets skipped. The verse implies the answer improves enormously once you have actually heard.",
      tip: "Prayer is a conversation, and most of us skip our half of the listening. Answering first is folly here too.",
      action: "Spend part of your prayer today saying nothing at all — set a timer for three minutes and just listen.",
    },
    ver_07: {
      devotional: "Jesus makes attention the evidence of affection. What you pray about reveals what you actually value, more honestly than what you would claim. That makes prayer diagnostic as well as relational. It is worth noticing what never appears in your praying.",
      tip: "What you pray about shows where your treasure actually is. Notice what never comes up.",
      action: "Notice what your mind keeps returning to today, pray about that specifically, and be honest with God about why it has such a hold.",
    },
    p046: {
      devotional: "Even a fool is counted wise when he holds his peace — Proverbs makes silence itself valuable, which applies directly to prayer. Restraint creates the space where listening becomes possible. Prayer is one of the few places silence is not awkward. Holding your peace before God is an act of trust, not of emptiness.",
      tip: "Silence in prayer is trust, not emptiness. Shutting your mouth is what makes room to hear.",
      action: "Set a timer for two minutes today and be quiet before God before you say anything at all, including thank you.",
    },
  },
  Courageous: {
    ver_45: {
      devotional: "Paul names what replaces fear, and it is notably three things rather than bravado. A sound mind is included, which means courage is clear-headed rather than reckless. Fear is described as not from God, which does not mean you will not feel it. Courage is acting out of what you were given instead of what you feel.",
      tip: "Courage is not the absence of fear but the presence of what was given instead: power, love, a steady mind. None of those are feelings you have to work up.",
      action: "Do the one thing fear has been vetoing this week — the conversation, the application, the appointment — using the clarity you already have.",
    },
    ver_42: {
      devotional: "Courage here is visibility, which is a specific kind of fear to overcome. Hiding is safer and Jesus rules it out. The purpose given is not your reputation but God's, which takes the pressure off performing. Being seen is the risk being asked of you.",
      tip: "Courage is letting your work be seen when hiding would be easier. A light under cover is not modesty, it is waste.",
      action: "Do the right thing today somewhere it will be noticed, rather than only where it is comfortably private.",
    },
    p019: {
      devotional: "A good name is rather to be chosen than great riches — Proverbs makes integrity worth more than gain, and courage is what pays that price. Choosing your name over an advantage usually costs something concrete and immediate. The verse assumes the trade will be genuinely tempting. Courage is what makes the long view actionable in a short moment.",
      tip: "Courage is choosing your name over the money when both are genuinely on the table. A reputation costs something to keep.",
      action: "Decline today the shortcut that would gain you something and cost you only your own integrity.",
    },
    ver_30: {
      devotional: "Proverbs makes confession the route to mercy, and it takes courage because it forfeits the version of yourself that other people currently hold. Covering feels like protection and functions as a slow leak — the effort of maintaining it never ends, and it grows. Mercy is what is on the other side, which is worth knowing before you speak. This is one of the bravest ordinary things available to anyone.",
      tip: "Courage is choosing honesty even when hiding feels safer. What you bring into the light can begin to heal.",
      action: "Tell one true thing about yourself today that you have been carefully managing — to your spouse, a friend, or someone you have been performing for.",
    },
    ver_10: {
      devotional: "Resisting conformity requires courage because the pressure is constant and mostly invisible. Paul locates the change in your mind, meaning it starts before anyone can see it. Being different is rarely dramatic; it is usually declining what everyone else accepted. Renewing is ongoing rather than once.",
      tip: "Courage is declining what everyone around you has already accepted. It rarely looks dramatic, and it always starts in your own head.",
      action: "Decline one thing today that you would normally go along with simply because everyone around you already had — a joke, a purchase, an assumption.",
    },
    p201: {
      devotional: "Courage that is not informed is just risk. Proverbs supplies the other half: you can ask for what you need to act well. That makes bold action and careful thought allies rather than opposites. The source is outside you, which is why courage does not depend on feeling clever.",
      tip: "Courage without wisdom is just risk. Ask for what you need before you act, not after.",
      action: "Before you do the brave thing this week, spend five minutes today asking God for wisdom about how to do it.",
    },
    p047: {
      devotional: "Even a child is known by his deeds — courage eventually shows up in the record, not in the intention. Proverbs observes that action is what people read. Bravery you never act on leaves no trace and forms nothing in you. The verse is not harsh, just observant.",
      tip: "Courage that never becomes a deed leaves nothing behind. You are known by what you did, not by what you were willing to do.",
      action: "Take one courageous action today in place of the several you have been thinking about, and pick the one you have been postponing longest.",
    },
    p040: {
      devotional: "Courage includes the willingness to have your motives examined. It is easy to call stubbornness bravery. Letting God weigh it is safer than letting yourself, because you will always clear yourself. That examination is what keeps courage from becoming ego.",
      tip: "Courage lets its motives be weighed by someone other than you. Stubbornness feels identical from the inside.",
      action: "Ask yourself honestly today whether the brave thing you are planning is actually for the reason you have been giving.",
    },
  },
  Hopeful: {
    ver_18: {
      devotional: "No discipline seems pleasant at the time, but later it yields a harvest of righteousness — Hebrews is explicit that the good arrives later, which is exactly the gap hope has to cross. It does not pretend the present is fine. Hope is the willingness to believe the harvest language while still in the unpleasant part. Notice it says trained by it, implying the difficulty is doing something rather than merely lasting.",
      tip: "Hope is what carries you across the gap between the hard part and the harvest. Nothing here pretends the hard part is pleasant.",
      action: "Write one sentence today naming what this hard stretch might be training in you, without needing to be certain you are right.",
    },
    ver_41: {
      devotional: "Hope is not in Paul's list of the Spirit's fruit, but joy and peace are, and hope grows in the same soil. That matters because it means hopefulness is cultivated rather than summoned on demand. If your hope feels thin, the question is less about effort and more about what you are rooted in. Fruit also implies seasons, which gives you permission to be in a lean one.",
      tip: "Hope grows in the same soil as joy and peace, which means it is cultivated rather than summoned. Thin hope is a question about roots.",
      action: "Spend ten minutes today on something that feeds you spiritually rather than trying harder to feel hopeful.",
    },
    p025: {
      devotional: "Wealth gotten by vanity shall be diminished, but he who gathers by labour shall increase — Proverbs describes slow accumulation as the thing that actually holds. Hope works the same way: it is built by small deposits rather than by one dramatic conviction. Quick hope, like quick money, tends to evaporate under pressure. Increase is gradual language, and deliberately so.",
      tip: "Hope built in small deposits lasts. Anything gathered quickly tends to leave the same way.",
      action: "Make one small concrete deposit today toward what you are waiting on, however unimpressive it looks from outside.",
    },
    p006: {
      devotional: "The plans of the diligent lead surely to abundance — Proverbs attaches hope to planning rather than to wishing. Hope that never becomes a plan stays a mood. The diligent person is hoping with their hands. Surely is measured language: reliable, not instant.",
      tip: "A wish becomes hope the moment it acquires a next step. Diligence is what wanting looks like when it grows hands.",
      action: "Turn one hope into a concrete next step today, with a date attached and written somewhere you will actually see it again.",
    },
    p050: {
      devotional: "Prepare your work outside, and make it fit for yourself in the field; and afterwards build your house — Proverbs puts the groundwork before the visible result. Hope is often impatient with the outside work because nobody sees it. But building on an unprepared field is how hope collapses later. Afterwards is the promise embedded in the order.",
      tip: "Hope does the unglamorous groundwork first. Build the house before the field is ready and it will not stand for long.",
      action: "Do one piece of unglamorous preparation today that the thing you are hoping for actually requires.",
    },
    p032: {
      devotional: "Proverbs treats haste and hope as easily confused. Rushing toward what you want can take you straight past it, and the cost is named as predictable rather than possible. Hope holds the destination while accepting the pace. Wanting something badly is not the same as being ready for it.",
      tip: "Hope holds the destination and accepts the pace. Rushing toward what you want is how people go straight past it.",
      action: "Slow down today on the one thing you have been trying to force, and take no action on it for twenty-four hours.",
    },
    ver_23: {
      devotional: "Do not worry about tomorrow, for tomorrow will worry about itself — Jesus draws a boundary that hope depends on. Anxiety and hope both look forward; the difference is who is carrying the day. Hope can afford to look ahead precisely because it is not carrying what has not arrived. Sufficient for the day is its own trouble is an oddly comforting sentence.",
      tip: "Hope and worry both look at tomorrow; only one of them is carrying it. Today has enough of its own.",
      action: "Look forward today about one thing without borrowing tomorrow's weight to do it — plan it, then put it down.",
    },
    p024: {
      devotional: "Proverbs assumes the falling rather than treating it as failure — and assumes the getting up again too. Hope is what makes rising conceivable after the fifth fall rather than only the first. The number is not softened and the difficulty is not denied. What is refused is the idea that going down is where the story ends.",
      tip: "Hope assumes there will be a next time, and a rising after it. Falling is in the description, not the failure.",
      action: "Get up again today in the specific area where you most recently went down, and take the smallest possible step rather than restarting perfectly.",
    },
  },
  Kind: {
    ver_34: {
      devotional: "Whatever you want people to do to you, do also to them — Jesus makes kindness concrete by giving it a measurement you already own. You do not need to guess what would help; you know what you would want. It also removes the excuse of not knowing how. The instruction is active, not restraining: do, rather than refrain.",
      tip: "Kindness never has to guess what would help; you already know what you would want. That removes the last excuse.",
      action: "Do for someone today the specific thing you would want done for you if you were in their situation.",
    },
    p043: {
      devotional: "The generous soul will be made rich, and he who waters will also be watered — Proverbs describes kindness as circulating rather than depleting. That is counterintuitive when kindness costs you time you do not have. The watering image is agricultural and unhurried; nothing returns immediately. Kindness is presented as participation in something that comes back around.",
      tip: "Kindness circulates rather than drains. What you pour out finds its way back, though rarely on your schedule.",
      action: "Water someone else's situation today — an hour, a favour, a piece of help — without calculating what comes back.",
    },
    ver_31: {
      devotional: "Paul makes kindness a matter of speech before it is a matter of deeds. Edification is building; the test of a sentence is whether it constructs anything. Most unkindness is verbal and casual rather than deliberate. Imparting grace to the hearers is the stated aim.",
      tip: "Kindness asks one question of a sentence: does this build anything. Most unkindness is careless rather than cruel.",
      action: "Say the thing that builds someone today rather than the accurate thing that would only land.",
    },
    p002: {
      devotional: "A soft answer turns away wrath — Proverbs presents gentleness as kindness under pressure, which is where it is hardest. The soft answer is not weaker; it changes the outcome. Kindness in conflict is a decision made before you know whether it will be reciprocated. It also spares you the aftermath of the harsh word.",
      tip: "Kindness under pressure is a gentle answer decided on before you know whether it will be returned. It also ends the argument faster.",
      action: "Choose the person who has been short with you this week and do something genuinely helpful for them today, without mentioning it.",
    },
    ver_36: {
      devotional: "Paul ties kindness to endurance, which is a less appealing version than the greeting-card one. Bearing with implies the person is genuinely difficult. Kindness here is not warmth but the decision to keep the relationship intact. As the Lord forgave you sets the measure uncomfortably high.",
      tip: "Kindness includes bearing with people who are genuinely hard work. That is not warmth; it is a decision to keep the relationship.",
      action: "Bear with the person today whose faults you have been quietly cataloguing, and do not raise any of them.",
    },
    ver_15: {
      devotional: "Let nothing be done through selfish ambition, but in lowliness of mind let each esteem others better than himself — Paul roots kindness in how you rank people, not how you feel about them. Esteeming someone as better is a decision about posture. This is what stops kindness being condescension. It is also genuinely difficult and Paul does not pretend otherwise.",
      tip: "Kindness starts in how you rank people, not in how you feel about them. Rivalry and kindness cannot occupy the same moment.",
      action: "Treat one person today as more important than you in a moment where you could easily have done the reverse.",
    },
    p048: {
      devotional: "Proverbs praises timing as much as content. Kindness that arrives at the wrong moment often lands as pressure. Fitly is about reading the person rather than delivering the line. The image is of something crafted, not spontaneous.",
      tip: "The right word at the right moment is worth more than the right word. Timing is part of the gift.",
      action: "Hold the encouraging thing you want to say until the moment it will actually help, even if that is not today.",
    },
    p031: {
      devotional: "Proverbs makes delay itself the failure. The condition is simply capability: if you can, you should. Most unkindness is not refusal but postponement. In the power of your hand is a narrow and fair test.",
      tip: "Kindness delayed is kindness withheld. The test is not whether you meant to, but whether it was in your power today.",
      action: "Do the good thing you are able to do today rather than intending to get to it later this week.",
    },
  },
  Humble: {
    p009: {
      devotional: "Proverbs treats the pairing as reliable rather than moralising. Pride is expensive because it commits you publicly to positions you cannot later revise. Humility keeps you correctable, and therefore keeps you learning. Wisdom is presented as something that accompanies the humble rather than something they achieve.",
      tip: "Humility keeps you correctable, and correctable is what keeps you learning. Pride is expensive because it commits you in public.",
      action: "Revise a position out loud today rather than defending it further — say I have changed my mind about this.",
    },
    p023: {
      devotional: "Pride goes before destruction, and a haughty spirit before a fall — Proverbs describes sequence, not punishment. Pride removes your ability to see the edge, which is why the fall follows it so reliably. Humility is not thinking less of yourself but keeping your vision unobstructed. The verse is a warning offered as a kindness.",
      tip: "Arrogance blinds you to the drop in front of it, which is why the fall reads as sudden. Seeing clearly is the whole benefit.",
      action: "Ask one person today to tell you what you are not seeing about a situation you are close to.",
    },
    p026: {
      devotional: "Proverbs is not against being praised, only against sourcing it yourself. Self-promotion is exhausting and it quietly devalues the thing being promoted. Humility can wait for recognition or do without it. That patience is what makes the praise worth something when it comes.",
      tip: "Let the praise come from someone else's mouth. Announcing it yourself quietly devalues the thing you are announcing.",
      action: "Leave one accomplishment unmentioned today and let it stand on its own without your commentary.",
    },
    p041: {
      devotional: "Before honour is humility — Proverbs puts them in an order we would prefer reversed. Humility is not a strategy for getting honoured; it is simply where honour comes from. The sequencing is stated as fact rather than as a promise. Trying to shortcut it is what pride actually is.",
      tip: "Humility comes before honour, in that order, every time. Trying to reverse the sequence is what pride actually is.",
      action: "Take the lower position today — the worse seat, the unglamorous task — without arranging for anyone to notice.",
    },
    ver_15: {
      devotional: "In lowliness of mind let each esteem others better than himself — Paul's humility is relational and specific rather than a general low self-estimate. It is about how you rank the person in front of you. Selfish ambition is named as the thing it replaces. This is difficult precisely because it is a real ranking, not a polite fiction.",
      tip: "Humility is a ranking decision about the person in front of you. It is difficult precisely because it is real and not a polite fiction.",
      action: "Defer to someone else's judgement today in an area where you privately think yours is better, and follow their call rather than yours.",
    },
    ver_03: {
      devotional: "Walk humbly with your God — Micah makes humility a way of walking rather than a feeling about yourself. It sits alongside justice and mercy as one of three practical requirements. Walking with implies proximity and pace: you are not setting either. Humility here is directional, not merely modest.",
      tip: "Humility is a way of walking, not a feeling about yourself. Walking with God means you set neither the pace nor the direction.",
      action: "Name the situation you have been pushing hardest, and deliberately leave it entirely alone until this time tomorrow.",
    },
    p010: {
      devotional: "Proverbs describes the closed loop that humility breaks. Everyone's way looks right to them; that is not a character flaw but a condition. Heeding counsel is the deliberate introduction of another view. Wisdom is located in the heeding rather than in the having.",
      tip: "Everyone's own way looks right to them; that is the condition, not the flaw. Humility deliberately lets another view in.",
      action: "Seek counsel today on something you had already settled, and genuinely consider changing course.",
    },
    ver_38: {
      devotional: "Peter makes humility voluntary and the lifting God's business. Under is a chosen position, not an imposed one. Due time is unspecified, which is the part that requires trust. Casting your care on Him follows immediately, tying humility to relief rather than to diminishment.",
      tip: "Humility puts itself under and leaves the lifting to God. The timing is the part that costs you something.",
      action: "Choose the lower position today and stop managing your own elevation — no hint, no mention, no positioning.",
    },
  },
  Honest: {
    p020: {
      devotional: "Proverbs uses unusually strong language on both sides. Delight is a warm response to something as plain as accuracy. Honesty is not merely avoiding falsehood; dealing truthfully covers the whole transaction. Most dishonesty is in the framing rather than the facts.",
      tip: "Honesty is not just avoiding lies; it is dealing truthfully in the whole transaction. Most dishonesty hides in the framing.",
      action: "Describe one thing accurately today where a more favourable framing was easily available to you.",
    },
    p019: {
      devotional: "A good name is to be chosen rather than great riches — Proverbs prices integrity above gain, which is the trade honesty usually presents. A name is built slowly and spent quickly. The verse assumes the riches on offer are real, not imaginary. Loving favour rather than silver and gold sharpens the same point.",
      tip: "A name is built slowly and spent in a sentence. Honesty is what it costs to keep one.",
      action: "Tell the truth today in the one place where a small, undetectable lie would genuinely profit you.",
    },
    p014: {
      devotional: "Proverbs pairs honesty with mercy rather than with punishment. Concealing is described as unprosperous, which is a strangely practical word. The cost of hiding is ongoing and mostly invisible to others. Renouncing is the half that makes confession more than an announcement.",
      tip: "Concealing does not prosper and confessing finds mercy. The exhausting option is the one that feels safest.",
      action: "Stop concealing the one thing that has been quietly costing you, and tell one person about it today.",
    },
    ver_29: {
      devotional: "Jesus states both directions. Small dishonesty is not small; it is a sample. That is why integrity is tested in expense claims and rounding rather than in dramatic moments. The verse treats consistency as the whole point.",
      tip: "What you do with a rounded figure is a sample of what you would do with a large one. Nothing about it is minor.",
      action: "Be exact today in one small figure — a time, a cost, an estimate — that you would usually adjust a little in your own direction.",
    },
    p040: {
      devotional: "Honesty begins internally, because self-justification is the default. You will clear yourself unless something outside you does the weighing. Proverbs is not accusing; it is describing how people work. Being honest with others starts with not deceiving yourself first.",
      tip: "You will always clear yourself, which is why honesty starts inside. Being straight with others begins with not deceiving yourself.",
      action: "Examine one motive today that you have already declared to be fine, and ask whether that is actually true.",
    },
    p027: {
      devotional: "Where there is no wood, the fire goes out, and where there is no talebearer, strife ceases — Proverbs measures honesty partly by what you refuse to carry onward. A great deal of dishonesty is accurate information delivered where it does not belong. Removing the fuel is presented as sufficient; you do not have to fight the fire. Silence is the honest option surprisingly often.",
      tip: "A quarrel dies when nobody feeds it. A great deal of dishonesty is true information carried where it does not belong.",
      action: "Decline today to pass on the true thing about someone that would only cause damage — let the conversation end with you.",
    },
    p501: {
      devotional: "Proverbs describes a life fully observed. That is unsettling and also freeing: there is no version of you that needs maintaining for an audience. Honesty gets easier once the hidden version has no purpose. Ponders is careful, attentive language rather than surveillance.",
      tip: "When every path is already known, the polished version has no audience left to serve. Dropping it is a relief rather than a loss.",
      action: "Close one gap today between how you behave alone and how you behave when someone is watching.",
    },
    ver_12: {
      devotional: "Honesty at work is largely about effort nobody audits. Paul relocates the audience so the unobserved portion matters as much as the reviewed one. This applies to time as much as output. Not for men removes the calculation of who will notice.",
      tip: "Honesty at work is mostly about the effort nobody audits. Working as for the Lord removes the question of who is watching.",
      action: "Give the honest hour today rather than the reported one, and account for your time as it actually went.",
    },
  },
  Disciplined: {
    p038: {
      devotional: "Proverbs is unsentimental about the distance between wanting and doing. Discipline is what carries a desire across that gap. The sluggard is not described as lacking desire; he has plenty. That is the uncomfortable insight in the verse.",
      tip: "Discipline carries a desire across the gap to doing. The sluggard is not short of wanting.",
      action: "Act today on the desire you have been feeling for weeks rather than feeling it again more intensely.",
    },
    p039: {
      devotional: "In all labour there is profit, but idle talk leads only to poverty — Proverbs contrasts doing with discussing. Discipline is unglamorous by nature: it produces without commentary. Talking about a plan can feel like progress, which is precisely the trap named. All labour is inclusive; even the unimpressive kind counts.",
      tip: "All hard work profits; talk about it does not. Discipline is the difference, and it is unglamorous by design.",
      action: "Spend on the actual work today the time you were going to spend planning, discussing, or researching it.",
    },
    p018: {
      devotional: "Proverbs points at something small and consistent rather than at a hero. The ant is praised for storing in summer, which is discipline defined as timing. No overseer is mentioned, which is the whole point: nobody is making her. Self-direction is the quality being commended.",
      tip: "Nobody supervises the ant. Discipline is doing the right thing in the right season without being made to.",
      action: "Do the thing today that nobody is going to check, and do it at the time you said you would.",
    },
    p022: {
      devotional: "Proverbs locates discipline upstream of behaviour. Guarding the heart is the work that makes the visible disciplines possible. With all diligence signals this is active and effortful, not passive. Most behavioural failures were interior long before they were visible.",
      tip: "Discipline guards the heart because everything downstream comes from there. Most visible failures were interior long before.",
      action: "Change one input today — what you watch, read, or scroll before bed — rather than trying harder to change the behaviour it feeds.",
    },
    p024: {
      devotional: "Discipline is not an unbroken streak, it is the returning. Proverbs assumes repeated failure as normal rather than disqualifying. What distinguishes the righteous is not the absence of falling. This protects discipline from perfectionism, which usually ends it.",
      tip: "Getting up again is the skill; staying up was never on offer. Waiting for a clean slate is how most people quit.",
      action: "Restart today the practice you dropped, without waiting for Monday or a cleaner starting point.",
    },
    ver_18: {
      devotional: "No discipline seems pleasant at the time, but painful — Hebrews concedes the point rather than arguing with it. It then attaches a harvest of righteousness and peace for those trained by it. Trained is athletic language: repetition producing capacity. The verse does not ask you to enjoy it, only to stay in it.",
      tip: "Discipline is unpleasant in the moment, and that is not a sign it is wrong. The fruit is named for afterwards.",
      action: "Keep the practice today that is currently unpleasant and producing nothing visible, and do not renegotiate the terms while you are tired.",
    },
    p049: {
      devotional: "Do not overwork to be rich; cease from your own wisdom — Proverbs bounds discipline, which is easy to forget. Effort without limit becomes its own disorder rather than a virtue. Riches taking wings is the image for what was being chased. Discipline includes knowing when to stop.",
      tip: "Discipline includes knowing when to stop. Effort without a limit becomes its own disorder.",
      action: "Stop today at the point you planned rather than the point you are still able to keep going.",
    },
    p006: {
      devotional: "The plans of the diligent lead surely to abundance, but everyone who is hasty comes only to poverty — Proverbs sets steadiness against speed. Discipline is willing to be slow because it trusts accumulation. Haste wants the result without the interval. Surely is doing quiet work: this is reliable rather than fast.",
      tip: "Plans profit and hurry impoverishes, and both feel like effort at the time. Slowness is the price of anything that compounds.",
      action: "Choose the slower and more thorough method today on the one task where you were already reaching for the shortcut.",
    },
  },
  "Self-Controlled": {
    p013: {
      devotional: "Proverbs compares the person without self-control to a city broken down and without walls — not wicked, simply unprotected. Walls do not make a city hostile; they decide what gets in. Self-control is that boundary, and its absence leaves you at the mercy of whatever arrives. The image is of vulnerability rather than of sin.",
      tip: "Restraint is a wall, and a wall is not hostility — it decides what gets in. Without one you belong to whatever arrives.",
      action: "Rebuild one wall today in the place where anything currently gets straight through — the phone at night, the second drink, the tone at 6pm.",
    },
    p004: {
      devotional: "Proverbs rates internal government above external conquest. Ruling is ongoing rather than achieved; a city taken stays taken, a spirit does not. Self-control is therefore daily work rather than a milestone. The comparison is generous: this unremarkable discipline outranks the spectacular one.",
      tip: "A city taken stays taken; a spirit has to be ruled again tomorrow. That is why this is daily work rather than a milestone.",
      action: "Govern one response today that you would normally let govern you, and notice how quickly the impulse passes when you do not act on it.",
    },
    p011: {
      devotional: "Proverbs links restraint to comprehension. The impulsive reaction is not merely unwise, it actively promotes foolishness. Self-control buys the seconds in which understanding can arrive. Exalts is a strong word: haste puts folly on display.",
      tip: "Self-control buys the seconds understanding needs in order to arrive. Haste does not just miss wisdom, it puts folly on display.",
      action: "Delay one reaction today long enough to understand what you are actually reacting to before you respond.",
    },
    p046: {
      devotional: "Even a fool is counted wise when he holds his peace — Proverbs makes silence itself a form of self-control with immediate returns. Nothing is required except not speaking. It is the cheapest discipline available and among the hardest. Discerning is the word used of the one who shuts his lips.",
      tip: "Say nothing and you are counted wise, which costs precisely nothing but the urge. Almost no discipline is this cheap or this hard.",
      action: "Hold your peace today in the one conversation where you always feel obliged to contribute.",
    },
    p028: {
      devotional: "Proverbs observes that volume itself creates exposure. The more you say, the more of it will be wrong. Restraint is presented as wisdom rather than as timidity. This is self-control applied to the most constant activity you have.",
      tip: "Volume multiplies error all on its own. Fewer sentences is not shyness; it is arithmetic.",
      action: "Say noticeably less than you want to in one conversation today, and see what you did not have to walk back.",
    },
    p021: {
      devotional: "A fool vents all his feelings, but a wise man holds them back — Proverbs is not against the feelings, only against the venting. Holding back is not denial; it is choosing the timing. What you keep in you can still say later, better. The fool is defined by having no gap between feeling and expression.",
      tip: "The gap between feeling something and expressing it is where self-control lives. A fool has no gap at all.",
      action: "Feel it fully today and wait until evening to speak about it, then decide whether it still needs saying.",
    },
    p030: {
      devotional: "Proverbs draws a direct line from restraint to the trouble avoided. The trouble you prevent is invisible, which is why this discipline feels unrewarded. Guarding is active: someone is posted at the gate. Most regret is verbal and fast.",
      tip: "Guarding your mouth keeps you out of trouble you will never see. That is why the discipline goes unrewarded.",
      action: "Guard the sentence you can already feel forming today, and let the moment pass without saying it.",
    },
    p022: {
      devotional: "Proverbs puts self-control upstream of behaviour. What you guard interiorly determines what you have to restrain externally. With all diligence signals sustained attention rather than occasional vigilance. Behaviour is downstream, which is why willpower alone keeps failing.",
      tip: "Guard the heart and there is less to restrain later. Willpower keeps failing because it works too far downstream.",
      action: "Change one input today rather than fighting the behaviour it produces — the feed, the show, the conversation you keep having.",
    },
  },
  Gentle: {
    p002: {
      devotional: "Proverbs presents gentleness as effective, not merely nice. Your tone is one of the few things you fully control in a heated exchange. The soft answer is a deliberate refusal to add the fuel you were handed. It also ends things faster than winning would.",
      tip: "A soft answer sends anger elsewhere; a hard one feeds it. You are choosing the direction of the next five minutes.",
      action: "Answer softly today at the exact moment sharpness would be completely justified, and watch what the other person does with it.",
    },
    p048: {
      devotional: "Proverbs praises the craft of timing. Gentleness is partly about when, not only how. The same true sentence lands as care or as pressure depending on the moment. The image is of something made rather than blurted.",
      tip: "Gentleness is partly a matter of timing. The same true sentence can arrive as care or as pressure.",
      action: "Wait for the right moment today to say the true thing, even if that means it does not get said until tomorrow.",
    },
    ver_31: {
      devotional: "Paul makes the hearer the measure. Gentleness asks what this will build rather than whether it is deserved. Imparting grace is an active gift, not the absence of harm. Necessary keeps it from becoming flattery.",
      tip: "Before it leaves your mouth, ask what it will construct. Deserving is a separate question and a less useful one.",
      action: "Choose the words that build the person you are about to correct today, and correct them anyway.",
    },
    p046: {
      devotional: "Even a fool is counted wise when he holds his peace — gentleness often looks like restraint rather than warmth. Not saying the cutting thing is itself a kindness. Proverbs makes silence respectable, which our instincts resist. Discerning is the word for the one who keeps his lips shut.",
      tip: "The sentence you swallow is a gift nobody will ever know you gave. It is still the kindest thing you did today.",
      action: "Withhold today the remark you are quite sure would land, and put nothing in its place — no sigh, no look, no softer version.",
    },
    ver_04: {
      devotional: "James's order produces gentleness almost as a by-product. Harshness usually begins as a failure to hear properly. Slowing the speaking gives gentleness room to arrive. The sequence is practical rather than aspirational.",
      tip: "Gentleness is usually a by-product of having listened properly. Harshness starts as a hearing failure.",
      action: "Hear someone out fully today and let that slow your reply into something kinder than your first draft.",
    },
    p030: {
      devotional: "Gentleness is largely a matter of what you decline to say. Guarding implies effort at the gate, not an absence of anything to say. The trouble avoided is mostly relational and mostly invisible. Proverbs treats this as protective rather than repressive.",
      tip: "Gentleness is mostly about what you decline to say. The damage you prevent is invisible, which is why it feels unrewarded.",
      action: "Let the sharp and accurate sentence go entirely unsaid today, and do not hint at it or save it for later either.",
    },
    p021: {
      devotional: "A fool vents all his feelings, but a wise man holds them back till afterwards — gentleness is not the absence of strong feeling. Holding back until afterwards implies the thing may still be said, better. Venting is the fast option and Proverbs notes who takes it. The wise man is not calmer, only more governed.",
      tip: "Feeling it strongly and discharging it fully are two different events. Gentleness lives in the distance between them.",
      action: "Wait until afterwards today to say the thing you feel now, and say it when you are no longer warm.",
    },
    p012: {
      devotional: "Proverbs makes gentleness include the decision not to press what you could. Overlooking is a choice made after seeing clearly. It is called glory because it forfeits being visibly right. That forfeit is what makes it gentle rather than passive.",
      tip: "You can be entitled to raise it and still decide not to. Giving up the right to be right is the gentle part.",
      action: "See the offence clearly today and choose not to raise it, even though you would win the point.",
    },
  },

  // ── Generous ──────────────────────────────────────────────────────────────
  //
  // Written after the coverage audit. Generous already had eight verse-paired
  // devotionals and no bundle, so no screen in the app could reach any of them.
  Generous: {
    p043: {
      devotional: "Proverbs states this plainly as a promise: the one who gives is enriched, and the one who refreshes others is himself refreshed. What the verse does not state is when, how, or in what form any of that arrives. A proverb describes the ordinary shape of things rather than setting terms, so the promise can be trusted without being scheduled.",
      tip: "Generosity is watering someone else and finding yourself watered. What comes back rarely arrives on the schedule you would have set.",
      action: "Give something away today that you had quietly earmarked for yourself — an hour, a seat, a portion, or a favour someone needs.",
    },
    p031: {
      devotional: "Proverbs frames generosity as release rather than gift: the good was already owed, and holding it back is the active choice. The condition is ability, not abundance. That makes it a question you can answer honestly this morning rather than one you postpone until you feel wealthy enough. Most withholding is never actually decided; it is simply never revisited.",
      tip: "Generosity is releasing what was already owed. The condition is whether you can today, not whether you feel wealthy.",
      action: "Deliver one good thing today that is already in your power to give and that you have been putting off giving.",
    },
    ver_34: {
      devotional: "Jesus gives generosity a measure you already carry, which removes the guesswork about what would actually help. Notice the direction: it starts from your own wanting rather than from an assessment of what someone deserves. Generosity built this way is rarely grand, because what you want from others is usually small, specific and immediate.",
      tip: "Generosity starts from what you would want, which is usually small and specific. That is why it is available on an ordinary Tuesday.",
      action: "Name one person whose situation you would hate to be in, and give them today the thing you would want in their place.",
    },
    ver_07: {
      devotional: "Jesus states the order plainly, and it is the reverse of how generosity is usually attempted: the heart follows what has already been committed rather than leading it. That is unexpectedly hopeful. You do not have to wait to feel generous before acting generously, because the feeling is downstream of where your resources have gone.",
      tip: "Move the treasure and the heart follows. You do not have to feel generous first.",
      action: "Commit one concrete resource today to a person or cause you want to care about more than you presently do.",
    },
    p007: {
      devotional: "Proverbs is stating how power actually works, without approving of it: resources confer authority over people who lack them, and owing places one person under another. It is an observation rather than an instruction. For anyone holding the stronger position, it names the imbalance honestly, and generosity is what it looks like to hold that advantage without ruling by it.",
      tip: "Money confers power over people who have none, and owing hands some of yours away. Generosity holds the stronger position without ruling from it.",
      action: "Find one person today over whom you hold some advantage, and deliberately use it in their favour rather than your own.",
    },
    p036: {
      devotional: "Proverbs distinguishes breadth from depth, and generosity is where that distinction gets tested. Spreading yourself thinly across many people can look generous while costing you nothing in particular. Sticking close is expensive, unglamorous and specific, and it is the kind of giving this verse holds up.",
      tip: "Being thinly available to many people costs less than being genuinely available to one. The rarer thing is sticking close.",
      action: "Pick one person who needs someone to stay close to them, and give them an unhurried hour of your time today.",
    },
    ver_09: {
      devotional: "Ecclesiastes makes a practical case rather than a sentimental one — shared work simply goes better. Generosity here looks like letting someone into your labour, which is harder than it sounds for people used to carrying things alone. Offering your effort to someone else's task, or admitting you would welcome theirs, are the same verse read from either end.",
      tip: "Generosity includes letting someone into your work, not only stepping into theirs. Two carry a load better than one does alone.",
      action: "Either join someone else's task today or ask one person to join yours, choosing whichever of the two is harder for you.",
    },
    ver_46: {
      devotional: "Hebrews asks for deliberation, and consider is the working word: this is generosity thought about beforehand rather than felt in the moment. Provoke is stronger than encourage, closer to prodding someone awake. The most generous thing available to you today may be the nudge that nobody else is close enough to give.",
      tip: "Generosity thought about in advance goes further than generosity felt in the moment. The most useful thing you have may be a nudge only you are close enough to give.",
      action: "Think of one person you could stir toward something good, and actually say that thing to them before the day ends.",
    },
  },

  // ── Present ───────────────────────────────────────────────────────────────
  Present: {
    ver_11: {
      devotional: "The stillness comes first in the sentence and the knowing follows it, which is an uncomfortable order for anyone who would rather understand before slowing down. Being present is not primarily a productivity technique here; it is the condition under which anything true becomes noticeable. The verse assumes hurry is not neutral — that it actively costs you awareness of what is already there.",
      tip: "Being present is refusing to hurry long enough to notice what is already here. Hurry is not neutral; it costs you the room.",
      action: "Sit still for two minutes today with nothing in your hands, no screen in front of you, and nothing to finish.",
    },
    ver_04: {
      devotional: "James puts speed where most people put it last. Being present is largely a matter of which of these three you are quickest at, and the ordering makes a fair diagnostic for any conversation you have had this week. Swift to hear is not passive; it costs more energy than replying, which is why it is the first thing to lapse when you are tired.",
      tip: "Hearing first is the harder of the two, which is why tiredness takes it out before anything else. Attention is a cost, not a mood.",
      action: "In your next real conversation today, let the other person finish completely before you begin forming your reply.",
    },
    ver_21: {
      devotional: "Proverbs is blunt about a habit almost everyone has, and the word before carries the whole issue: the answer arrives while the other person is still speaking. Presence is not being quiet, it is not having already decided. The verse calls this folly rather than rudeness, which suggests the cost falls mainly on the one who stopped listening.",
      tip: "Having your answer ready is the opposite of being here. A reply prepared in advance was written for somebody else.",
      action: "Catch yourself preparing an answer mid-sentence today, let that answer go, and ask a genuine question instead.",
    },
    ver_35: {
      devotional: "Ecclesiastes gives presence its footing: this hour has a purpose that is not the same as another hour's. Much of what feels like distraction is really living in a season that has not arrived yet, or one that has already closed. Being present means accepting that the time in front of you is the time you have actually been given to work with.",
      tip: "Presence accepts that this hour has its own purpose. Most distraction is living in a season that has closed or has not opened.",
      action: "Name what the next hour is actually for, and decline the tasks that plainly belong to a different one.",
    },
    p001: {
      devotional: "Proverbs sets receiving against chattering, and that contrast is really about attention. Chatter fills the space where instruction would otherwise land. Presence, in this verse, is the capacity to be told something — to have enough quiet in you that a word from outside can get in and change what you do next.",
      tip: "Presence is having enough quiet in you for something from outside to land. Chatter fills the space instruction needs.",
      action: "Ask one person for their honest input today, and write down what they say without arguing with any of it.",
    },
    p051: {
      devotional: "Proverbs promises belonging to people who can stand being corrected. Presence is what makes correction survivable: if you are fully in the room, criticism is information, and if you are half elsewhere it feels like an ambush. At home among the wise is a picture of ease rather than achievement — the ease of someone not defending anything.",
      tip: "Being fully in the room turns criticism into information. Half elsewhere, the same words feel like an ambush.",
      action: "When someone corrects you today, say thank you and ask one clarifying question before you respond to it.",
    },
    ver_50: {
      devotional: "The psalm names a specific thief of presence: watching how someone else is doing. Comparison relocates you into another person's life, where you can do nothing useful at all. Rest and wait are both stationary words, and fretting is the opposite of both — motion that arrives nowhere while looking like concern.",
      tip: "Comparison moves you into someone else's life, where nothing you do counts. Rest and waiting both happen where you actually are.",
      action: "Notice one comparison you make today, stop it deliberately, and turn your attention back to your own work.",
    },
    rel_35: {
      devotional: "Proverbs describes weight, which is a good account of what anxiety does to attention — it does not remove you from the room so much as slow you inside it. The remedy offered is small and external: a kind word. That is worth knowing in both directions, because your presence with someone anxious can be genuinely useful without being clever.",
      tip: "Anxiety does not remove someone from the room, it slows them down inside it. A kind word is a real intervention and it does not have to be clever.",
      action: "Say one specific kind thing today to someone who seems weighed down, and stay long enough to hear their answer.",
    },
  },

  // ── Compassionate ─────────────────────────────────────────────────────────
  Compassionate: {
    ver_49: {
      devotional: "He puts tenderness between kindness and forgiveness, which suggests it is the thing that makes the other two possible. Tender hearted describes a condition rather than an act — a heart that has not hardened toward the person in front of it. Hardness is usually the accumulated residue of small unforgiven things, so this verse treats compassion and forgiveness as one practice rather than two.",
      tip: "Compassion needs a heart that has not hardened, and hardness is built from small unforgiven things. Tenderness is maintained rather than summoned.",
      action: "Name one person you have quietly hardened toward, and do one warm, ordinary thing for them today.",
    },
    ver_15: {
      devotional: "Paul locates the obstacle to compassion precisely: rivalry. It is difficult to feel for someone you are measuring yourself against. Counting others better is not a claim about their actual worth relative to yours; it is a deliberate reordering of attention, and it is what clears the space compassion needs in order to notice anything.",
      tip: "You cannot feel much for someone you are measuring yourself against. Compassion begins by putting the scoreboard down.",
      action: "Identify one person you quietly compete with, and today do something that helps them succeed.",
    },
    ver_33: {
      devotional: "Paul defines love mostly by what it refrains from, and three of the four restraints concern the self — envy, bragging, pride. Compassion is what is left when those are absent. That is a useful diagnosis: if compassion feels difficult today, the obstacle is more likely something in you than something in the person you are struggling to feel for.",
      tip: "Love is defined largely by what it refuses to do, and most of those refusals are about you. When compassion is hard, look there first.",
      action: "Pick the person you find least sympathetic today, and do one patient, unhurried thing for them.",
    },
    rel_24: {
      devotional: "Paul makes compassion competitive in the only healthy way — outdoing each other at giving honour away. Preferring is an active verb. It means putting someone else's standing ahead of your own in a specific moment, which usually costs you a small amount of credit you had been holding on to.",
      tip: "Compassion gives honour away first rather than waiting to receive it. Preferring someone costs you a little standing you were holding.",
      action: "Give someone public credit today for something you could have taken quiet credit for yourself.",
    },
    ver_21: {
      devotional: "Proverbs is describing a failure of listening, and compassion depends on listening more than on feeling. An answer prepared in advance is an answer to a situation you have imagined rather than the one in front of you. Most unhelpful comfort comes from this — a real reply to an unreal problem, offered warmly and landing nowhere.",
      tip: "An answer prepared before you listened belongs to a problem you invented. Most unhelpful comfort is warm, sincere and aimed at the wrong thing.",
      action: "Ask someone what is actually hard about their situation today, and listen to the whole answer before responding.",
    },
    rel_35: {
      devotional: "Proverbs sets a very small remedy against a very heavy problem, and the disproportion is the point. A kind word does not solve anxiety; it lightens it. Compassion does not require you to fix anything, which is worth knowing when someone's situation is genuinely beyond your ability to change.",
      tip: "Weight is not removed by good words; it is shared. That is enough, and it is usually all that was wanted.",
      action: "Send one specific, kind message today to someone carrying something heavy, without offering advice.",
    },
    p035: {
      devotional: "Proverbs is not describing dishonesty. Covering here is declining to publicise — choosing not to repeat something true and unflattering. Compassion often looks like a story you do not tell. The verse names the cost of the alternative plainly: repetition separates people who were close, and it usually does so slowly enough that nobody notices the cause.",
      tip: "Compassion is often a story you decide not to tell again. Repeating a matter separates people slowly enough that nobody blames the repeating.",
      action: "Decline one opportunity today to repeat something unflattering about someone, even though it is true.",
    },
    ver_46: {
      devotional: "Hebrews asks for thought before action — consider is the instruction. Compassion here is not only softness; it includes stirring someone toward something good for them. That takes knowing a person well enough to judge what would actually help, which is why the verse asks for consideration rather than impulse.",
      tip: "Compassion is not only softness; sometimes it is the nudge toward what is good for someone. That takes knowing them well enough to aim it.",
      action: "Think about what one person genuinely needs from you today, then give that rather than what is easiest.",
    },
  },

  // ── Grateful ──────────────────────────────────────────────────────────────
  Grateful: {
    ver_44: {
      devotional: "Paul puts thanksgiving inside the request rather than after the answer. That ordering is deliberate: gratitude arrives before the outcome is known, which is what distinguishes it from relief. Asking and thanking in the same breath is a strange discipline, and it changes the character of the asking.",
      tip: "Thanksgiving offered before the answer arrives is gratitude; offered after, it is relief. Only one of them changes the asking.",
      action: "Write down one thing you are asking for today, and beside it one thing you are already thankful for.",
    },
    p041: {
      devotional: "Proverbs sets an order that gratitude depends on: humility comes first. A person convinced they earned everything has nothing to be thankful for, because gratitude requires acknowledging that something came to you rather than from you. The verse is not asking for self-deprecation, only for an accurate account of where things originated.",
      tip: "Gratitude needs humility first, because someone convinced they earned it all has nobody to thank. It only requires an accurate account of where things came from.",
      action: "Name one good thing in your life today that you did not earn, and thank whoever had a hand in it.",
    },
    ver_07: {
      devotional: "Jesus describes the direction of attachment, and gratitude is one way to read it. What you regularly notice becomes what you value. Thanksgiving is therefore not merely a response to a good life; it is partly what makes a life feel good, because it decides which things get counted at all.",
      tip: "What you notice becomes what you value. Thanksgiving decides which things get counted at all.",
      action: "List three specific things from today that you would not have noticed if you had not stopped to look.",
    },
    ver_03: {
      devotional: "Micah reduces a complicated religious life to three things, and gratitude is implied in the third. Walking humbly assumes company — someone to walk with. The verse is worth sitting with because it sets a very low bar for what is required and a very high one for how consistently it is required.",
      tip: "Walking humbly assumes company. The requirement is small and the consistency is not.",
      action: "Pick one of Micah's three requirements today, do it once deliberately, and note afterwards what it cost you.",
    },
    p101: {
      devotional: "Proverbs opens its whole argument here, and gratitude has a place in it: reverence is the recognition that you did not originate what you know. Every piece of understanding you hold came from someone. Treating knowledge as self-generated is the specific foolishness this verse names, and thankfulness is its correction.",
      tip: "Everything you know arrived from somewhere. Treating knowledge as self-made is the foolishness gratitude corrects.",
      action: "Thank one person today who taught you something you now use constantly without ever thinking about it.",
    },
    ver_48: {
      devotional: "Paul takes the most ordinary activities available — eating, drinking — and makes them capable of carrying meaning. Gratitude works the same way. It does not require remarkable circumstances; it requires attention to unremarkable ones, which are the majority of any day and are usually spent without being noticed at all.",
      tip: "Gratitude does not wait for remarkable circumstances; it pays attention to unremarkable ones. Those are most of your day.",
      action: "Eat one meal today slowly and without a screen, paying attention to it from beginning to end.",
    },
    p3001: {
      devotional: "Proverbs offers two images, and the second is the one gratitude leans on. A shield is something you get behind rather than something you carry. Taking refuge is an admission that you needed cover. Thankfulness follows naturally from that admission, and rarely precedes it.",
      tip: "You do not carry a shield, you stand behind one. Thanks tends to follow the moment you admit you needed cover.",
      action: "Name one situation you came through that you did not handle alone, and say thank you for it out loud.",
    },
    ver_10: {
      devotional: "Paul describes change that works from the inside out, and gratitude is one of its instruments. A mind trained to notice what is good is measurably different from one trained to notice what is missing, and the difference compounds. Renewing is continuous in the original sense — not a decision made once but a pattern maintained.",
      tip: "A mind trained on what is good works differently from one trained on what is missing. That is a pattern maintained, not a decision made once.",
      action: "At the end of today, write one sentence about something that went right rather than something that went wrong.",
    },
  },

  // ── Wise ──────────────────────────────────────────────────────────────────
  Wise: {
    p901: {
      devotional: "Proverbs makes reverence the starting point rather than the summit, which reorders how wisdom is usually pursued. Intelligence is not named. What is named is a posture — knowing where you stand relative to God — and the verse treats that as the ground everything else is built on rather than an achievement at the end.",
      tip: "Wisdom starts with knowing who God is, not with being clever. That is the ground floor rather than the top.",
      action: "Begin one decision today by asking what you actually owe God in it, before asking what you want.",
    },
    p201: {
      devotional: "Proverbs describes wisdom as given rather than assembled, and that has a practical consequence: it can be asked for. Much of the frustration in trying to be wise comes from treating it as a capacity you either have or lack, when the verse presents it as something handed over to people who request it. Asking is not an admission of failure; it is the mechanism the verse describes.",
      tip: "Wisdom is given rather than assembled, which means it can be asked for. Feeling short of it is not a verdict.",
      action: "Ask God plainly for wisdom about one specific decision you are facing this week, and name the decision aloud.",
    },
    p016: {
      devotional: "Proverbs is unromantic about wisdom — it is partly a numbers problem. One perspective has predictable blind spots, and no amount of thinking harder inside one head removes them. Multitude is a stronger word than most people act on; the verse is not describing a single trusted friend but a genuine range.",
      tip: "Wisdom is partly a numbers problem: one head has blind spots that thinking harder cannot reach. A multitude is more than one trusted friend.",
      action: "Take one decision you have been making alone and ask two people with different views what they think.",
    },
    p029: {
      devotional: "Proverbs contrasts credulity with examination, and the object of examination is telling: his ways, not other people's claims. Prudence here is mostly self-directed. It is the habit of checking your own reasoning and your own direction rather than the habit of doubting everyone else, which is a different and less useful skill.",
      tip: "The prudent examine their own course; the simple believe whatever arrives. Doubting everyone else is a different and less useful habit.",
      action: "Write down one belief you act on daily and check today whether you have ever actually tested it.",
    },
    p032: {
      devotional: "Proverbs describes a specific and common failure: sincere energy pointed slightly wrong. Zeal is not criticised, and neither is speed in itself — the problem is arriving somewhere you did not intend because you moved before you understood. Missing the way is the consequence, and it is usually only visible afterwards.",
      tip: "Zeal without knowledge still gets somewhere, just not where you meant. The problem is not speed but moving before you understood.",
      action: "Take the thing you are most eager to start, and spend twenty minutes today understanding it before acting.",
    },
    ver_25: {
      devotional: "The psalm chooses a small light deliberately. A lamp at your feet shows the next step, not the whole route, and that is an honest description of how guidance usually arrives. Wisdom in this verse is not foresight; it is having enough light to take the step in front of you without stumbling.",
      tip: "A lamp lights the next step, not the whole road. Wisdom is enough light to move without stumbling.",
      action: "Identify the single next step in something you have been over-planning, and take only that step today.",
    },
    p033: {
      devotional: "Proverbs draws the line at self-trust rather than at confidence, which is a finer distinction than it first appears. The issue is not believing you are capable; it is treating your own judgement as the final court. Walking in wisdom implies a path laid down by someone else that you are following rather than inventing.",
      tip: "Trusting yourself as the final word is the fool's position, however capable you are. Walking in wisdom means following a path you did not invent.",
      action: "Name one area where you never seek input, and deliberately seek someone else's view on it today.",
    },
    ver_17: {
      devotional: "The psalm connects wisdom to mortality rather than to study. Numbering days is arithmetic about a limited quantity; the request is to feel that limit accurately. A heart of wisdom, in this verse, is what develops in someone who has genuinely accepted that time is finite and has adjusted their choices to match.",
      tip: "Wisdom comes to people who have really grasped that the days are numbered. Nobody spends a limited thing casually.",
      action: "Choose one thing today that you would keep doing if you knew this year were your last, and do it.",
    },
  },

  // ── Calm ──────────────────────────────────────────────────────────────────
  Calm: {
    p004: {
      devotional: "Proverbs makes an unexpected comparison, setting inner restraint above military achievement. The claim is about difficulty as much as value — governing yourself is presented as the harder conquest. Ruling a spirit implies ongoing governance rather than a single victory, which is why calm is a practice and not a temperament.",
      tip: "Ruling your own spirit is rated above taking a city because it is harder and it never finishes. Calm is a practice, not a temperament.",
      action: "Identify the moment today when you are most likely to lose your temper, and plan now how you will not.",
    },
    p021: {
      devotional: "Proverbs uses all, and that word carries the contrast. The difference is not between feeling anger and not feeling it; it is between discharging the whole of it and holding some back. Bringing yourself under control describes an internal action taken while the feeling is still present, which is the only time it is available to be taken.",
      tip: "The choice is not whether to feel it but whether to discharge all of it. That choice is only available while the feeling is still there.",
      action: "The next time you feel anger rising today, deliberately say only half of what you first wanted to say.",
    },
    ver_40: {
      devotional: "Proverbs links delay to comprehension, which suggests the pause is doing cognitive work rather than merely suppressing a reaction. In the gap between provocation and response, information arrives — context, motive, the other side. A quick temper does not simply react badly; it acts on less than it could have known.",
      tip: "Everything you did not yet know arrives during the pause. A fast answer is an answer built on less.",
      action: "When something irritates you today, wait ten seconds and name one thing you might not know yet.",
    },
    ver_22: {
      devotional: "Proverbs offers a picture of exposure rather than of aggression. Walls do not stop a city living; they decide what gets in. A person without restraint is not simply badly behaved in this image — they are unprotected, subject to whatever arrives, with nothing filtering the day before it reaches them.",
      tip: "Without restraint you are not badly behaved, you are unprotected. Nothing filters the day before it reaches you.",
      action: "Choose one thing today that reliably agitates you, and put a deliberate limit on your exposure to it.",
    },
    ver_24: {
      devotional: "Proverbs calls overlooking a glory, which is a strong word for something that usually looks like nothing happening. That is the difficulty with this kind of calm: no one sees it, and it can feel indistinguishable from weakness from the inside. The verse insists the opposite, and treats it as an achievement worth naming.",
      tip: "Overlooking an offence looks like nothing happening and feels like weakness. It is named a glory instead.",
      action: "Let one small offence go completely today without mentioning it, and notice how much energy it saves.",
    },
    ver_50: {
      devotional: "The psalm identifies a specific agitator: someone else doing well, apparently unfairly. Fretting is the word chosen, and it describes a low continuous churn rather than an outburst. Calm here is not the absence of provocation but a decision about where to place your attention while the provocation continues.",
      tip: "Fretting is a low churn rather than an outburst, and someone else's success is its usual fuel. Calm decides where to look while that continues.",
      action: "Notice one person whose success unsettles you, and deliberately wish them well today without qualifying it.",
    },
    ver_45: {
      devotional: "Paul names self-control alongside power and love rather than beneath them, which is a striking arrangement. Fear is the opposite being ruled out. Much of what presents as anger is fear that has found a more comfortable expression, and this verse addresses the root rather than the symptom.",
      tip: "Much of what shows up as anger is fear in more comfortable clothes. Self-control is listed beside power and love, not beneath them.",
      action: "When you feel reactive today, ask what you are afraid of before you decide what to do about it.",
    },
    ver_06: {
      devotional: "Proverbs describes an effect you can produce in someone else, which makes calm contagious rather than merely private. The verb turns away implies redirection rather than suppression — the wrath goes somewhere else instead of escalating. This is one of the few places where a small choice has an immediately observable result.",
      tip: "Calm is contagious. A gentle answer sends the anger somewhere other than back and forth.",
      action: "Answer the sharpest thing said to you today noticeably more gently than it was said to you.",
    },
  },

  // ── Respectful ────────────────────────────────────────────────────────────
  Respectful: {
    ver_15: {
      devotional: "Paul makes respect a matter of internal accounting before it is a matter of manners. Rivalry and conceit both distort how you see someone, and courteous behaviour on top of a distorted view tends to feel hollow to the person receiving it. Counting others better is the correction, and it happens before anything is said.",
      tip: "Manners laid on top of a distorted view of someone feel hollow to them. Respect is settled internally before anything is said.",
      action: "Think of someone you privately look down on, and today deliberately treat their view as worth hearing.",
    },
    ver_34: {
      devotional: "Jesus gives a standard that adjusts to context, which makes it more demanding than a fixed rule. Respect measured this way is not a set of manners applied evenly but a live question asked in each situation. It also removes the defence of not knowing what would have been appropriate, since you generally know what you would have wanted.",
      tip: "You always know what you would have wanted in their position. That knowledge is the standard, and it leaves no room to plead ignorance.",
      action: "In one interaction today, ask yourself what you would want here, and then do exactly that.",
    },
    rel_24: {
      devotional: "Paul describes respect as something actively conferred rather than merely withheld. Preferring one another means going first — not waiting to be honoured before honouring. That order matters, because respect held back until it is reciprocated is really a negotiation, and the verse does not describe a negotiation.",
      tip: "Respect goes first rather than waiting to be earned. Held back until it is returned, it is a negotiation.",
      action: "Honour someone today who has not honoured you, and do it before they have any chance to reciprocate.",
    },
    ver_31: {
      devotional: "Paul sets a construction test for language: does this sentence build anything. Most disrespect is verbal, casual and unintended, which is exactly why a test is useful — it catches what intention does not. Building up is a positive requirement rather than a restriction, meaning silence is not automatically the respectful option.",
      tip: "Most disrespect is casual and unintended, which is why the test is about effect rather than intent. Silence is not automatically respectful either.",
      action: "Say one specific, true, building thing to someone today that you would normally leave unsaid.",
    },
    p041: {
      devotional: "Proverbs puts humility first in sequence, and respect for others follows the same order. A person who has not accurately measured themselves tends to misjudge everyone else in one direction or the other. Honour arrives after humility here rather than being competed for, which changes what you do to obtain it.",
      tip: "People who have not measured themselves accurately misjudge everyone else. Honour follows humility rather than being competed for.",
      action: "Ask someone today to tell you honestly how you come across, and thank them for the answer.",
    },
    p026: {
      devotional: "Proverbs is describing where credit properly originates. Self-praise is not condemned as untrue, only as misplaced — the claim may be accurate and still be the wrong person's to make. Leaving that space open for someone else is a form of respect for their judgement as well as restraint on your own.",
      tip: "A claim can be true and still not be yours to make. Leaving the space open respects someone else's judgement.",
      action: "Resist describing your own achievement today, and name someone else's out loud in front of other people.",
    },
    rel_32: {
      devotional: "Paul asks for two qualities at once — grace and salt — which rules out both blandness and harshness. Each one is the striking phrase: the standard is adjusted per person. Respectful speech in this verse is not a uniform tone but attention to who is actually in front of you.",
      tip: "Grace and salt together rule out blandness and harshness alike. Knowing how to answer each one means the standard adjusts to the person.",
      action: "Before one difficult conversation today, decide specifically how this particular person needs to be spoken to.",
    },
    p046: {
      devotional: "Proverbs is being wry, but the practical observation holds. Silence protects other people from your least considered thoughts, and respect frequently consists of the sentences you did not contribute. The verse suggests the benefit runs both ways, which is a reasonable incentive.",
      tip: "Silence spares other people your least considered thoughts. Respect is frequently a sentence you did not contribute.",
      action: "In one meeting or conversation today, deliberately contribute nothing until you have heard everyone else.",
    },
  },

  // ── Responsible ───────────────────────────────────────────────────────────
  Responsible: {
    wp_03: {
      devotional: "Paul describes a steward as someone managing what belongs to another, and the single requirement named is faithfulness rather than brilliance or results. Found is a passive word — it implies inspection at a time not of your choosing. Responsibility in this verse is less about achievement than about being consistent when nobody is checking.",
      tip: "A steward is measured by faithfulness, not brilliance, and the inspection is not scheduled by you. Responsibility is being consistent with what belongs to someone else.",
      action: "Do one small task today exactly as well as you would if the person who assigned it were watching.",
    },
    wp_16: {
      devotional: "Paul attaches ambition to something unremarkable, which is an odd pairing on purpose. Your own business is the phrase carrying the weight — responsibility begins with the portion actually assigned to you. Much energy is spent on other people's portions, and that spending usually looks like concern rather than avoidance.",
      tip: "Responsibility starts with your own portion. A great deal of energy goes into other people's, and it always looks like concern.",
      action: "Identify one thing you have been managing that is not yours to manage, and hand it back today.",
    },
    ver_29: {
      devotional: "Jesus states a principle about scale, and the direction is the useful part: reliability in small things predicts reliability in large ones. It is not a promise of promotion. It is an observation that character does not change when the stakes rise, which means the small task in front of you is already the test you were waiting for.",
      tip: "There is no waiting room before the real responsibility starts. Whatever is in your hands this morning is it.",
      action: "Finish properly today the smallest outstanding task you have been treating as unimportant.",
    },
    p047: {
      devotional: "Conduct is legible before anyone announces anything about themselves. Character gets read off an accumulation of small actions, and the reading is usually accurate — which is uncomfortable and also fair. Proverbs treats this as simply how things work rather than as something to resent. It also means you can change what people conclude about you by changing what you repeatedly do.",
      tip: "People learn what matters to you by watching what you repeatedly do, not by hearing what you say. Responsibility is handling today's choices with integrity even when nobody is checking.",
      action: "Look at what you actually did yesterday and ask what it would tell a stranger about your priorities.",
    },
    p050: {
      devotional: "Proverbs prescribes an order — productive capacity before comfort. The house is not forbidden, only sequenced. Responsibility here has a specific shape: doing the unglamorous thing that makes the desirable thing sustainable, at a point when nobody would fault you for reversing the order.",
      tip: "Do the work that makes the good thing possible before you enjoy the good thing. The order is the whole instruction.",
      action: "Do the groundwork task today that quietly makes something you want next month actually possible.",
    },
    p3101: {
      devotional: "Proverbs extends responsibility past your own affairs to people with no standing to speak for themselves. The instruction is to open your mouth, which is concrete and public. It assumes you have a voice that carries somewhere, and treats that as an obligation rather than an asset.",
      tip: "A voice that carries is something to spend, not something to hold. The people it is meant for cannot ask you for it.",
      action: "Speak up today in one situation where someone affected is not in the room to speak for themselves.",
    },
    p501: {
      devotional: "Proverbs describes comprehensive attention, and for responsibility that cuts in an encouraging direction as well as a sobering one. Work done unseen by anyone else is not unseen. The verse is not primarily a warning about being caught; it is a statement that nothing done well is wasted for lack of an audience.",
      tip: "Careful work in an empty room still counts somewhere. An audience was never what made it worth doing.",
      action: "Do one piece of work today to a standard nobody will ever inspect, and do it properly anyway.",
    },
    ver_27: {
      devotional: "James is describing evidence rather than earning. A conviction that never changes a behaviour has no way of demonstrating that it exists. Responsibility is where belief becomes checkable — not because action purchases anything, but because James treats an unexpressed faith as indistinguishable from an absent one.",
      tip: "A belief that never changes a behaviour cannot show that it exists. Responsibility is where conviction becomes checkable.",
      action: "Take one thing you say you believe, and do a specific thing today that only makes sense if it is true.",
    },
  },

  // ── Purposeful ────────────────────────────────────────────────────────────
  Purposeful: {
    wp_10: {
      devotional: "Paul describes purpose as something already laid out rather than invented — prepared beforehand, waiting to be walked in. That removes a particular pressure. The task is recognition rather than origination, which is a very different search from trying to manufacture significance out of nothing.",
      tip: "The good work was prepared before you arrived, so the task is recognition rather than invention. That takes a particular pressure off.",
      action: "Look at the responsibilities already in your hands today and treat one of them as assigned rather than accidental.",
    },
    wp_11: {
      devotional: "Proverbs holds two things together that people usually pick between — real planning and real dependence. The planning is not criticised. What the verse adds is that the outcome is not fully yours to determine, which makes purposeful living a matter of holding a plan firmly and its details loosely at the same time.",
      tip: "Plan the course and expect the steps to be directed. Both halves are true at once.",
      action: "Write down your plan for this week, then name the one part of it you are willing to have changed.",
    },
    wp_15: {
      devotional: "Paul uses the language of exertion — pressing on implies resistance. Purpose here is not a feeling of clarity but a direction maintained under strain. Notice that he writes this as someone still travelling rather than someone arrived, which is worth remembering when a sense of purpose feels unfinished.",
      tip: "Purpose is a direction held under strain, not a feeling of clarity. Pressing on assumes something is pressing back.",
      action: "Name the single goal you are pressing toward this season, and do one thing today that advances only that.",
    },
    wp_12: {
      devotional: "Paul gives a reason rather than an exhortation alone, and the reason is durability — the work lasts. Purposeful effort in this verse is sustained by a belief about outcome rather than by enthusiasm, which is what allows it to continue on days when enthusiasm is unavailable. On the days when nothing moves, the reason is what you are actually standing on.",
      tip: "Labour that is not in vain can keep going through seasons with nothing to show. Purpose outlasts enthusiasm because it rests on something other than results.",
      action: "Do the useful thing today that you would normally postpone until you felt motivated to do it.",
    },
    p044: {
      devotional: "Proverbs makes commitment the first move and establishment the result. The order is worth noticing, because the instinct is usually the reverse — to secure a plan first and offer it once it is working. Committing beforehand means releasing something while it is still uncertain, which is the part that actually costs anything.",
      tip: "Commit the work and the plans settle; we want it the other way round. Releasing something while it is still uncertain is the part that costs.",
      action: "Take the plan you are most anxious about and deliberately hand it over in prayer before you work on it today.",
    },
    ver_17: {
      devotional: "The psalm ties purpose to limits. Numbering is a counting exercise applied to something finite, and the request is to feel that finitude rather than merely acknowledge it. Purposefulness follows almost automatically from an honest sense of scarcity — nobody spends a limited thing casually once they have grasped that it is limited.",
      tip: "Once the total is fixed, every yes spends something. That arithmetic is what turns intention into direction.",
      action: "Work out roughly how many weeks you have left this year, and choose one thing to stop spending them on.",
    },
    p022: {
      devotional: "Proverbs locates the source upstream. What flows out of a life is determined by something guarded rather than by something achieved, which reorders effort considerably. Purposeful living here starts as maintenance work on the interior, and the verse treats that as requiring diligence rather than inspiration.",
      tip: "What comes out of a life flows from what is guarded inside it. Purpose is interior maintenance before it is a plan.",
      action: "Identify one input you consume daily that shapes your outlook, and change it deliberately today.",
    },
    p3001: {
      devotional: "Proverbs offers a fixed reference point, and purpose needs one. Direction is meaningless without something stationary to take a bearing from. The verse presents Scripture as that fixed thing, which is a claim about reliability rather than about comprehensiveness — not every question is answered, but what is said holds.",
      tip: "Direction needs something that does not move to take a bearing from. Not every question is answered; what is said holds.",
      action: "Read one short passage today and write down the single thing it settles about how you should live.",
    },
  },

  // ── Reliable ──────────────────────────────────────────────────────────────
  Reliable: {
    wp_01: {
      devotional: "Jesus tells this as a story about a master's return, and the commendation names faithfulness rather than results. A few things is not a diminishment; it is where reliability is actually demonstrated. The pattern described moves from small to large, never the other way round.",
      tip: "Faithful over a few things is where reliability is proved. The direction always runs from small to large.",
      action: "Pick the smallest commitment you have made this week and keep it exactly, without adjusting the terms.",
    },
    ver_29: {
      devotional: "Jesus states it as an observation about consistency rather than as a promise of advancement. The insight is that scale does not change character — whatever you are with small things is what you will be with large ones. That makes present behaviour predictive, and it removes the idea that reliability can be switched on when the stakes justify it.",
      tip: "You will be with much whatever you already are with little. There is no switch that flips when it finally matters.",
      action: "Reply today to the message you have been leaving unanswered because it did not seem important enough.",
    },
    p019: {
      devotional: "Proverbs values reputation above resources, and reputation is the accumulated public record of whether you do what you said. It is slow to build for exactly that reason. The verse is not recommending image management; a good name in this sense is a by-product rather than a project.",
      tip: "A good name is the public record of whether you did what you said. That is why it builds slowly and cannot be manufactured.",
      action: "Review the promises you made last week and complete the one you quietly let slide without mentioning it.",
    },
    p047: {
      devotional: "Proverbs points out that conduct communicates without needing to be explained, and the example chosen is a child, which suggests this operates well before anyone is trying to manage impressions. Reliability is legible early and by everyone, whether or not it is being deliberately displayed. Long before you describe yourself, people have already read you.",
      tip: "Conduct communicates before anyone explains themselves, and it starts young. Reliability is legible to everybody.",
      action: "Ask someone who depends on you whether you are actually dependable, and accept the answer without arguing.",
    },
    wp_03: {
      devotional: "Paul names one requirement and it is not competence. Stewardship assumes the thing being managed belongs elsewhere, which changes the standard: the question is not whether you did well by your own measure but whether you were true to what the owner intended. Reliability is defined relative to someone else's purposes here.",
      tip: "Being found faithful is the requirement, and it is not the same as being impressive. What you are managing belongs to someone else.",
      action: "Check with one person today whether what you delivered was what they actually needed from you.",
    },
    ver_27: {
      devotional: "James is describing something that cannot be verified from the outside — and reliability has the same structure. A stated intention that never becomes an action leaves no trace and, from anyone else's perspective, may as well not exist. The verse treats this as a matter of evidence rather than of sincerity.",
      tip: "Saying it and meaning it leave no mark; only doing does. Other people can only read what got done.",
      action: "Convert one thing you have been intending to do into a scheduled time today, and then do it.",
    },
    p024: {
      devotional: "Proverbs assumes the falling. What distinguishes the two is not an unbroken record but what happens afterwards. Reliability, read this way, is not the absence of failure; it is a pattern of return that other people can count on even after you have let them down.",
      tip: "Reliability is not never falling; it is a pattern of getting back up that people can count on. Seven times is written into the description.",
      action: "Go back today to one commitment you dropped, acknowledge the drop plainly to whoever it affected, and restart it.",
    },
    p501: {
      devotional: "Proverbs describes total visibility, and for reliability that changes where the standard comes from. If everything is already seen, consistency stops being about managing which parts are observed. The verse quietly removes the distinction between public and private performance, which is where most unreliability actually lives.",
      tip: "If every path is already seen, there is no private version to keep separate. Most unreliability lives in that gap.",
      action: "Do the unchecked part of a task today to exactly the same standard as the part someone is going to see.",
    },
  },

  // ── Confident ─────────────────────────────────────────────────────────────
  Confident: {
    ver_45: {
      devotional: "Paul is writing to encourage someone timid, and the three things named as the alternative are worth noting: not certainty, not success, but power, love and self-control. Confidence in this verse is composed rather than felt. It is what becomes available when fear is not the thing organising your choices.",
      tip: "Confidence is composed rather than felt: power, love, a steady mind. Fear was never the assignment.",
      action: "Do the one thing today you have been avoiding out of fear rather than out of good judgement.",
    },
    p3101: {
      devotional: "Proverbs gives confidence a job. The instruction assumes someone with standing enough to be heard, and directs that standing outward. Confidence used this way stops being about self-assurance and becomes a resource spent on people who have none of it.",
      tip: "Confidence is given a job, and the job points outward. Standing spent on people who have none stops being about you.",
      action: "Use whatever standing you have today to say something on behalf of someone who cannot say it.",
    },
    p019: {
      devotional: "Proverbs ranks reputation above wealth, and there is a quiet source of confidence in that. A name built by conduct does not fluctuate the way circumstances do. Confidence grounded here is unusually stable, because it rests on a record rather than on a current result.",
      tip: "A name built by conduct does not move the way circumstances do. Confidence resting on a record is unusually stable.",
      action: "Write down three things you have consistently done well over years, and read the list before your hardest task.",
    },
    p047: {
      devotional: "Proverbs observes that actions speak first. For confidence this is freeing: you do not have to announce what you are, because the work does the announcing over time. It also sets a limit on self-promotion, since the verse assumes the message is being sent whether or not you intend it.",
      tip: "The work introduces you before you open your mouth. That is happening whether or not you are trying.",
      action: "Let one piece of your work stand today without explaining, justifying or apologising for it.",
    },
    wp_15: {
      devotional: "Paul describes forward motion under strain, and he writes it while still short of the goal. Confidence here is directional rather than positional — it comes from knowing where you are heading, not from having arrived. That is available to someone who is currently doing badly, which is the point.",
      tip: "Direction is enough; arrival is not required. This is confidence available on your worst week.",
      action: "Name where you are trying to get to, and take one visible step toward it today despite the current results.",
    },
    rel_32: {
      devotional: "Paul assumes you will be answering people, and links good answering to preparation of character rather than of scripts. Confidence in conversation, on this reading, comes from having become a certain kind of person rather than from having rehearsed the right lines. Preparation of character shows up in the conversations you did not see coming.",
      tip: "Knowing how to answer each person comes from who you have become, not from rehearsed lines. Grace and salt are character, not technique.",
      action: "Enter one conversation today you have been dreading, without rehearsing what you plan to say.",
    },
    p040: {
      devotional: "Proverbs names a universal blind spot, and it is a useful corrective to confidence. Being sure is not evidence of being right — everyone is sure. The verse does not counsel self-doubt; it counsels an external check, which is a more practical response than second-guessing yourself indefinitely.",
      tip: "Certainty is a feeling everyone has, including the people who turn out to be wrong. It proves nothing on its own.",
      action: "Take the position you are most certain about, and ask one person you respect to argue against it.",
    },
    ver_42: {
      devotional: "Jesus instructs visibility rather than modesty here, with a stated purpose that points beyond the person shining. That reframes confident visibility as a duty rather than an indulgence — hiding capable work is presented as a failure, and the verse gives the reason the light is meant to be seen at all. Letting good work be seen is a service to the people who need to see it.",
      tip: "Hiding good work is waste rather than modesty. The light is meant to be seen, and the reason points past you.",
      action: "Volunteer today for the visible task you would normally stand back and let somebody else take on.",
    },
  },

  // ── Hardworking ───────────────────────────────────────────────────────────
  Hardworking: {
    wp_13: {
      devotional: "Proverbs describes a trajectory rather than a moral judgement: diligence accumulates options, and its absence removes them. Rule here means having a say over your circumstances. The verse is making a practical observation about how freedom is acquired, and it locates that acquisition in ordinary sustained work.",
      tip: "Diligence accumulates options; slackness spends them. Having a say over your circumstances is bought with ordinary work.",
      action: "Do the work today that expands your future options rather than the work that merely fills the day.",
    },
    wp_14: {
      devotional: "Proverbs uses the hand twice, which keeps this concrete. The contrast is between two ways of doing the same task rather than between working and not working. Slack effort is still effort; the verse says it produces different results, which is a more uncomfortable claim than a simple call to be busy.",
      tip: "The same task done slackly and done well produces different lives. Both people were working.",
      action: "Take one task you routinely do at half attention, and do it today with your full attention throughout.",
    },
    wp_18: {
      devotional: "Paul strings three phrases together and the middle one governs the others. Fervent in spirit describes heat — sustained energy rather than occasional intensity. Lagging is the specific failure named, which is a gradual falling behind rather than a stop, and it is usually invisible until a good deal of ground has gone.",
      tip: "Lagging is a slow drift rather than a stop, which is why nobody notices until ground is gone. Fervency is sustained heat, not occasional intensity.",
      action: "Identify where you have quietly slowed down over the last month, and put in one deliberate hour there today.",
    },
    wp_20: {
      devotional: "Proverbs makes a startling comparison, equating neglect with active damage. The logic is that unmaintained things decay, so failing to do the work is not neutral. This is a hard verse for anyone who assumes that not doing harm is the same as not causing it.",
      tip: "Neglect is put in the same family as destruction, because unmaintained things decay on their own. Not doing harm is not the same as not causing it.",
      action: "Repair or maintain one thing today that you have been allowing to deteriorate quietly for months.",
    },
    wp_25: {
      devotional: "Proverbs makes an honest observation about motivation: need drives work, and that is not treated as shameful. There is realism here about why people get up. The verse suggests that harnessing a genuine appetite is more sustainable than relying on abstract discipline, which tends to run out first.",
      tip: "Appetite is allowed to be the engine here, and that is not treated as shameful. A real hunger outlasts abstract discipline.",
      action: "Connect one task you keep avoiding to something you actually want, and work on it for an hour today.",
    },
    wp_26: {
      devotional: "Proverbs contrasts tending what you already have with pursuing what you imagine. Tilling is unglamorous and repetitive. The verse does not condemn ambition, but it does identify a specific failure — being drawn to the imagined at the cost of the actual ground in front of you.",
      tip: "Work the ground you actually have. Chasing the imagined version is what leaves the real one untended.",
      action: "Spend today on the unglamorous work of what you already have rather than planning something new.",
    },
    wp_05: {
      devotional: "Ecclesiastes removes the question of which task deserves your best. Whatever is deliberately unselective — the standard applies to the work that came to you rather than to the work you would have chosen. That is a demanding instruction precisely because most people reserve full effort for what they consider worthy of it.",
      tip: "Whatever your hand finds — not whatever you would have chosen. Most people reserve full effort for tasks they consider worthy of it.",
      action: "Give your full effort today to the least interesting task on your list rather than saving it for later.",
    },
    ver_47: {
      devotional: "Proverbs describes a timing failure rather than an effort failure. The ploughing was unpleasant when it needed doing, and the consequence arrives much later, disconnected enough that it may not seem related. Hard work in this verse is largely about doing the right thing in the right season.",
      tip: "The ploughing is unpleasant exactly when it needs doing, and the harvest asks anyway. This one is about season rather than effort.",
      action: "Do the unpleasant preparatory task today whose consequences you would not feel for months.",
    },
  },

  // ── Teachable ─────────────────────────────────────────────────────────────
  Teachable: {
    p003: {
      devotional: "Proverbs describes the closed loop of an unteachable person: the reply was ready before the information arrived. Teachability is not agreement, it is a delay long enough for something new to get in. The verse locates the fault in sequence rather than in attitude, which makes it fixable.",
      tip: "Teachability is not agreement; it is waiting long enough for something new to arrive. Answering first is a sequence problem, which makes it fixable.",
      action: "In your next disagreement today, restate the other person's point accurately before you answer it.",
    },
    ver_37: {
      devotional: "Proverbs is deliberately blunt, and the strong word is aimed at the reaction rather than the person's ability. Loving correction is an odd phrase because correction is unpleasant; what is being described is valuing the outcome enough to accept the process, which is learnable rather than innate. The people who improve fastest are the ones who can hear it said plainly.",
      tip: "Loving correction is not enjoying it. It is wanting what it produces more than wanting to be right.",
      action: "Thank someone today for a criticism they gave you, and act on one specific part of it before tonight.",
    },
    p051: {
      devotional: "Proverbs promises belonging rather than merely improvement. At home among the wise describes company you gain access to by being correctable. That is an unusual currency — the entry requirement is not intelligence but a willingness to be told, which is available to anyone at any level of ability.",
      tip: "The entry requirement for wise company is not intelligence but a usable ear. That is available to anybody.",
      action: "Ask someone more experienced than you what you are getting wrong, and take notes on their answer.",
    },
    p902: {
      devotional: "Proverbs describes compounding. The people who gain most from instruction are the ones already receiving it well, which means teachability accelerates over time. It also means the gap between the teachable and the unteachable widens quietly, without either party doing anything dramatic.",
      tip: "Instruction compounds only for people who take it, so the teachable pull away quietly. Neither side does anything dramatic.",
      action: "Ask for feedback today on something you already do well rather than only on something you struggle with.",
    },
    p001: {
      devotional: "Proverbs contrasts accepting with chattering, and the second is the obstacle to the first. Talk fills the space instruction would occupy. Teachability requires a quantity of silence, and the verse implies the fall comes not from ignorance but from never having stopped talking long enough to receive anything.",
      tip: "A heart that accepts instruction outlasts a mouth that never closes. Chatter is how people stay out of reach.",
      action: "Spend one conversation today asking questions only, without offering any opinion of your own.",
    },
    p010: {
      devotional: "Proverbs sets internal certainty against external input. The fool is not described as wrong about everything, only as satisfied with his own assessment. Teachability is the ongoing suspicion that your own eyes are not sufficient, held without collapsing into an inability to decide anything.",
      tip: "Your own way will always look right to you. Teachability is letting a second opinion actually count.",
      action: "Take a decision you consider settled and genuinely ask one person whether you have it right.",
    },
    p037: {
      devotional: "Proverbs scales the principle up to a whole people, which suggests it is structural rather than personal preference. Multiple counsellors are presented as a safeguard against a single failure of judgement, and the stakes named are as high as they get. One trusted voice is not a multitude, and at scale the difference shows.",
      tip: "Counsel is protection against one person's blind spot, and the stakes here are national. This is structural rather than a personality preference.",
      action: "Before your next significant decision, deliberately collect three opinions rather than one.",
    },
    p016: {
      devotional: "Proverbs states the same principle at the level of a plan. Established is the operative word — counsel does not merely improve a plan's quality, it makes it stand up. Teachability at the planning stage is cheaper than teachability after something has already failed.",
      tip: "Advice does not merely improve a plan; it makes it stand. Being teachable before you start is cheaper than being teachable afterwards.",
      action: "Show your current plan to someone likely to find a flaw in it, and ask them to look for one.",
    },
  },

  // ── Joyful ────────────────────────────────────────────────────────────────
  Joyful: {
    ver_41: {
      devotional: "Paul calls this fruit, which is a growing image rather than a manufacturing one. Joy appears second in the list and is not presented as something to be worked up. Fruit is a by-product of a healthy plant, so the practical question this verse raises is about conditions rather than about effort.",
      tip: "Joy is fruit, which means conditions matter more than effort. You cannot squeeze it out on demand.",
      action: "Change one condition today that reliably drains you, rather than trying to feel better inside it.",
    },
    ver_42: {
      devotional: "Jesus assumes light is meant to be visible, and joy is one of the more visible things a person carries. It affects other people whether or not you intend it to. That makes cheerfulness less private than it seems — a mood is something you bring into a room and set down there.",
      tip: "You put your mood down in every room you enter. Other people pick it up whether you offered it or not.",
      action: "Walk into one room today deliberately carrying warmth rather than whatever the last hour left you with.",
    },
    p052: {
      devotional: "Proverbs names a specific corrosive, and it is envy rather than hardship. That is worth sitting with: what most reliably destroys contentment is not what you lack but what you notice someone else having. Rot is slow and internal, which describes accurately how comparison does its damage.",
      tip: "Envy rots quietly from the inside, and it is aimed at what someone else has. A heart at peace is the alternative on offer.",
      action: "Identify one person you envy, and today do something that genuinely celebrates what they have.",
    },
    ver_10: {
      devotional: "Paul describes two forces — one that presses from outside and one that works from within. Joy is affected by both. What you are shaped by by default is rarely cheerful, and the alternative offered is not positive thinking but a slower reordering of how you interpret things.",
      tip: "What shapes you by default is rarely cheerful. Renewal is a slow reordering of how you read things, not positive thinking.",
      action: "Notice one thing you interpreted badly today, and deliberately consider a more generous reading of it.",
    },
    ver_34: {
      devotional: "Jesus gives a rule whose side effect is joy, though that is not its stated aim. Doing for others what you would want tends to produce a better day than being done for. The verse does not argue this; it simply prescribes an action, and the effect is discovered by people who try it.",
      tip: "Treating people the way you would want tends to make your own day better. Nobody promises that; it simply happens.",
      action: "Do for someone today the exact thing you have been quietly hoping someone would do for you.",
    },
    p043: {
      devotional: "Proverbs describes a return that reaches the giver, and joy is one form that return takes. The verse does not specify what comes back or when. Read alongside ordinary experience, the most immediate thing generosity returns is usually a change in the giver's own mood.",
      tip: "The one who waters gets watered. Joy is often the first thing generosity returns.",
      action: "Give something away today without telling anyone, and notice how you feel an hour afterwards.",
    },
    p3102: {
      devotional: "Proverbs is dismissing two things that produce a quick and unreliable kind of pleasure. What is offered instead is durable rather than immediate. Joy built on reverence outlasts joy built on how you are currently being received, which is the practical claim the verse makes.",
      tip: "Charm and beauty buy quick approval that does not hold. What is praised here lasts longer than how you are currently received.",
      action: "Spend twenty minutes today on something that will still matter in ten years rather than on how you appear.",
    },
    ver_45: {
      devotional: "Paul is naming what fear displaces. Joy is not on his list, but it is difficult to hold alongside fear, and the verse implies fear is not the assigned condition. Reading it this way, recovering joy often begins by identifying the specific fear currently occupying the space.",
      tip: "Fear crowds out joy, and fear was never the assignment. Naming the fear is usually where joy starts coming back.",
      action: "Name the specific thing you are afraid of today, say it out loud, and then do one thing you enjoy.",
    },
  },

  // ── Peaceful ──────────────────────────────────────────────────────────────
  Peaceful: {
    p002: {
      devotional: "Proverbs describes two levers, and both are in your hands rather than the other person's. Turning away is a redirection: the wrath does not vanish, it loses its target. Peace here is not passive, it is an active de-escalation performed by choosing the register you answer in.",
      tip: "A gentle answer redirects anger; a harsh one multiplies it. Both levers are in your hand rather than theirs.",
      action: "Answer the most provoking message you receive today in a deliberately gentler register than it was written.",
    },
    p015: {
      devotional: "Proverbs assigns honour to withdrawal, which cuts against the instinct that stepping back looks weak. Keeping aloof is not avoidance of every difficulty; it is declining the quarrel specifically. The verse suggests most quarrels are optional, and that recognising which ones is a skill.",
      tip: "Stepping away from a quarrel is called an honour. Most quarrels are optional, and telling which is a skill.",
      action: "Identify one argument that is available to you today, and deliberately decline to have it at all.",
    },
    ver_20: {
      devotional: "Paul adds two qualifications, and they are unusually honest. The first admits that peace is sometimes not possible. The second limits your responsibility to your own half of it. Peacefulness on these terms means doing your part fully while accepting that the outcome is not entirely yours — which is a relief, because someone else's refusal is not your failure.",
      tip: "Peace is sometimes impossible, and your part stops at your own half. Doing all of your half is the whole of what was asked.",
      action: "Do your whole half today in one strained relationship, and stop trying to control the other half.",
    },
    ver_36: {
      devotional: "Paul assumes the complaints are legitimate — he does not say if you imagine you have a complaint. Bearing with is the ongoing work of tolerating what genuinely annoys you about someone. Peace in this verse costs something continuously rather than being settled once.",
      tip: "Putting up with someone is a bill that arrives daily rather than once. Nobody said the complaint was unreasonable.",
      action: "Choose one thing that genuinely irritates you about someone, and carry it today without raising it.",
    },
    p027: {
      devotional: "Proverbs identifies the fuel rather than the flame. A conflict does not usually continue on its own energy — it continues because it keeps being discussed. That points to a specific and unglamorous form of peacemaking, which is simply not being one of the people supplying wood.",
      tip: "A quarrel needs fuel, and it usually gets it from being retold. Peacemaking is often just refusing to add wood.",
      action: "Refuse today to pass on one piece of conflict-related information you would normally repeat.",
    },
    p035: {
      devotional: "Proverbs describes an active choice with a slow consequence. Repeating a matter is rarely dramatic; it is a comment made in passing. Peace is built here by the accumulation of things you decided not to bring up again, and the verse frames covering as promotion rather than mere restraint.",
      tip: "Covering an offence promotes love; repeating it separates people who were close. The damage comes in passing comments, not scenes.",
      action: "Take one old grievance you still mention occasionally, and decide today to stop mentioning it entirely.",
    },
    p012: {
      devotional: "Proverbs pairs discretion with slowness, which suggests the delay is a judgement rather than a suppression. Overlooking is chosen, not failed to notice. That distinction matters for peace, because unnoticed offences return later while overlooked ones are genuinely finished.",
      tip: "Overlooking is a decision made after seeing clearly. Unnoticed offences come back; overlooked ones are finished.",
      action: "Consciously overlook one offence today, naming it to yourself first so you know you are choosing it.",
    },
    p030: {
      devotional: "Proverbs connects speech to the speaker's own peace rather than to the hearer's. Guarding is a defensive posture, and what it protects is you. Much of the trouble a person carries was introduced by something they said, and the verse presents restraint as self-protection rather than as consideration for others.",
      tip: "Most of what troubles you arrived through something you said. Guarding your mouth is self-protection before it is courtesy.",
      action: "Leave one thing unsaid today that you would normally say, and notice what trouble it saves you.",
    },
  },

  // ── Content ───────────────────────────────────────────────────────────────
  Content: {
    p007: {
      devotional: "Proverbs is describing a power relationship created by owing. Contentment has a practical dimension here: wanting more than you have often ends in an arrangement that costs you freedom. The verse does not moralise about debt, it simply names what debt does to a person's standing.",
      tip: "Owing hands part of your freedom to somebody else. Contentment protects your capacity to decide.",
      action: "Decline one purchase today that you would have to borrow or stretch uncomfortably in order to make.",
    },
    p049: {
      devotional: "Proverbs targets the weariness rather than the wealth. What is being questioned is the exhaustion involved in pursuit. Restraint is offered as the wise response, and it is a decision about effort rather than about possessions — you can be discontent while owning a great deal, and the tiredness is the symptom.",
      tip: "The thing being questioned is the exhaustion, not the money. You can own a great deal and still be tired in exactly this way.",
      action: "Identify one thing you are exhausting yourself to obtain, and take today off from pursuing it.",
    },
    ver_07: {
      devotional: "Jesus describes a link, and it runs from treasure to heart rather than the reverse. That is useful for contentment because it means dissatisfaction can be relocated by moving what you invest in. Where your resources go, your attachment follows, and attachment is what makes a thing feel like enough or not enough.",
      tip: "Your heart ends up wherever your treasure went. Contentment is partly a question of where you have been sending things.",
      action: "Move one regular expense today toward something you want to care about more than you currently do.",
    },
    p025: {
      devotional: "Proverbs contrasts two rates of accumulation, and the slower one lasts. Gathering by hand is unhurried and small. Contentment is built into that method — the person accumulating slowly has to be satisfied with a modest daily result, or they will not stay with it long enough for it to work.",
      tip: "Slow gathering makes it grow; quick gathering makes it vanish. The method requires being satisfied with a modest daily result.",
      action: "Do the small version of something today rather than waiting for the opportunity to do the large version.",
    },
    ver_23: {
      devotional: "Jesus is not dismissing planning; he is addressing the emotional occupation of a day that has not arrived. Contentment is largely a question of which day you are living in. Anxiety about tomorrow removes you from a present that may be perfectly adequate, and the verse points out that tomorrow will still be there to attend to.",
      tip: "Contentment is largely about which day you are living in. Tomorrow will manage its own anxiety without your help.",
      action: "Write down tomorrow's worry, put the paper away, and give your attention to today's actual work.",
    },
    p3001: {
      devotional: "Proverbs offers security from a source that does not fluctuate. Discontent often traces back to insecurity rather than to genuine lack — the sense that you need more in order to be safe. A shield addresses the safety directly, which changes how much accumulating actually feels necessary.",
      tip: "Discontent is often insecurity wearing a shopping list. A shield addresses the safety directly.",
      action: "Name what you are trying to make yourself safe with, and spend ten minutes today praying about it instead.",
    },
    p801: {
      devotional: "Proverbs makes a ranking claim, placing something unownable above everything ownable. Contentment follows from getting this order right. If the most valuable thing available is not purchasable, then the pursuit of possessions is aimed at a lower category than the one you actually want.",
      tip: "If the best thing available cannot be bought, chasing possessions is aiming lower than you meant to. Contentment follows from getting that order right.",
      action: "Spend money or a full hour today on becoming wiser rather than on acquiring one more thing.",
    },
    ver_50: {
      devotional: "The psalm addresses contentment at its usual point of failure — the sight of someone else doing better. Fretting is continuous low-grade agitation. Rest and wait are what the psalm offers instead, and both are stationary, which is the opposite of the striving that comparison provokes.",
      tip: "Contentment usually fails at the sight of someone else prospering. Rest and wait are both stationary; fretting is not.",
      action: "Unfollow or mute one source today that reliably leaves you feeling behind everybody else you know.",
    },
  },

  // ── Focused ───────────────────────────────────────────────────────────────
  Focused: {
    wp_24: {
      devotional: "Nehemiah says this to people trying to draw him into a meeting away from the wall he is rebuilding. It is a refusal without hostility, and it is grounded in a clear sense of what he is currently for. Focus in this account is protected by knowing your work well enough to decline things without arguing about them.",
      tip: "Knowing what you are for is what lets you decline things without arguing. Nehemiah did not come down off the wall to explain himself.",
      action: "Decline one legitimate request today with a plain sentence about what you are currently working on.",
    },
    wp_15: {
      devotional: "Paul names a single goal, which is what makes pressing on possible. Effort divided across several destinations does not accumulate. Focus here is not intensity but singularity, and the verse implies that knowing the one thing is prior to working hard at anything.",
      tip: "One goal is what makes pressing on possible. Effort spread across several destinations never adds up anywhere.",
      action: "Name your one goal for this month, and cut one competing commitment out of your week today.",
    },
    wp_09: {
      devotional: "Jesus asks a rhetorical question about planning, and sitting down is the striking detail. Counting the cost requires a pause before the enthusiasm carries you into a start you cannot finish. Focus depends on finishing, and finishing depends on this arithmetic.",
      tip: "Sit down before you start. Focus is finishing, and finishing is decided by arithmetic done in advance.",
      action: "Sit down today and honestly cost the project you are about to begin, in hours and in money.",
    },
    ver_16: {
      devotional: "Proverbs contrasts planned diligence with haste, not with laziness. Both people in this verse are moving. The difference is that one is moving according to something worked out beforehand, and the other is moving because moving feels productive.",
      tip: "Both the diligent and the hasty are in motion; only one is going somewhere. Focus is planning rather than speed.",
      action: "Write tomorrow's three priorities tonight, before the day starts making the decision for you.",
    },
    p044: {
      devotional: "Proverbs describes a way of stabilising a plan that has nothing to do with tightening it. Committing is a release rather than a grip. For focus, this addresses a specific problem — the anxious over-management of a plan tends to scatter attention rather than concentrate it.",
      tip: "Handing the outcome over frees the attention you were spending on worry. A tightly gripped plan scatters you rather than steadying you.",
      action: "Hand your current project over in prayer this morning, then work on it without checking the outcome.",
    },
    p022: {
      devotional: "Proverbs treats the interior as the source, and focus is downstream of it. A scattered inner life produces scattered work regardless of how the calendar is arranged. Guarding is described as requiring diligence, which implies it is ongoing rather than achieved once.",
      tip: "A scattered interior produces scattered days whatever the calendar says. Focus is guarded upstream.",
      action: "Remove one recurring distraction from your environment today rather than trying harder to resist it.",
    },
    ver_17: {
      devotional: "The psalm asks for an accurate sense of a limited quantity. Focus is what naturally follows from that: you cannot do everything, so something has to be chosen. Numbering is the arithmetic that makes the choosing feel necessary rather than merely advisable.",
      tip: "Numbered days force a choice, because you cannot do all of it. Focus is what that arithmetic produces.",
      action: "Cross one thing off your list today permanently, on the grounds that you will never actually do it.",
    },
    p032: {
      devotional: "Proverbs describes energy without direction, which is the specific failure focus prevents. Missing the way is the result — not stopping, not failing to try, but arriving somewhere unintended. Enthusiasm is not the problem; unexamined enthusiasm is.",
      tip: "Zeal without knowledge is speed in an unchecked direction. Enthusiasm is not the same thing as aim.",
      action: "Pause the thing you are most excited about today and check that it is still pointed where you wanted.",
    },
  },

  // ── Helpful ───────────────────────────────────────────────────────────────
  Helpful: {
    p031: {
      devotional: "Proverbs sets the threshold at ability rather than convenience. In the power of your hand is a narrow test and most people fail it not by refusing but by delaying. Helpfulness described this way is largely a matter of timing — the good was available and simply did not get delivered.",
      tip: "Help that is in your power today and not given is help withheld. Most people fail this by delay rather than by refusal.",
      action: "Deliver today the help you already agreed to give and have somehow still not actually given.",
    },
    ver_34: {
      devotional: "Jesus supplies the missing information most helpfulness lacks — what would actually be useful. People often help in the way that is easiest to give rather than in the way that is needed. This standard corrects that by anchoring the question in your own experience of needing something.",
      tip: "Help the way you would want to be helped, not the way that is easiest to give. That is usually the difference between kind and useful.",
      action: "Ask one person today what would actually help, and then do that rather than what you assumed.",
    },
    ver_19: {
      devotional: "Proverbs uses irrigation imagery, and watering is unspectacular, repeated work that produces results elsewhere and later. Helpfulness has the same shape. The verse's promise is not immediate reciprocity but participation in a system where things circulate.",
      tip: "Watering is repeated, unglamorous work whose results appear elsewhere. Helping puts you inside something that circulates.",
      action: "Do one small helpful thing today whose eventual effect you will never personally get to see.",
    },
    rel_25: {
      devotional: "Paul uses bear, which implies weight transferred rather than advice offered. A burden borne is one you have taken some of onto yourself. That distinguishes real help from sympathy, and it explains why genuine helpfulness costs something and cannot be done at scale.",
      tip: "Bearing a burden means taking weight, not offering commentary. That is why real help cannot be done at scale.",
      action: "Take one concrete task off somebody else's list today, and then quietly complete it yourself.",
    },
    ver_46: {
      devotional: "Hebrews asks for forethought about how to help. Consider implies studying the person — what would move them, what they respond to. This is help that is designed rather than dispensed, and the verse assumes you know someone well enough to do it accurately.",
      tip: "Help thought about beforehand fits better than help improvised. Considering how is part of the instruction.",
      action: "Think about what specifically motivates one person you know, and use that today to encourage them.",
    },
    wp_02: {
      devotional: "Peter assumes everyone has received something and that it was given for other people's use. Managers is the operative word — what you have is being administered rather than owned. Helpfulness follows directly from that arrangement.",
      tip: "You are managing what you were given, not owning it. Everyone got something, and it was issued for other people.",
      action: "Use your strongest skill today on something that chiefly benefits somebody other than yourself.",
    },
    ver_09: {
      devotional: "Ecclesiastes makes a plain productivity argument. Helping is not framed as sacrifice here but as a better arrangement for both parties. That matters, because help offered as pure self-denial tends to be unsustainable, while help offered as sensible cooperation tends to last.",
      tip: "Two do better than one, which makes helping a sensible arrangement rather than a sacrifice. Help offered as pure self-denial rarely lasts.",
      action: "Pair up with someone today on a task that the two of you were each going to do separately.",
    },
    p036: {
      devotional: "Proverbs distinguishes availability from proximity. Being helpful to many people in small ways is easier than being genuinely available to one. Sticking close is the harder and rarer thing, and the verse presents it as the one that actually holds.",
      tip: "Many companions cost little; one person you stick close to costs a great deal. The second is the rarer help.",
      action: "Tell one person today that you are genuinely available to them this week, and mean it specifically.",
    },
  },

  // ── More Forgiving ────────────────────────────────────────────────────────
  "More Forgiving": {
    rel_36: {
      devotional: "The number is not a quota to track but a refusal of quotas. Peter's question assumes forgiveness has a limit that can be reached and then legitimately withdrawn. The answer removes the accounting entirely, which is harder than any specific number would have been.",
      tip: "Seventy times seven is a refusal to keep a ledger, not a new limit. Removing the count is harder than any number would have been.",
      action: "Stop counting one person's offences today, and treat the next one as though it were the first.",
    },
    rel_37: {
      devotional: "Jesus attaches forgiveness to prayer, which gives it a recurring trigger rather than leaving it to whenever you feel ready. If you have anything against anyone is deliberately broad. The instruction turns forgiveness into a regular practice tied to something you already do.",
      tip: "Forgiveness is attached to prayer so it recurs rather than waiting for the right mood. Anything against anyone leaves little room to negotiate.",
      action: "Before you pray today, name one person you hold something against and deliberately let it go first.",
    },
    rel_38: {
      devotional: "Jesus describes a reciprocal pattern, and the last clause is the one worth noticing. Setting someone free is presented as the route to your own freedom, which reframes forgiveness as something you do partly for your own sake. Holding someone accountable inside your own head keeps you in the room with them.",
      tip: "Setting someone free is the route to your own release. Forgiveness is partly self-interest, honestly named.",
      action: "Release one person today from a private judgement you have been quietly holding them under.",
    },
    ver_36: {
      devotional: "Paul pairs bearing with forgiving, which suggests they are different operations. Bearing is tolerating what is ongoing; forgiving is releasing what has happened. Most relationships need both, and confusing them leads to forgiving things that need addressing or enduring things that need releasing.",
      tip: "Bearing with is for what is ongoing; forgiving is for what has happened. Mixing them up means enduring what should have been released.",
      action: "Decide today whether one difficulty needs forgiving or bearing, and then do that specific thing.",
    },
    ver_49: {
      devotional: "The order runs from disposition to action — tenderness makes forgiveness possible rather than following it. Hardness accumulates from unresolved small matters, and once it has set, forgiveness of a large matter becomes very difficult. The verse implies maintenance rather than crisis response.",
      tip: "Forgiveness needs a heart that has not hardened, and hardness accrues from small unresolved things. It is maintenance, not crisis response.",
      action: "Clear one small resentment today before it has any time at all to harden into something larger.",
    },
    p035: {
      devotional: "Proverbs treats forgiveness as partly a decision about speech. An offence you have forgiven but keep mentioning has not really been released. Covering is the practical test — whether the matter has stopped being available to you as material.",
      tip: "An offence you keep mentioning has not actually been released. The test is whether it has stopped being available as material.",
      action: "Go a full day without once referring to a specific thing you say you have already forgiven.",
    },
    ver_24: {
      devotional: "Proverbs offers a route that stops short of full forgiveness because it never escalates into an offence being reckoned at all. Overlooking is cheaper than forgiving. For minor matters the verse suggests this is not avoidance but discretion, and it calls it a glory.",
      tip: "Overlooking is cheaper than forgiving because nothing has to be reckoned at all. For small things that is discretion rather than avoidance.",
      action: "Let one minor slight pass today without registering it as something requiring forgiveness at all.",
    },
    p015: {
      devotional: "Proverbs connects forgiveness to conflict avoidance in a specific way — much of what needs forgiving was generated by a quarrel that did not need to happen. Keeping aloof reduces the volume of material requiring forgiveness later, which is a preventative rather than a remedy. The cheapest forgiveness is the kind you never needed to offer.",
      tip: "Much of what needs forgiving came out of a quarrel nobody needed. Stepping back reduces the material before it exists.",
      action: "Step out of one escalating exchange today before it produces something you will have to forgive.",
    },
  },

  // ── More Encouraging ──────────────────────────────────────────────────────
  "More Encouraging": {
    rel_34: {
      devotional: "Paul uses construction language and adds that they are already doing it. Encouragement here is not a special intervention for people in crisis but a normal ongoing activity between people. Building up implies incremental work — nobody is constructed in a single conversation.",
      tip: "Encouragement is ordinary maintenance between people, not an intervention for a crisis. Nobody is built up in one conversation.",
      action: "Say one specific encouraging thing today to somebody who does not obviously appear to need it.",
    },
    rel_35: {
      devotional: "Proverbs sets a very small input against a very large problem. The disproportion is the encouragement: you do not need to match the weight of someone's anxiety to lighten it. A word is presented as sufficient to change the state of a weighed-down heart.",
      tip: "The remedy is smaller than the problem and still works. You are not being asked to lift the whole weight.",
      action: "Send one specific and warm message today to somebody you know is carrying something heavy.",
    },
    rel_30: {
      devotional: "Proverbs claims a physical effect, which is a striking thing to say about speech. Health to the bones suggests something structural rather than momentary. Encouragement on this account is not flattery producing a brief lift but nourishment producing durable strength.",
      tip: "Pleasant words are credited with reaching the bones, which is a structural claim. Encouragement is nourishment rather than flattery.",
      action: "Tell someone today something true about their character rather than about their recent performance.",
    },
    ver_46: {
      devotional: "Hebrews asks for deliberate thought about how to stir someone. Provoke is a strong verb and it implies encouragement that moves a person rather than merely comforting them. Considering how means the approach is tailored, because what stirs one person leaves another unmoved.",
      tip: "Provoking someone toward good is stronger than comforting them. It also requires knowing what actually moves that particular person.",
      action: "Work out what actually motivates one specific person, and appeal to that when you encourage them today.",
    },
    ver_31: {
      devotional: "Paul frames encouragement as the positive replacement for careless speech rather than as an addition to it. The test is constructive effect. That is demanding in ordinary conversation, where most sentences are neither harmful nor building, and the verse leaves little room for the neutral middle.",
      tip: "The standard is not harmless speech but useful speech. Most sentences are neither, and that is the gap being addressed.",
      action: "Replace one piece of idle commentary today with something that actually builds the person up.",
    },
    ver_19: {
      devotional: "Proverbs describes a return that comes back to the giver, and encouragement is one of the clearest examples. Encouraging someone genuinely tends to change your own outlook in the same moment, which is not the stated point of the verse but is consistent with the picture it draws. You rarely leave an encouraging conversation feeling worse than you went into it.",
      tip: "Encouragement is one of the few gifts that arrives back the same day it is given. Watering does something to the one holding the can.",
      action: "Encourage someone today on a morning when you yourself feel discouraged, and notice the effect.",
    },
    p031: {
      devotional: "Proverbs treats withheld good as a debt. Encouragement is often owed in this sense — you noticed something admirable and did not say it. The verse suggests the noticing creates the obligation, and that silence is a form of keeping back what belongs elsewhere.",
      tip: "You noticed something good and said nothing: that is withheld. The noticing is what creates the debt.",
      action: "Say out loud today one admiring thing you have often thought about someone and never told them.",
    },
    p048: {
      devotional: "Proverbs praises fitness — the right word at the right moment, not simply a good word at any moment. The image is of something crafted and placed. Encouragement described this way requires attention to timing and to the person, which is why the same sentence can land well or badly.",
      tip: "The right word at the right moment is the whole craft. Timing is not a frame around the gift; it is part of it.",
      action: "Wait for the right moment today to say the encouraging thing, rather than saying it at the first opportunity.",
    },
  },

  // ── Better Husband ────────────────────────────────────────────────────────
  //
  // The marital identities are the only place in the library where marriage
  // language belongs. Every other identity stays general on purpose.
  "Better Husband": {
    rel_01: {
      devotional: "Paul sets the standard by an act of self-giving rather than by a feeling or a role. Gave himself up is the measure, and it is costly rather than ceremonial. The instruction is directional: it describes what you spend rather than what you are owed in return.",
      tip: "Love here is priced in what it gave up, not in what it felt. The measure runs outward.",
      action: "Give up one thing today that you genuinely wanted, so that she gets something she needed instead.",
    },
    rel_02: {
      devotional: "Paul adds a warning that assumes bitterness is the likely failure rather than open hostility. Bitterness accumulates quietly out of small unaddressed things and hardens without any decision being made. The instruction is preventative, and it implies the work is noticing resentment early rather than managing it late.",
      tip: "Bitterness is named as the likely failure, and it accumulates without any decision being made. The work is noticing resentment early.",
      action: "Name one small resentment you have been carrying, and deal with it today rather than storing it.",
    },
    rel_03: {
      devotional: "Peter asks for knowledge, which is an unusual requirement to attach to a relationship. It means studying a particular person rather than applying general principles about people. Honour is then given on the basis of what you have actually learned rather than on assumption.",
      tip: "Living according to knowledge means studying this particular person, not people in general. Honour is given on what you learned, not what you assumed.",
      action: "Ask her one question today about something you have never actually asked her about before.",
    },
    rel_04: {
      devotional: "Paul supplies a measure that is always available: how you treat yourself. You already know what consideration you extend to your own comfort, plans and feelings, so the standard requires no guessing about what would be adequate. Whatever allowance you make for your own bad day is the allowance owed.",
      tip: "You already know exactly what consideration you extend to yourself. That is the measure, and it requires no guessing.",
      action: "Extend to her today exactly the same benefit of the doubt you automatically extend to yourself.",
    },
    rel_05: {
      devotional: "Genesis describes leaving before joining, and the order carries weight. Something has to be released for the new bond to hold. One flesh is a unity claim rather than a sentiment, and it implies shared outcomes rather than parallel lives.",
      tip: "Leaving comes before joining. Something has to be genuinely released for the new bond to hold.",
      action: "Identify one loyalty that still quietly competes with your marriage, and deliberately reorder it today.",
    },
    rel_06: {
      devotional: "Proverbs uses an image of visible honour that is worn rather than earned. A crown is displayed publicly. The verse suggests something about how a husband speaks of his wife when she is not present, since a crown that is hidden is not functioning as a crown at all.",
      tip: "A crown is worn where people can see it. How you speak of her when she is absent is the test.",
      action: "Say something admiring about her today in front of someone else, without her being there to hear it.",
    },
    ver_34: {
      devotional: "Jesus gives a general rule that applies with unusual force at close range. Marriage is where you are most likely to expect a standard you do not extend. The measure is your own wanting, which in a shared life is usually specific, immediate and easy to identify.",
      tip: "At home it is easiest to want a standard you never offer. Whatever you wish she would do is the instruction.",
      action: "Do the specific thing today that you have been quietly waiting for her to do for you first.",
    },
    ver_19: {
      devotional: "Proverbs uses the language of irrigation rather than exchange. Watering is repeated, unglamorous and rarely acknowledged in the moment. Applied to a shared life, it describes the ordinary daily investment that produces conditions rather than events.",
      tip: "Watering is daily, repetitive and rarely thanked for. It produces conditions rather than moments.",
      action: "Do one unremarkable but genuinely useful thing for her today that nobody will think to thank you for.",
    },
  },

  // ── Better Wife ───────────────────────────────────────────────────────────
  "Better Wife": {
    rel_07: {
      devotional: "Proverbs describes speech as a settled characteristic rather than an occasional achievement. Faithful instruction suggests reliability over time — the same person saying true things consistently. What is praised here is not eloquence but a steady quality of what gets said.",
      tip: "Wisdom on the tongue is a settled habit, not a good day. Faithful instruction means the same person saying true things for years.",
      action: "Say one true and genuinely useful thing today that you have been softening or leaving unsaid.",
    },
    rel_08: {
      devotional: "Proverbs sets building against tearing down and locates both in the same hands. That is the sharp part: the same person can do either. Building is described as ongoing construction, which implies most of it happens through accumulated ordinary decisions rather than large ones.",
      tip: "The same hands build or tear down. Building is a long accumulation of ordinary decisions.",
      action: "Identify one habit of yours that quietly undermines your home, and choose differently about it today.",
    },
    rel_04: {
      devotional: "Paul names respect specifically, which is a different currency from affection and can be present or absent independently of it. Respect is largely communicated through how someone is spoken to and spoken about. The verse treats it as something deliberately shown rather than merely felt.",
      tip: "Respect is a separate currency from affection and can be missing while affection is not. It travels in tone more than in words.",
      action: "Speak to him today in the tone you would naturally use for someone whose judgement you respect.",
    },
    rel_06: {
      devotional: "Proverbs describes an effect on someone else rather than a quality held privately. A crown confers standing. The image suggests that character has public consequences within a marriage, and that one person's integrity noticeably changes how the other is regarded.",
      tip: "Character has public consequences inside a marriage. One person's integrity changes how the other is seen.",
      action: "Do one thing today that visibly raises his standing with other people rather than your own.",
    },
    rel_30: {
      devotional: "Proverbs claims a restorative effect from speech. Health to the bones implies something structural and slow rather than a momentary lift. In a long relationship, this suggests the cumulative register of ordinary conversation matters more than any individual exchange.",
      tip: "Words are credited with reaching the bones. Over decades the ordinary register of your conversation matters more than any single exchange.",
      action: "Make your ordinary conversation today warmer than usual, in the small unimportant exchanges.",
    },
    rel_34: {
      devotional: "Paul describes mutual construction as an ongoing normal activity. Building up is incremental, and the phrase even as you also do acknowledges it is already happening. Applied to a shared life, encouragement is maintenance rather than intervention.",
      tip: "Encouragement in a shared life is maintenance rather than rescue. It is incremental, and it is already happening.",
      action: "Tell him today one specific thing he is doing well that you have noticed but not mentioned.",
    },
    ver_31: {
      devotional: "Paul applies a construction test to language, and at close range that test gets used many times a day. Most speech in a shared home is ordinary and unconsidered, which is exactly where a standard has the most work to do. The unremarkable sentences are the ones that accumulate into a climate.",
      tip: "The kitchen and the hallway are where this rule does its work. Nobody drafts those sentences carefully, which is exactly the point.",
      action: "Catch one critical sentence today before you say it, and replace it with something genuinely useful.",
    },
    p3102: {
      devotional: "Proverbs dismisses two things that produce quick approval and names something durable instead. The contrast is between what secures attention now and what actually lasts, which is a useful ordering in a relationship measured in decades rather than moments. What is admired at twenty-five and what is trusted at sixty are not the same thing.",
      tip: "Charm and beauty buy attention now; what is praised here lasts. That ordering matters over decades.",
      action: "Spend twenty minutes today on something that builds your character rather than your appearance.",
    },
  },

  // ── Better Father ─────────────────────────────────────────────────────────
  "Better Father": {
    rel_09: {
      devotional: "Paul gives a prohibition and a replacement. Provoking is the named risk, which assumes a father has enough power to produce that reaction without intending to. Nurture is the alternative, and it is a growing word rather than a controlling one.",
      tip: "Provoking assumes you have enough power to do it without meaning to. Nurture is a growing word, not a controlling one.",
      action: "Ask yourself which one of your habits most provokes your child, and change that habit today.",
    },
    rel_10: {
      devotional: "Paul names the outcome he is guarding against, and it is discouragement rather than rebellion. That is a quieter failure and much harder to notice. A discouraged child often looks compliant, which means the warning concerns something that will not announce itself.",
      tip: "The risk named is discouragement, not rebellion, and it is far quieter. A discouraged child often looks well behaved.",
      action: "Look for signs your child has stopped trying at something, and encourage them there today.",
    },
    rel_11: {
      devotional: "Instruction is located in ordinary movement rather than in set lessons. The occasions listed are deliberately mundane — sitting at home, walking somewhere, the start and end of a day — which makes the teaching continuous and mostly informal. Your children learn most of what you believe in the car and at the table, not in the talks you plan. That also means you have far more opportunities than you thought, and lower stakes on each one.",
      tip: "It happens in the car, at the table, on the stairs. Far more chances than you feared, and none of them a performance.",
      action: "Say one true thing about God to your child today during something ordinary, like a car journey.",
    },
    rel_12: {
      devotional: "Proverbs describes a long horizon — the result is named at old age. Training is repetitive by nature. The verse is a proverb rather than a guarantee, and what it offers is a direction worth investing in rather than a mechanism that cannot fail.",
      tip: "The result is named at old age, which is a very long feedback loop. This is a direction to invest in, not a mechanism that cannot fail.",
      action: "Repeat today, without any irritation at all, the lesson your child has still not learned yet.",
    },
    rel_13: {
      devotional: "The psalm frames children as entrusted rather than owned. Heritage implies something received and passed on. That framing changes the posture of fatherhood from producing an outcome to stewarding a person who was given rather than made.",
      tip: "Children are a heritage, which means entrusted rather than owned. The job is stewarding a person, not producing an outcome.",
      action: "Spend twenty unhurried minutes with your child today with no agenda at all for improving them.",
    },
    rel_14: {
      devotional: "Proverbs draws a line from a father's ordinary conduct to his children's benefit. Walks suggests continuous unremarkable behaviour rather than notable acts. The inheritance described is character-shaped rather than material, and it is transmitted by being observed.",
      tip: "Integrity walked out in front of children is the inheritance. It is transmitted by being watched rather than by being explained.",
      action: "Do the honest thing today in a situation where your child is able to actually watch you do it.",
    },
    rel_15: {
      devotional: "Paul states this in unusually strong terms, which indicates how seriously provision is regarded. Provision is broader than money — it covers whatever a household actually needs, and the strength of the language sets it as a baseline rather than an achievement. Presence, attention and steadiness are provision too, and they are harder to outsource.",
      tip: "Provision covers whatever the household actually needs, not only money. The language sets it as a floor rather than an achievement.",
      action: "Identify what your household actually needs from you this week, and supply one part of it today.",
    },
    rel_16: {
      devotional: "Joshua speaks for a household and does so publicly, having just told the people to choose. The declaration is a decision made in advance rather than a response to circumstances. Fatherhood here includes settling a direction that others in the house can then rely on.",
      tip: "Deciding in advance is what lets everyone else in the house rely on it. A direction settled beforehand does not need renegotiating weekly.",
      action: "Say out loud to your family today what your household actually stands for, and then act like it.",
    },
  },

  // ── Better Mother ─────────────────────────────────────────────────────────
  "Better Mother": {
    rel_10: {
      devotional: "Paul addresses fathers directly, and that is the verse's own wording. Taking it as guidance for a mother is a broader application rather than a quotation, resting on the principle underneath it: a parent's authority can wear a child down without anyone intending it. Discouragement is the risk Paul names — not rebellion, but a child concluding that trying is not worth it.",
      tip: "Paul writes to fathers, and the principle underneath reaches any parent: authority can wear a child down without meaning to. Discouragement is the quiet failure.",
      action: "Praise your child today for their effort on something they have not yet managed to do well.",
    },
    rel_11: {
      devotional: "Deuteronomy places instruction inside daily routine rather than beside it. On your heart comes first — what is being transmitted has to be genuinely held before it can be talked about naturally in passing. Children learn what you actually believe from what you say when nothing is at stake.",
      tip: "It has to be in you before it can come out sideways in conversation. Children detect the difference immediately.",
      action: "Talk about something you actually believe today, in the middle of an ordinary task together.",
    },
    rel_13: {
      devotional: "The psalm uses gift language for something that is also relentless daily work. Both are true at once. Holding the gift framing on a difficult day is not denial of the difficulty; it is a deliberate act of memory about what the difficulty is for.",
      tip: "Gift and relentless work are both true on the same day. Remembering the first is not a denial of the second.",
      action: "Write down one thing you are grateful for about your child on a day when they are difficult.",
    },
    rel_07: {
      devotional: "Proverbs describes a settled habit of speech. Faithful implies consistency over years rather than the right words in a crisis. For a mother, most instruction is delivered in small ordinary corrections, and the verse suggests their cumulative character is what forms someone.",
      tip: "A thousand small corrections shape a person more than any speech. What matters is their character, not their number.",
      action: "Give one correction today calmly and with a reason, rather than in the middle of frustration.",
    },
    rel_08: {
      devotional: "Proverbs puts both outcomes within the same person's reach. Building a house here means more than managing it — it describes making a place where people can grow. The tearing down is described as done with her own hands, which insists on agency rather than circumstance.",
      tip: "A house is built into a place people can grow, or quietly taken apart. Both are done with the same hands.",
      action: "Change one thing about the atmosphere of your home today that is within your power to change.",
    },
    rel_12: {
      devotional: "Proverbs describes training rather than telling, which implies repetition and practice. The horizon is long enough that no feedback arrives for years. That makes mothering largely an act of faith in a process whose results are not currently visible.",
      tip: "Training implies repetition, and no feedback arrives for years. Most of it is faith in a process you cannot yet see working.",
      action: "Practise one habit alongside your child today rather than simply telling them all about it.",
    },
    rel_35: {
      devotional: "Proverbs describes a very small remedy for a heavy condition. Children carry anxieties they cannot articulate, and the verse suggests the intervention that helps is often verbal, brief and warm rather than a solution to the underlying problem. You are allowed to lighten something you cannot lift.",
      tip: "Children carry worries they cannot put into words. What helps is usually brief, warm and verbal rather than a solution.",
      action: "Say one specific reassuring thing today to a child who seems worried, without solving anything.",
    },
    ver_33: {
      devotional: "Paul defines love largely by restraint, and patience comes first. In a household the demand for patience is continuous rather than occasional. Reading the list as a description of ordinary parenting makes it considerably more demanding than reading it as a wedding text.",
      tip: "Read as parenting rather than as a wedding text, this list gets considerably harder. Patience heads it, and at home the demand never pauses.",
      action: "Pick the moment when your patience usually fails today, and hold on for thirty seconds longer.",
    },
  },

  // ── Better Son ────────────────────────────────────────────────────────────
  "Better Son": {
    rel_17: {
      devotional: "The commandment attaches a promise to honour, and it does not attach conditions to the parents. Honour is broader than obedience and outlasts childhood, which is why this remains an instruction for adults with ageing parents rather than only for children. The form it takes changes with the years; the obligation does not.",
      tip: "Honour comes with no conditions attached to the parents. It is broader than obedience and it does not expire when you leave home.",
      action: "Do one thing today that honours your parents in a way that genuinely costs you time or convenience.",
    },
    rel_18: {
      devotional: "Proverbs looks forward to a stage when the relationship reverses and the parent becomes vulnerable. Despise is a strong word for what usually happens quietly through impatience. The verse anticipates that ageing parents become easy to dismiss, and forbids it in advance.",
      tip: "Listening to the man who gave you life is a lifelong instruction, not a childhood one. The warning names old age because that is when it lapses.",
      action: "Call or visit a parent today, and let the conversation run considerably longer than you had planned.",
    },
    rel_19: {
      devotional: "Proverbs uses forsake, which implies abandoning something you already have rather than never receiving it. Much parental teaching is absorbed and then quietly dropped in adulthood. The verse treats that dropping as a loss rather than as independence.",
      tip: "Nobody rejects their parents' teaching in one go; it gets put down slowly. Losing it by neglect still counts as losing it.",
      action: "Identify one thing your parents taught you that you have quietly stopped doing, and do it again today.",
    },
    rel_20: {
      devotional: "Paul gives a reason that is simply rightness rather than benefit. In the Lord is a qualifier, indicating this operates within a larger allegiance rather than being absolute. For an adult son the obedience of childhood becomes something closer to serious consideration of counsel.",
      tip: "The reason given is that it is right, not that it pays. In the Lord marks the boundary, and honour continues where obedience stops.",
      action: "Ask a parent's advice today on something that actually matters, and genuinely weigh it before deciding.",
    },
    rel_21: {
      devotional: "Proverbs observes that a child's conduct lands on the parents emotionally, long after they can influence it. That is worth knowing: how you live is still affecting people who raised you. The verse presents this as an ordinary consequence rather than as a burden imposed.",
      tip: "How you live still reaches the people who raised you, long after they can steer it. Gladness is what is at stake, not duty.",
      action: "Tell a parent today about something good you are doing that they would genuinely be glad to hear.",
    },
    rel_15: {
      devotional: "Paul writes this in a passage concerning care for widows in a family, which makes it directly relevant to grown children. Provision flows upward as well as downward, and the strength of the language indicates this is treated as a basic obligation. For grown children this usually looks like time and attention before it looks like money.",
      tip: "Provision runs upward as well as downward. The language is strong enough to make it a floor rather than a kindness.",
      action: "Check today what practical help a parent actually needs from you, and arrange one piece of it.",
    },
    ver_37: {
      devotional: "Proverbs is blunt, and correction from parents is often the hardest to receive because of the history attached to it. The verse makes no exception for that difficulty. Loving correction means valuing what it produces enough to tolerate who it comes from.",
      tip: "Correction from parents is the hardest kind to take, and no exception is offered. Loving it means wanting the knowledge more than the dignity.",
      action: "Receive one piece of parental criticism today without defending yourself, and consider it seriously.",
    },
    p051: {
      devotional: "Proverbs promises belonging to the correctable. For a son, parents are usually the longest-standing source of unwelcome observation, and they frequently have information nobody else has. The verse suggests the willingness to hear it is what admits you to wiser company generally.",
      tip: "The people who raised you have watched you longer than anyone. That makes their observations harder to hear and worth more.",
      action: "Ask a parent today what they think your biggest blind spot is, and write their answer down.",
    },
  },

  // ── Better Daughter ───────────────────────────────────────────────────────
  "Better Daughter": {
    rel_17: {
      devotional: "The commandment is given without conditions attached to the parents' performance. Honour concerns how someone is treated and spoken of rather than whether their views are adopted, which makes it possible even where agreement is not. You can honour someone whose choices you would not have made.",
      tip: "How you speak about them counts as much as what you do for them. Agreement was never part of the requirement.",
      action: "Speak about your parents today in a way you would be entirely content for them to overhear.",
    },
    rel_18: {
      devotional: "Proverbs pairs listening with a warning about later years. The two are connected: a habit of listening built early is what makes patience possible when a parent becomes slower, more repetitive or more difficult to be around. Practising it now is what makes it available later, when it costs more.",
      tip: "The patience you will need later is a habit you build now. Listening young is what makes listening at eighty possible.",
      action: "Listen to a parent today without interrupting, correcting them, or hurrying them along at all.",
    },
    rel_19: {
      devotional: "Proverbs names both parents and both kinds of transmission — instruction given deliberately and teaching absorbed by example. The second is usually larger and less examined. Much of what a daughter carries was never formally taught to her at all.",
      tip: "Deliberate instruction and absorbed example are both named. The second is larger, and most of it was never formally taught.",
      action: "Name one thing you learned from your mother without being taught it, and use it deliberately today.",
    },
    rel_20: {
      devotional: "Paul appeals to rightness rather than to outcome. The phrase in the Lord sets the boundary — this is obedience within a larger loyalty rather than an unlimited one. For an adult daughter that boundary matters, and so does the honour that remains once obedience no longer applies.",
      tip: "In the Lord is the boundary: this is obedience inside a larger loyalty. What remains when obedience no longer applies is honour.",
      action: "Honour a parent today in something specific, even in an area where you have chosen differently.",
    },
    rel_21: {
      devotional: "Proverbs is describing the emotional reach of a grown child's choices. Parents remain affected by how their children live, without any power to change it. That is a quiet responsibility, and the verse names gladness rather than obligation as what is at stake.",
      tip: "Your parents are still affected by how you live and can no longer do anything about it. That is a quiet kind of responsibility.",
      action: "Share one piece of good news with a parent today that you would normally not bother mentioning.",
    },
    ver_38: {
      devotional: "Peter describes voluntary lowering with a promise attached to timing. Due time is not specified. In family relationships this is often the relevant instruction — taking a lower position now, without knowing when or whether the situation will change.",
      tip: "Taking the lower place is voluntary, and the timing is not specified. In families that is usually the whole instruction.",
      action: "Take the lower position today in one family disagreement rather than pressing your own case further.",
    },
    ver_21: {
      devotional: "Proverbs describes a habit that is especially strong with family, where you believe you already know what will be said. Long history makes premature answering feel justified. The verse does not allow for that exception, and treats the assumption itself as the failure.",
      tip: "Long history makes it feel reasonable to answer early. Assuming you already know what they will say is itself the failure.",
      action: "Let a family member finish an argument you have heard before, as though you were hearing it fresh.",
    },
    ver_33: {
      devotional: "Paul's list applies unusually sharply within families, where envy between siblings and pride about one's own choices both find easy footing. Patience heads the list, and family is generally where the longest history of provocation makes it hardest to sustain. Nowhere is patience tested as often, or as unglamorously, as at home.",
      tip: "Envy and pride both find easy footing among siblings. Patience heads the list, and family is where it wears thinnest.",
      action: "Respond patiently today to whichever family member most reliably manages to test your patience.",
    },
  },

  // ── Better Brother ────────────────────────────────────────────────────────
  "Better Brother": {
    rel_22: {
      devotional: "The psalm calls unity both good and pleasant, which are different claims — one moral, one experiential. Unity between siblings is not automatic and usually has to be chosen repeatedly. The psalm treats its presence as worth remarking on, which suggests it is not the default.",
      tip: "Unity between brothers is remarked on because it is not the default. It has to be chosen again and again.",
      action: "Make one deliberate move toward unity today with whichever sibling you feel furthest from.",
    },
    rel_23: {
      devotional: "Proverbs describes sibling conflict as unusually hard to resolve, using military imagery for the difficulty. Shared history makes both the offence and the defences deeper. The verse is realistic rather than discouraging: it explains why this takes more than an ordinary apology.",
      tip: "An offended brother is harder to reach than a fortified city. Shared history deepens both the wound and the defences.",
      action: "Make the first move today toward a brother or sister you have a long-standing dispute with.",
    },
    rel_24: {
      devotional: "Paul describes actively giving precedence. Between siblings this cuts against a long habit of comparison and ranking. Preferring one another means deliberately putting the other ahead in a relationship where keeping score began very early.",
      tip: "Preferring one another cuts across a scoreboard that started in childhood. Honour given first is what breaks the habit.",
      action: "Praise a sibling today for something you have quietly and privately felt competitive about.",
    },
    rel_25: {
      devotional: "Paul asks for weight to be shared. Siblings often know each other's burdens more accurately than anyone else and are simultaneously the least likely to offer, because the relationship has its own history. Bearing means taking on part of the load rather than commenting on it.",
      tip: "The person most likely to understand your load is the one least likely to offer. Bearing it means taking some, not naming it.",
      action: "Take on one practical burden for a sibling today without waiting to be asked to do it at all.",
    },
    ver_32: {
      devotional: "Proverbs assigns a specific function to siblinghood — it is what adversity is for. That reframes difficult seasons as the occasion the relationship exists to meet rather than an interruption to it. Born for suggests the role was there before the crisis arrived.",
      tip: "Hard seasons are the assignment, not an interruption of it. The role was in place long before it was needed.",
      action: "Contact the sibling currently going through the hardest time, and offer something concrete.",
    },
    p035: {
      devotional: "Proverbs warns about repetition, and families keep unusually long records. Old stories get retold at gatherings, often affectionately, and still do damage. Covering an offence within a family means retiring material that has been in circulation for years.",
      tip: "Families keep the longest records, and old stories get retold with affection and still land badly. Covering means retiring material that has circulated for years.",
      action: "Retire one old family story today that is funny to everybody except the person it is about.",
    },
    p036: {
      devotional: "Proverbs uses the sibling bond as its benchmark for closeness, which is a high compliment to what the relationship can be. It also implies the bond is not automatic — being born a brother is the starting position rather than the achievement. Shared childhood is a head start, not a relationship.",
      tip: "Blood puts you in the room; nothing about it makes you close. The closeness has to be built after that.",
      action: "Do something today that makes you a closer brother than mere family membership would require.",
    },
    ver_20: {
      devotional: "Paul's two qualifications matter especially with siblings, where one party may not be willing. Your portion is defined precisely: as much as it depends on you. Peace here is a responsibility to discharge fully rather than a result you can guarantee. You can do everything right and still not be reconciled — and you would still have done your part.",
      tip: "Your half is defined precisely, and the other person may not be willing. Doing your part fully is possible even when reconciliation is not.",
      action: "Do your entire half today in a sibling relationship that is strained, and then leave the rest.",
    },
  },

  // ── Better Sister ─────────────────────────────────────────────────────────
  "Better Sister": {
    rel_22: {
      devotional: "The psalm celebrates something that requires ongoing maintenance. Family unity is rarely achieved once and then held; it is repaired repeatedly. Calling it pleasant is worth noticing, because the work involved is not, and the psalm is pointing at the result rather than the process.",
      tip: "Family unity is repaired repeatedly rather than achieved once. What is called pleasant is the result, not the work.",
      action: "Do one deliberate repair today in a sibling relationship rather than waiting for it to settle itself.",
    },
    rel_24: {
      devotional: "Paul asks for warmth and for precedence together. Between sisters, comparison often runs along lines set in childhood and never revisited. Preferring one another interrupts that pattern by deliberately handing over ground that was previously contested.",
      tip: "Comparison between sisters usually runs along lines drawn in childhood. Preferring one another hands back ground that was contested.",
      action: "Give a sibling credit today in the exact area you have always quietly competed with them over.",
    },
    rel_25: {
      devotional: "Paul describes shared weight rather than sympathy at a distance. Sisters often carry a disproportionate share of family logistics and care. The instruction is mutual, which means it also licenses asking for help rather than only offering it.",
      tip: "Sisters often carry a disproportionate share of the family load. The instruction is mutual, so asking is as much a part of it as offering.",
      action: "Ask a sibling today to take one thing off you that you have been carrying entirely on your own.",
    },
    rel_34: {
      devotional: "Paul frames encouragement as reciprocal and ongoing. Between siblings, encouragement often stops in adulthood because the relationship settles into logistics. The verse describes something continuous, which suggests deliberately restarting it where it has quietly lapsed.",
      tip: "Encouragement often stops in adulthood once the relationship becomes logistics. What is described is ongoing, so it has to be restarted where it lapsed.",
      action: "Send a sibling one message today that is purely encouraging and contains no logistics at all.",
    },
    ver_09: {
      devotional: "Ecclesiastes makes a practical argument for partnership. Siblings share history, context and often responsibilities for parents, which makes them unusually well placed to work together. The verse suggests that acting jointly produces better outcomes than dividing the ground.",
      tip: "Shared history and shared responsibilities make siblings unusually well placed to work together. Two really do get a better return than one.",
      action: "Coordinate with a sibling today on one family responsibility you have each handled separately.",
    },
    ver_46: {
      devotional: "Hebrews asks for deliberate thought about how to stir someone. Siblings usually know exactly what would motivate each other, which makes this instruction unusually actionable — and unusually easy to use badly, since the same knowledge can be used to needle rather than to stir. Aim it at what would genuinely help her rather than at what would land.",
      tip: "Siblings know exactly what would move each other, which makes this both easy to do and easy to misuse. The same knowledge can needle instead of stir.",
      action: "Use what you know about a sibling today to stir them toward something good rather than to needle.",
    },
    rel_35: {
      devotional: "Proverbs offers a small intervention for a heavy state. Between siblings, a kind word carries additional weight because it comes from someone with a long view of who you are, and it lands differently for exactly that reason. Nobody else can say it with quite the same authority.",
      tip: "A kind word from someone with a long view of you lands differently. That is why it weighs more between siblings.",
      action: "Tell a sibling today about one good thing you have watched them become over the last few years.",
    },
    ver_32: {
      devotional: "Proverbs describes a relationship built for difficulty. At all times covers the unremarkable stretches as well as the crises, and both are named. The verse implies availability maintained through ordinary seasons is what makes availability in a crisis possible at all.",
      tip: "At all times covers the quiet stretches, not only the crises. Availability kept up in ordinary weeks is what makes it real in a hard one.",
      action: "Make contact with a sibling today for no reason at all, at a time when nothing at all is wrong.",
    },
  },

  // ── Better Friend ─────────────────────────────────────────────────────────
  "Better Friend": {
    rel_26: {
      devotional: "Jesus sets the ceiling of friendship at total cost, and says it about the people he is speaking to. Most friendships are never asked for anything like that. What the standard does is establish a direction, and it makes smaller sacrifices look like the beginning of something rather than the whole of it.",
      tip: "The ceiling of friendship is set at total cost, which most friendships never approach. It sets a direction and makes small sacrifices look like a start.",
      action: "Give up something you genuinely wanted today so that a friend gets something they needed instead.",
    },
    rel_27: {
      devotional: "Proverbs contrasts painful honesty with pleasant flattery and calls the first faithful. A wound here is a truth that hurt. The verse assumes real friendship will occasionally involve saying something the other person does not want to hear, and treats avoiding it as the lesser loyalty.",
      tip: "A wound from a friend is faithful; flattery from an enemy is abundant. Avoiding the hard sentence is the lesser loyalty.",
      action: "Tell a friend today the true thing you have been avoiding because you knew it would be unwelcome.",
    },
    rel_28: {
      devotional: "Proverbs compares good advice to something pleasant rather than to something bitter, which is a different emphasis from the wounds of the previous verse. Earnest is the operative word — counsel given with evident care lands as a gift rather than as criticism. The same advice from someone who has not earned it lands as interference.",
      tip: "Advice offered with obvious care arrives as perfume rather than as correction. Care is what carries it.",
      action: "Give a friend one piece of genuine counsel today, and make your care for them obvious in it.",
    },
    p035: {
      devotional: "Proverbs names the specific casualty: best friends. Close friendship generates more material for repetition because more is known. The verse points at how the closest relationships are ended, and it is rarely by a single betrayal.",
      tip: "The closer the friendship, the more material there is to repeat. Best friends are rarely separated by one betrayal.",
      action: "Decline today to repeat something a friend told you, even to someone who would find it harmless.",
    },
    ver_32: {
      devotional: "Proverbs sets the standard at all times, which includes the long stretches when nothing is happening. Friendship is often lost during those rather than during difficulty. The verse implies continuity is the actual test, and adversity merely reveals whether it was maintained.",
      tip: "The quiet years are where friendships are actually kept or lost. A crisis only shows what was already there.",
      action: "Contact a friend today whom nothing is currently happening with, simply in order to stay in touch.",
    },
    ver_02: {
      devotional: "Proverbs uses an image involving friction. Sharpening requires contact and resistance, which means a certain amount of disagreement is part of the function rather than a failure of it. The result is a keener edge on both parties, since both pieces of iron are altered.",
      tip: "Sharpening needs contact and friction, so some disagreement is the function rather than the failure. Both pieces of iron are changed.",
      action: "Have the disagreement with a friend today that you have been smoothing over to keep the peace.",
    },
    ver_46: {
      devotional: "Hebrews asks for deliberate thought about how to move someone. Friends are unusually well placed for this because they know what actually motivates each other. Consider implies the approach is designed rather than generic, which is what distinguishes it from generalised encouragement.",
      tip: "Friends know what actually motivates each other, which makes the nudge specific rather than generic. That is what considering how buys you.",
      action: "Push a friend today toward the good thing that you know perfectly well they have been avoiding.",
    },
    p036: {
      devotional: "Proverbs contrasts quantity with depth and treats quantity as a genuine risk. Sticking close is described as exceeding even a family bond, which sets a high bar. The verse implies choosing where to invest, since this kind of closeness cannot be given to many.",
      tip: "Many companions can ruin you; one who sticks close is rarer than family. This kind of closeness cannot be spread thin.",
      action: "Name the two friendships that are worth real investment, and give one of them proper time today.",
    },
  },

  // ── Better Communicator ───────────────────────────────────────────────────
  "Better Communicator": {
    rel_30: {
      devotional: "Proverbs claims two effects — immediate pleasure and structural benefit. Health to the bones is the surprising half, suggesting words do something durable rather than only momentary. Communication on this account has consequences that outlast the conversation.",
      tip: "Pleasant words are credited with reaching the bones. What you say outlasts the conversation it was said in.",
      action: "Say something to someone today that they will still be carrying around with them next week.",
    },
    p048: {
      devotional: "Proverbs praises fit rather than content. The image is of something valuable placed in a setting that suits it, and both parts matter. Timing and framing are presented as constituting the value, which means a true statement delivered badly is not the same gift.",
      tip: "Right words in the wrong setting are worth less than they should be. Delivery is not packaging; it is part of the thing.",
      action: "Wait for the right moment today to say something important rather than saying it immediately.",
    },
    rel_32: {
      devotional: "Paul requires two qualities at once and then individualises the standard. Each one means the same words are not appropriate for everybody. Good communication here involves knowing your audience well enough to adjust without becoming insincere.",
      tip: "Knowing how to answer each one means the standard changes with the person. Grace and salt together rule out both blandness and harshness.",
      action: "Adjust how you deliver one message today specifically for the person who will be receiving it.",
    },
    rel_33: {
      devotional: "Proverbs contrasts gentleness with deceit rather than with harshness, which is an unexpected pairing. It suggests the opposite of gentle speech is not blunt speech but dishonest speech. Crushing is a strong image for what dishonesty does to the person receiving it.",
      tip: "The opposite of a gentle tongue here is a deceitful one, not a blunt one. Deceit is what crushes; directness does not.",
      action: "Say the direct and honest thing today, in the very gentlest words you are able to find for it.",
    },
    ver_31: {
      devotional: "Paul replaces a prohibition with a positive standard. Only is a strong word — it leaves little room for speech that is merely harmless. The test is constructive effect, which most casual conversation would not survive if applied strictly.",
      tip: "Only what builds is a high bar, and it leaves no room for merely harmless speech. Most conversation would not survive it applied strictly.",
      action: "Audit one conversation today and count how much of what you said actually built anything at all.",
    },
    ver_26: {
      devotional: "Proverbs makes a volume argument: more words statistically produce more error. Restraint is presented as wisdom rather than as reticence. The insight is not that speech is dangerous but that quantity increases exposure regardless of intent.",
      tip: "More words mean more of them will be wrong. Restraint is wisdom rather than reticence.",
      action: "Say noticeably less than you want to in one conversation today, and see what the silence produces.",
    },
    ver_06: {
      devotional: "Proverbs describes causation running from your tone to the other person's state. That places a good deal of a conflict's trajectory in the hands of whoever answers. The verse is unusually practical, describing an effect you can produce deliberately within a single sentence.",
      tip: "Whoever answers holds a good deal of the conflict's direction. This is an effect you can produce inside one sentence.",
      action: "Answer one heated message today in a register deliberately calmer than the one it arrived in.",
    },
    p046: {
      devotional: "Proverbs is dryly observing that silence conceals. There is a genuine point beneath the wryness: speech reveals, and constant speech reveals everything including what was not thought through. Discernment and restraint look identical from outside.",
      tip: "Every extra sentence tells people something about you, including the unconsidered ones. Restraint edits before it broadcasts.",
      action: "Hold back one opinion today until you have had proper time to work out whether it is right.",
    },
  },

  // ── Productive ────────────────────────────────────────────────────────────
  Productive: {
    wp_21: {
      devotional: "Proverbs contrasts working what you have with pursuing what you imagine. His land is specific — the ground already assigned to you. Productivity here begins with accepting the actual material in front of you rather than waiting for better material.",
      tip: "Work the land you have and there is food; chase the imagined one and there is poverty. The ground in front of you is the material.",
      action: "Work today on the project you already have rather than the one you keep imagining starting.",
    },
    wp_26: {
      devotional: "Proverbs adds a judgement about comprehension: chasing fantasies is not merely unproductive but reveals a failure to understand how results are produced. Tilling is repetitive and slow, and the verse presents that repetition as the actual mechanism. The unglamorous ground in front of you is where the food actually comes from.",
      tip: "Chasing fantasies is called a failure of understanding, not just of effort. Repetition on real ground is the mechanism.",
      action: "Do the same repetitive task today that produced your last real result, without varying it.",
    },
    wp_12: {
      devotional: "Paul supplies a reason for persistence rather than only an instruction: the work is not wasted. Effort sustained by that belief survives seasons with no visible output, which is exactly when most sustained effort stops. Productivity that depends on seeing results will always be fragile, because results are slow and uneven. Steadiness is what you have when the evidence has not arrived yet.",
      tip: "Labour that is not in vain survives the seasons with nothing to show. Productivity built on visible results is always fragile.",
      action: "Continue today with the work that has produced no visible result at all for several weeks.",
    },
    ver_16: {
      devotional: "Proverbs contrasts planned work with hurried work, and both involve effort. Haste is described as rushing, which conveys motion without direction. The verse suggests productivity is a function of planning quality rather than of speed.",
      tip: "Plans lead to profit and haste leads nowhere, though both involve effort. Productivity is a function of thinking rather than speed.",
      action: "Spend the first twenty minutes of today planning the work rather than starting it immediately.",
    },
    p039: {
      devotional: "Proverbs sets doing against discussing. All hard work is inclusive — the verse does not distinguish between kinds of labour, only between labour and talk about labour. Planning is useful, but the verse is pointing at the substitution of conversation for effort.",
      tip: "Any hard work pays; talking about hard work pays nothing. The tasks are not ranked, only those two activities.",
      action: "Replace one meeting or discussion today with a solid hour of actually doing the thing itself.",
    },
    p044: {
      devotional: "Proverbs describes a way of stabilising work that involves releasing rather than gripping. Committing something means transferring responsibility for the outcome. That frees a considerable amount of energy usually spent on anxiety about results, and that energy is available for the work itself.",
      tip: "Committing the work transfers the anxiety about outcomes. That is energy returned to the work itself.",
      action: "Hand today's outcome over in prayer this morning, then work without checking on the results.",
    },
    wp_05: {
      devotional: "Ecclesiastes removes selectivity from the standard. Whatever is deliberately broad, and might is total rather than proportional. The instruction is uncomfortable because most people calibrate effort to how much a task appears to matter, and this verse refuses that calculation.",
      tip: "Give it your might even when it does not look worth it. The size of a task is not the measure of the effort owed.",
      action: "Give your full effort today to a task that you privately consider to be beneath your attention.",
    },
    p038: {
      devotional: "Proverbs points out that both parties want the same thing. Desire is not the differentiator; it is present in both. What separates them is whether wanting was converted into working, which makes motivation a much less useful explanation than it appears.",
      tip: "Both of them wanted it equally. Only one turned wanting into doing.",
      action: "Take one thing you have wanted for months, and do the first concrete step toward it today.",
    },
  },

  // ── Prepared ──────────────────────────────────────────────────────────────
  Prepared: {
    wp_09: {
      devotional: "Jesus asks this rhetorically, assuming the answer is obvious. Sitting down is the detail worth noticing — preparation requires a deliberate stop. The concern is finishing rather than starting, which is where most unprepared efforts fail.",
      tip: "Count the cost sitting down, before enthusiasm carries you into a start you cannot finish. The concern is finishing, not beginning.",
      action: "Cost out in full today the thing you were about to start, including what it needs to finish.",
    },
    wp_08: {
      devotional: "Proverbs asks for current knowledge of what you are responsible for. Know well implies more than a general sense. Preparation depends on accurate information about your actual position, and most unpleasant surprises are things that could have been known earlier by looking.",
      tip: "Know well is more than a general impression. Most unpleasant surprises could have been seen earlier by looking properly.",
      action: "Look properly today at the numbers or the details that you have been carefully avoiding checking.",
    },
    p017: {
      devotional: "Proverbs describes two people encountering the same information. The danger was visible to both. What differs is the response — one acts on what was seen and the other continues. Preparation here is less about foresight than about acting on foresight you already have.",
      tip: "The danger was visible to both of them. What separates the prudent from the simple is acting on what was already seen.",
      action: "Act today on one risk you have already identified and have so far been doing nothing about.",
    },
    p042: {
      devotional: "Proverbs repeats the observation with takes refuge rather than hides. Refuge implies a prepared place — somewhere to go that was arranged beforehand. That adds a dimension: prudence includes having built the shelter before the weather arrived.",
      tip: "Refuge implies somewhere prepared in advance. Prudence is having built the shelter before the weather came.",
      action: "Build one buffer today, in savings or time or margin, well before you actually need to use it.",
    },
    p050: {
      devotional: "Proverbs prescribes a sequence in which capacity precedes comfort. The house is legitimate and simply comes second. Preparation described this way is largely about order, and the temptation it addresses is doing the enjoyable part before the enabling part.",
      tip: "Field first, house second. The temptation is always to do the enjoyable part before the part that makes it possible.",
      action: "Do the enabling work today and postpone the enjoyable part of the project until it is done.",
    },
    ver_16: {
      devotional: "Proverbs ties outcomes to planning. Diligent modifies plans here rather than effort, which is worth noticing: the diligence is applied to the thinking. Haste is not merely fast but unprepared, and the verse treats the two as inseparable.",
      tip: "The diligence is in the plans, not only in the effort. Haste is not merely fast; it is unprepared.",
      action: "Write out the full sequence of steps today before beginning the next stage of your project.",
    },
    p029: {
      devotional: "Proverbs sets careful consideration against uncritical acceptance. His ways is the object — the prudent man examines his own course rather than merely evaluating claims. Preparation involves regular review of the direction you are already travelling in.",
      tip: "The prudent examine their own course rather than swallowing whatever arrives. Preparation includes reviewing the direction you are already going.",
      action: "Review today whether the plan you are executing still matches the situation you are actually in.",
    },
    p037: {
      devotional: "Proverbs presents consultation as a form of preparation. Other people see the risks you cannot, which makes gathering counsel a way of extending your own foresight. The stakes named are national, which indicates the principle is structural rather than optional.",
      tip: "Counsel extends your own foresight by borrowing other people's. The stakes named are national, so this is not optional advice.",
      action: "Ask two people today what could go wrong with your plan, and write down everything they say.",
    },
  },

  // ── Excellent ─────────────────────────────────────────────────────────────
  Excellent: {
    wp_06: {
      devotional: "Proverbs observes that skill opens doors, and it does so without moralising about ambition. The verse simply notes that competence gets noticed and relocated. Excellence in this account is a route rather than a virtue held for its own sake.",
      tip: "Skill relocates people. Competence is noticed without needing to be advertised.",
      action: "Spend a full hour today deliberately improving the single skill your work most depends upon.",
    },
    wp_07: {
      devotional: "Paul makes the audience for good work explicit, and it is not the person paying for it. Work that needs no shame is work that survives inspection — including your own, later, when nobody else is looking. Excellence here is defined by what you could stand behind rather than by what was accepted. Plenty of work is approved and still not good.",
      tip: "Do it so that you would not wince if it came back to you in a year. That is a stricter test than approval.",
      action: "Redo today the piece of work you were quietly not proud of but which passed inspection anyway.",
    },
    wp_19: {
      devotional: "Paul extends the standard to everything, including speech. Whatever removes the category of work that does not count. That is the demanding part, since most people maintain a private list of tasks they consider exempt from their own standards.",
      tip: "Word and deed are both in scope, which removes the private list of things that do not count. There is no exempt category.",
      action: "Take a task you have quietly exempted from your own standards, and do it properly again today.",
    },
    wp_23: {
      devotional: "The psalm asks twice, which suggests the request matters. Establish means to make lasting. This is a prayer about durability rather than about success, and it acknowledges that whether work endures is not entirely within the worker's control.",
      tip: "Asking for the work to be established is a prayer about durability, not success. Whether it lasts was never entirely yours.",
      action: "Ask that today's work would last, then do it as though the lasting depended on the quality.",
    },
    wp_22: {
      devotional: "The three qualities Paul lists concern character rather than output. Incorruptibility is the strongest of them: work that cannot be bought off. Excellence on this account includes the conditions under which the work was produced, not only how it turned out. How you got the result is part of the result.",
      tip: "Integrity and incorruptibility are about the making, not the made thing. The method is part of what you produced.",
      action: "Refuse one shortcut today that absolutely nobody else would ever have noticed you were taking.",
    },
    ver_12: {
      devotional: "Paul relocates the audience, which changes the standard in both directions. Work no one will praise still matters, and work that would impress people is not thereby adequate. Heartily concerns the manner as much as the result, which makes this about engagement rather than output alone.",
      tip: "Working as for the Lord cuts both ways: unpraised work still counts, and impressive work is not automatically enough. Heartily is about manner as much as output.",
      action: "Do one piece of work today at full standard that nobody will ever see or comment upon at all.",
    },
    ver_48: {
      devotional: "Paul chooses the most ordinary examples available. That placement is the argument: if eating can be done to that end, no task is too small to be done well. Excellence becomes a question of attention rather than of the significance of the work.",
      tip: "If eating can be done to God's glory, nothing is too small to do well. Excellence becomes a matter of attention rather than importance.",
      action: "Bring your full attention to the most trivial task on your list today rather than rushing it.",
    },
    p047: {
      devotional: "Proverbs notes that work communicates character without commentary. Pure and right are two separate tests — one about motive and one about execution. Excellence, measured this way, is visible to observers long before it is claimed by the worker.",
      tip: "Pure and right are two tests: one for motive, one for execution. Both are visible to other people before you claim either.",
      action: "Check one piece of your work today against both tests: was it done well, and done honestly.",
    },
  },

  // ── Good Steward ──────────────────────────────────────────────────────────
  "Good Steward": {
    wp_02: {
      devotional: "Peter assumes everyone received something and that it was given for other people's benefit. Managers is the governing word — what you hold is administered rather than owned, which sets the terms for how it may be spent. Whatever you were given was issued with somebody else in mind.",
      tip: "You are a manager of what you received, not its owner. That single word sets the terms for how it can be spent.",
      action: "Use one thing you are unusually good at today entirely for somebody else's benefit rather than your own."
    },
    wp_17: {
      devotional: "Jesus draws a line from how money is handled to what else can be entrusted to a person. Money is treated as the lesser thing and as the test for the greater, which makes financial habits a matter of character rather than of arithmetic. How you handle a small amount is already the answer about a larger one.",
      tip: "Money is the smaller thing and the test for the larger. How you handle it is a character question, not an arithmetic one.",
      action: "Handle one financial decision today exactly as you would if somebody you respected were reviewing it."
    },
    wp_08: {
      devotional: "Proverbs asks for current, accurate knowledge of what is under your care. Know well excludes a vague impression. Stewardship begins with looking properly at what you actually have, which is a step people skip when they suspect the picture will be uncomfortable.",
      tip: "Know the state of what is in your care, not roughly but well. People avoid this step exactly when they suspect the answer.",
      action: "Check the real state of one thing you are responsible for today rather than relying on your impression."
    },
    wp_03: {
      devotional: "Paul names the single requirement, and it is faithfulness rather than results. Found is passive, implying an inspection you do not schedule. Stewardship on these terms is about being consistent with what was entrusted rather than about producing an impressive outcome from it.",
      tip: "Stewards are required to be faithful, not impressive. The thing you are managing belongs to someone else.",
      action: "Do one thing today exactly as it was entrusted to you rather than as you would have preferred to do it."
    },
    ver_29: {
      devotional: "Jesus states a principle about scale that runs upward from small things. For stewardship this means the current amount is never too small to be the real test. Waiting for larger responsibility before becoming careful gets the sequence exactly backwards.",
      tip: "Whatever amount you have now is the real test. Waiting for more before becoming careful has the sequence backwards.",
      action: "Steward the smallest resource in your care today with the attention you would give a large one."
    },
    p007: {
      devotional: "Proverbs describes an arrangement that transfers authority. Debt is not condemned outright, but its effect on standing is named plainly. Stewardship includes protecting your own capacity to decide, since borrowed money quietly hands some of that decision-making away.",
      tip: "The borrower serves the lender; that is described, not approved. Stewardship protects your own freedom to choose.",
      action: "Take one concrete step today toward reducing an obligation that limits your freedom to choose."
    },
    p025: {
      devotional: "Proverbs contrasts two methods and two outcomes. Gathering by hand is slow and unspectacular. The verse claims durability for the slower method, which is a claim about how things actually last rather than about how quickly they can be acquired.",
      tip: "What is gathered by hand grows and what comes easily leaves. The slow method is a claim about durability.",
      action: "Add one small honest amount today to something you are building slowly rather than seeking a shortcut."
    },
    ver_07: {
      devotional: "Jesus describes attachment following investment. For stewardship this is diagnostic: a look at where your resources actually go will tell you what you value, regardless of what you would say if asked. The direction runs from spending to caring rather than the reverse.",
      tip: "Follow the money and you will find the heart. Where your resources go is a more honest report than what you would say.",
      action: "Look at last month's spending today and name what it says you value, without defending the answer."
    },
  },

  // ── Servant Leader ────────────────────────────────────────────────────────
  "Servant Leader": {
    wp_04: {
      devotional: "Jesus does not forbid the ambition — he redirects the route. Greatness is left standing as a legitimate aim, and the path to it is inverted. That is a harder teaching than a prohibition would have been.",
      tip: "Greatness is not forbidden; the route to it is inverted. That is harder than a prohibition would have been.",
      action: "Take on the least visible task in your team today rather than the one that would be noticed."
    },
    wp_22: {
      devotional: "Example is the primary instrument of leadership here, and teaching is secondary to it. The qualities named all concern trustworthiness rather than ability, which suggests people follow reliability more than they follow competence. What you model repeatedly is what the people around you will actually adopt. Everything you say is measured against it.",
      tip: "Example leads and teaching follows. What you model repeatedly is what people around you actually adopt.",
      action: "Demonstrate today what you have been asking others to do, rather than explaining it to them again."
    },
    wp_16: {
      devotional: "Paul attaches ambition to something deliberately unremarkable. Working with your own hands keeps a leader in contact with the actual work, which is where credibility comes from and where distance from it is usually first noticed. A leader who has not touched the work in a year is guessing.",
      tip: "Leaders who still do some of the work keep their credibility cheaply. Everyone notices when that stops.",
      action: "Do a piece of the frontline work yourself today rather than only directing how it should be done."
    },
    wp_02: {
      devotional: "Peter describes distributed capability: each person has received something, and the forms differ. Leadership on this account is largely a matter of deploying what other people were given rather than supplying everything yourself. A manager of grace is not its source. That reframes the job from carrying the load to making sure nobody's gift is sitting unused.",
      tip: "Your job is to get everyone's gift into use, not to be the source of all of them. Grace passes through a manager; it does not start there.",
      action: "Identify what one person on your team is genuinely gifted at, and give them that work today."
    },
    ver_15: {
      devotional: "Paul rules out two motives that commonly drive leadership. Rivalry and conceit both produce energy and results, which is why they persist. Counting others better is the deliberate correction, and it happens internally before it shows.",
      tip: "Rivalry and conceit both produce results, which is why they survive so long. The correction happens inside before it shows.",
      action: "Notice one decision you are making out of rivalry today, and make it differently on purpose."
    },
    p026: {
      devotional: "Proverbs restricts self-promotion without denying that the achievement may be real. For a leader this leaves a space that other people can fill, and the verse implies that space is more valuable left open than filled by the person themselves. Praise you arranged for yourself is worth noticeably less when it arrives.",
      tip: "Let the praise come from another mouth. The space you leave is worth more open than filled by you.",
      action: "Let one accomplishment of yours go unmentioned today and name someone else's contribution instead."
    },
    ver_34: {
      devotional: "Jesus gives a standard that is especially demanding for anyone with authority, because a leader can require treatment they do not extend. The measure is your own wanting, which for a person in charge is usually well known and rarely applied downward. Whatever you would want from the person above you is what you owe the person below.",
      tip: "Authority makes it easy to require what you do not extend. The measure is what you would want, and you know it precisely.",
      action: "Treat one person you have authority over today exactly as you would want to be treated by them."
    },
    p3101: {
      devotional: "Authority is directed outward here, toward those who have none. Speaking up is a public act with a cost, which is why it takes real influence to do it. The instruction assumes you have some and treats spending it on the powerless as its proper use. Influence you never spend is not stewardship; it is only accumulation.",
      tip: "Open your mouth for people who have none — that is what influence is for. Influence never spent is accumulation, not stewardship.",
      action: "Use your position today to raise a concern on behalf of someone who cannot raise it themselves."
    },
  },

  // ── Resilient ─────────────────────────────────────────────────────────────
  Resilient: {
    mnd_01: {
      devotional: "Paul does not deny any of the pressure. Each pair concedes the difficulty and then names a limit to it. Resilience here is not the absence of being struck down but the presence of a floor beneath it.",
      tip: "Pressed but not crushed: the pressure is admitted and then given a limit. Resilience is the floor underneath, not the absence of weight.",
      action: "Name the specific pressure you are under today, then name honestly what it has not managed to do."
    },
    mnd_02: {
      devotional: "Paul describes a sequence in which each stage produces the next, and the chain ends in hope rather than in exhaustion. The rejoicing is grounded in knowing where it leads, not in enjoying the first link — suffering is still suffering. Resilience is what the middle of that chain feels like from the inside. Nothing here promises the process is short.",
      tip: "Suffering leads somewhere, and the destination named is hope. The route is not promised to be short.",
      action: "Identify what the hardest thing in your life is currently producing in you, and write it down."
    },
    mnd_03: {
      devotional: "He writes it as a statement of intent from inside the fall rather than after it. The falling is assumed and so is the darkness. What is asserted is a pattern of getting up, spoken while still down, which is the harder time to say it.",
      tip: "The line is spoken while still sitting in the dark. Saying it afterwards would cost nothing.",
      action: "Decide today, before the next setback arrives, exactly what your first move afterwards will be."
    },
    mnd_04: {
      devotional: "James pronounces the blessing on the one who is enduring, in the present tense, rather than only on the one who has finished. Approved describes someone who has stood a test and been found genuine. The crown belongs to a future the verse does not date, which is why this is written to be heard in the middle of a trial.",
      tip: "The blessing rests on the one enduring now, not only on the one who finished. It is written to be read in the middle.",
      action: "Hold out today in the one area where you have been close to giving in, and tell someone you are doing it."
    },
    mnd_05: {
      devotional: "Proverbs is blunt, and the observation is diagnostic rather than condemning. Trouble reveals capacity that comfortable conditions never test. The verse implies strength is a real quantity that can be increased, which makes faltering information rather than a verdict.",
      tip: "Faltering in trouble is information about capacity, not a verdict on you. Strength is treated as something that can grow.",
      action: "Take on one difficult thing today that will genuinely stretch you rather than one you know you can do."
    },
    p024: {
      devotional: "Proverbs builds the falling into the description. Seven is a fullness number rather than a count. What distinguishes the two figures is not their record but their response, which locates resilience in what happens after rather than before.",
      tip: "Seven falls and seven risings; the number means fullness, not a tally. What separates people is the response, not the record.",
      action: "Restart today the good habit you abandoned, without treating the gap as a reason not to begin again."
    },
    ver_05: {
      devotional: "Paul names weariness rather than failure as the risk. Due season is unspecified, which is precisely what makes persistence hard — there is no date to hold out for. The condition attached is simply continuing rather than performing well.",
      tip: "Weariness is the named risk, not failure. There is no date attached to the harvest, which is exactly what makes it hard.",
      action: "Continue today with the good thing you have been doing without any visible return for months."
    },
    ver_39: {
      devotional: "Isaiah attaches renewal to waiting rather than to effort, which inverts the usual approach to exhaustion. Waiting is active in the sense of continued expectation. The strength described arrives rather than being manufactured by pushing harder.",
      tip: "Strength is renewed in the waiting rather than produced by pushing. What comes back is enough to walk with.",
      action: "Stop pushing on one exhausted area today, and give it a genuine rest before you return to it."
    },
  },

  // ── Self-Aware ────────────────────────────────────────────────────────────
  "Self-Aware": {
    mnd_06: {
      devotional: "The psalmist invites examination rather than conducting it alone. That is the striking part — self-knowledge is requested from outside the self, on the assumption that a person's own search of their own heart will not be thorough. The parts of you that most need seeing are the parts you are least likely to look at.",
      tip: "Search me is a request, not a self-assessment. The assumption is that your own audit of yourself will not be thorough.",
      action: "Pray today asking to be shown one thing about yourself that you have not been willing to see."
    },
    mnd_07: {
      devotional: "The psalmist asks who can discern his own errors, and then asks to be forgiven for the hidden ones. He is admitting a category of fault that is invisible to the person committing it. Hidden here means hidden from himself. That is a humbling premise for self-awareness: the most significant blind spots are by definition the ones you cannot locate by looking harder.",
      tip: "Hidden faults are hidden from you, which is what makes them hidden. You cannot find them by looking harder.",
      action: "Ask someone who knows you well what you consistently do that you yourself appear not to notice."
    },
    mnd_08: {
      devotional: "Paul directs examination inward and away from comparison. Boasting in someone else means measuring by how you compare rather than by what you did. Self-awareness requires an absolute standard rather than a relative one.",
      tip: "Examine your own work rather than measuring it against someone else's. Comparison is a way of never learning anything about yourself.",
      action: "Assess one piece of your work today on its own merits, without comparing it to anyone else's."
    },
    mnd_09: {
      devotional: "Lamentations pairs examination with turning, which keeps self-awareness from becoming an end in itself. Searching without turning is introspection; the verse treats the looking as preparation for a change of direction rather than as the point of the exercise. Insight that changes nothing is only a more sophisticated way of staying the same.",
      tip: "Search and then turn — the looking is preparation for a change of direction. Without the turning it is only introspection.",
      action: "Take one thing you already know about yourself and change one behaviour because of it today."
    },
    mnd_10: {
      devotional: "James describes accurate self-perception followed by immediate loss of it. The failure is not in the seeing but in the retention. Self-awareness that does not survive contact with the day is not much use.",
      tip: "Seeing yourself clearly and then forgetting immediately is the failure described. The problem is retention, not perception.",
      action: "Write down one thing you noticed about yourself today and read it back before you go to bed."
    },
    p040: {
      devotional: "Proverbs states the universality of self-justification. Everyone finds their own reasoning persuasive, which means the feeling of being right carries no evidential weight. The weighing described is external, and the verse offers it as the corrective.",
      tip: "Everyone's way looks right to them, so feeling right proves nothing. The weighing has to come from outside.",
      action: "Take a position you are certain about today and genuinely look for the strongest case against it."
    },
    p033: {
      devotional: "The target here is self-trust rather than self-confidence, and the distinction matters: the question is whether your own judgement is the final authority. Self-awareness includes knowing which of your judgements have historically been unreliable, which means keeping some kind of record. Most people can name their strengths and almost nobody can name their recurring blind spot. Walking in wisdom means letting someone else's read count for something.",
      tip: "Trusting yourself as the final authority is the fool's position. Walking in wisdom means someone else's read counts for something.",
      action: "Write down one prediction you made recently that proved wrong, and work out what you missed."
    },
    p022: {
      devotional: "Proverbs identifies the interior as the source of everything downstream. Keeping requires knowing what is there, so self-awareness is a prerequisite for the guarding rather than a separate discipline. Diligence indicates this is ongoing rather than occasional.",
      tip: "You cannot guard what you have not looked at. Self-awareness is the prerequisite, not a separate discipline.",
      action: "Spend ten minutes today noticing what you have actually been feeling rather than pushing through it."
    },
  },

  // ── Adaptable ─────────────────────────────────────────────────────────────
  Adaptable: {
    mnd_11: {
      devotional: "Contentment is described as learned rather than innate, and Paul names both directions. Adapting downward and adapting upward are both skills, and plenty of people manage one and not the other. The learning language shows this came through experience rather than temperament, which means it is available to you too. Nobody starts out good at it.",
      tip: "Contentment is learned, in both directions — being brought low and having plenty. Nobody starts out good at either.",
      action: "Practise today in the direction you find harder, whether that is having less or having more than usual."
    },
    mnd_12: {
      devotional: "James is addressing people making confident business plans, and the correction is not against planning but against certainty. Holding a plan and holding it loosely are not opposites. Adaptability follows from an accurate sense of what you actually know about tomorrow, which is less than it feels like. The plans are fine; the certainty is what breaks.",
      tip: "You do not know what tomorrow holds, and the correction is aimed at certainty rather than at planning. The plans are fine; the certainty breaks.",
      action: "Say your plan out loud today with the words if things go as expected attached to the front of it."
    },
    mnd_13: {
      devotional: "Something is described as already beginning and not yet recognised. The question — don't you know it? — implies the new thing is underway and being missed by the very people it is for. Adaptability includes noticing what has started before it becomes obvious. Most change is visible earlier than we admit, because admitting it means moving.",
      tip: "It springs out now — the new thing has already started and is being missed. Most change is visible before we admit it, because admitting it means moving.",
      action: "Look today for one change already underway around you that you have not properly acknowledged."
    },
    wp_11: {
      devotional: "Proverbs affirms planning and then relativises it. Both halves are held together rather than one cancelling the other. Adaptability lives exactly in that tension: making real plans while expecting the route to be adjusted, without treating the adjustment as failure.",
      tip: "You plan the course and the steps get directed. Adaptability is holding both without treating the redirection as failure.",
      action: "Make a proper plan today and write beside it the two points where you expect it to change."
    },
    ver_35: {
      devotional: "Ecclesiastes describes appropriateness that shifts with circumstances. What is right in one season is wrong in another, and neither is a failure of principle. Adaptability is largely the skill of recognising which season you are currently in.",
      tip: "Seasons change what is appropriate without changing what is true. Reading the season correctly is most of the skill.",
      action: "Name the season you are actually in today, and stop doing one thing that belonged to the last one."
    },
    p017: {
      devotional: "Proverbs describes changing course on the basis of what was seen. The prudent man adapts; the simple continues unchanged. Adaptability here is the willingness to abandon a direction once information arrives that makes it a bad direction.",
      tip: "The prudent see and change course; the simple see and carry on. Adaptability is abandoning a direction once you know better.",
      action: "Abandon today one course of action that new information has already shown you to be the wrong one."
    },
    p032: {
      devotional: "Zeal without knowledge is committed motion in an unexamined direction. It makes adapting harder, because energy already invested creates reluctance to change course. Missing the way is named as the outcome, and it is the kind of thing discovered late. Enthusiasm is not the same as direction, and checking the second costs far less than restarting.",
      tip: "Energy already spent makes changing course feel like a loss. Enthusiasm is not aim, and checking is cheaper than restarting.",
      action: "Check today whether the thing you are most invested in is still pointed where you meant it to go."
    },
    p029: {
      devotional: "Proverbs commends ongoing review of your own course. Considering his ways is habitual rather than triggered by crisis. Adaptability built this way is gradual and unspectacular, consisting mostly of small corrections made before anything has gone badly wrong.",
      tip: "Considering your ways is a habit rather than a crisis response. Small corrections made early are what adaptability actually looks like.",
      action: "Make one small correction today to something that is working adequately but could be drifting."
    },
  },
};

/**
 * The bundle for this exact identity-and-verse pairing, or null.
 *
 * Null rather than a partial or a substitute: a devotional from one lesson
 * beside a tip from another is precisely the incoherence this replaced, and a
 * caller that cannot find a bundle should show nothing rather than a mixture.
 */
export function bundleFor(
  identity?: string | null,
  scriptureId?: string | null,
): ContentBundle | null {
  const word = identity?.trim();
  const verse = scriptureId?.trim();
  if (!word || !verse) return null;
  return CONTENT_BUNDLES[word as IdentityWord]?.[verse] ?? null;
}

/** Every pairing that has a bundle — used by the completeness tests. */
export function bundledPairs(): { identity: string; verse: string; bundle: ContentBundle }[] {
  const out: { identity: string; verse: string; bundle: ContentBundle }[] = [];
  for (const [identity, verses] of Object.entries(CONTENT_BUNDLES)) {
    for (const [verse, bundle] of Object.entries(verses ?? {})) {
      out.push({ identity, verse, bundle });
    }
  }
  return out;
}

/**
 * The devotional's opening, used as the summary line on the recap.
 *
 * Every devotional is written thesis-first — the opening states what the
 * passage means for this identity, and the rest develops it. So the takeaway is
 * already written; extracting it beats authoring 424 second versions that could
 * drift out of agreement with the devotionals themselves.
 *
 * It takes a SECOND sentence when the first is very short. Devotionals used to
 * open by restating the verse, which made every first sentence long; now that
 * the restatements are gone, some open with a four-word claim ("Jesus states
 * both directions.") that is true and useless on its own.
 */
export function devotionalTakeaway(devotional?: string | null): string {
  const t = devotional?.trim();
  if (!t) return "";
  const sentences = t.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
  if (sentences.length === 0) return t;
  let out = sentences[0];
  if (out.length < 45 && sentences[1]) out = `${out} ${sentences[1]}`;
  return out;
}
