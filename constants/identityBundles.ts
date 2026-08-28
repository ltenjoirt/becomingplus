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
      tip: "When your temperature rises, treat it as a signal that you are missing information rather than that you have been wronged. This works because anger is usually accurate that something is off and badly wrong about what. Your spouse being short with you at the door is rarely about the door. Give yourself one slow breath to ask what else might be true before you decide what happened.",
      action: "Pick the person who most reliably irritates you — a colleague, a teenager, a parent — and the next time it happens, ask one clarifying question before you respond at all.",
    },
    p012: {
      devotional: "Discretion here is the ability to see an offence clearly and decide it does not need collecting — Proverbs calls overlooking it a person's glory, not their weakness. Notice it does not say pretend it did not happen; it says choose not to press it. That is a strength, because only someone secure enough to absorb a slight can let one go. Every offence you decline to carry is weight you are not dragging into tomorrow.",
      tip: "There is a difference between forgiving something and filing it, and most of us file. Filed offences are costly because they compound: the fourth small slight from the same person arrives carrying the previous three, and you react to all four at once. Deciding early that something will not be kept is what stops that arithmetic. You can name a thing as wrong and still not add it to the pile.",
      action: "Think of one small slight you are still holding from this week — a tone, a forgotten thing, a comment. Decide now that it is closed, and do not raise it even if the opportunity comes.",
    },
    p004: {
      devotional: "Better than the mighty is an extraordinary comparison — Proverbs rates ruling your own spirit above taking a city. It means the hardest territory you will govern is yourself, and the victory nobody applauds is the largest one available. Patience is that rule exercised in real time. It is also learnable, which is why Scripture frames it as something you take rather than something you have.",
      tip: "Self-rule is built in moments too small to feel like battles, which is why most people never notice losing them. The traffic, the slow queue, the third interruption in an hour — that is where the capacity is actually formed or spent. Treating one of them as genuine training changes what you have available later, when something bigger arrives. Nobody will see you win these, and that is the point.",
      action: "Choose one small daily irritation you always lose to, name it before it happens, and deliberately govern your reaction to it once today.",
    },
    ver_04: {
      devotional: "James puts the three in a deliberate order: swift to hear, slow to speak, slow to anger — and the first is what makes the third possible. Impatience almost always begins as a failure of listening, because we respond to what we assumed rather than to what was said. Slowing down to hear properly usually dissolves the frustration before it forms. Patience, in James's sequence, is not a separate discipline; it is what listening produces.",
      tip: "Most arguments at home are two people answering things neither of them actually said. James puts hearing first for a mechanical reason rather than a moral one: you cannot be patient with a version of someone you invented in four seconds. Letting a sentence finish is not politeness, it is the only way to know what you are responding to. It costs nothing except the urge to be quick.",
      action: "In your next real conversation, let the other person finish completely, then say back what you heard before you offer your own view.",
    },
    ver_11: {
      devotional: "Be still and know is not advice for a calm day — the psalm it comes from is about nations raging and mountains falling into the sea. Stillness there is a deliberate act performed inside upheaval, and the knowing follows it rather than preceding it. Patience often feels like doing nothing, which is exactly why it takes strength. What is actually happening is that you are refusing to force an outcome God has not yet given.",
      tip: "The hardest patience is not waiting for something pleasant but sitting with something unresolved — a diagnosis, an application, a child who is not speaking to you. Stillness is bearable because it is not passivity; you are holding the situation open rather than closing it early. Forcing a resolution usually produces a worse one. The psalm assumes the noise is real and asks for stillness anyway.",
      action: "Take the situation you keep trying to solve and sit with it for five minutes without planning, researching, or messaging anyone about it.",
    },
    ver_33: {
      devotional: "Love is patient is the first thing Paul says about love, before kind, before anything else — the order suggests patience is where love is tested first. It is listed as an action rather than a feeling, which makes it available on days you feel nothing warm at all. Patience is love continuing to show up after the point where it would be reasonable to stop. That is precisely why it is the first word: everything after it depends on staying.",
      tip: "Patience with strangers is manners; patience with the people you live alongside is love, and it is harder because familiarity removes your margin. It comes first in Paul's list because every other quality he names needs time to demonstrate, and patience is what buys that time. You cannot be kind to someone you have already written off. Staying is the prerequisite for everything else.",
      action: "Identify the person whose slowness or repetition genuinely wears on you, and give them your unhurried attention once today without signalling that you are waiting.",
    },
    ver_05: {
      devotional: "Let us not grow weary in doing good treats weariness as expected rather than as a failure — Paul is writing to people already tired. The promise attached is a harvest in due season, which admits the season is not now. Patience here is agricultural: you keep doing the right thing across a gap you did not choose the length of. If you do not give up is the only condition.",
      tip: "The good things that exhaust us are usually the ones with no visible return — parenting a child who is not responding, praying for someone who is not changing, work nobody thanks you for. Paul's framing matters because it removes the assumption that fruitlessness means you chose wrong. Due season is deliberately unspecified, which is the part to be carried rather than solved. Tiredness is evidence you are still going.",
      action: "Name the good thing you have quietly stopped doing because nothing came of it, and do it once today without checking whether it worked.",
    },
    ver_35: {
      devotional: "To everything there is a season names something we resist: that timing is not ours to set. Ecclesiastes lists seasons of tearing down and building up as equally real, which removes the assumption that only the pleasant ones are legitimate. Patience is the willingness to be in the season you are actually in rather than the one you wanted. It also quietly promises that this one will end.",
      tip: "Much impatience is really a refusal to accept the season — treating a hard stretch as an interruption of your real life rather than part of it. That refusal is exhausting because you fight the situation and live it at once. Naming the season honestly does not shorten it, but it stops you spending energy pretending it is not happening. Ecclesiastes offers no timeline, only that seasons end.",
      action: "Write in one sentence what season you are actually in, and make one decision today that fits that season rather than the one you wish you were in.",
    },
  },
  "Slow to Anger": {
    ver_04: {
      devotional: "Slow to anger is the third of James's three, and the two before it are the mechanism — swift to hear, slow to speak, then slow to anger. Anger rarely arrives out of nowhere; it is usually the compound interest on not listening and speaking too soon. James is not asking you to feel less, he is asking you to reorder. God describes Himself with this same phrase, so this is imitation rather than temperament.",
      tip: "Anger is almost never the first thing that happened; it is the third. Something was heard wrong, a reply came too fast, and the heat followed. James lists the order because fixing the first two makes the third far less likely — you are not being asked to feel less, only to reorder. Try running his sequence deliberately once and notice how much of your irritation never forms at all.",
      action: "In the next conversation that starts to heat up, deliberately do the first two — hear it fully, wait before speaking — and see what happens to the third.",
    },
    ver_40: {
      devotional: "Whoever is slow to anger has great understanding — Proverbs makes patience a form of intelligence, not of mildness. The hasty temper is called folly because it commits you to a position before the facts are in. Understanding is what the delay buys: motive, context, the part of the story you had not heard. Anger is rarely wrong about something being off; it is usually wrong about what.",
      tip: "Anger is usually right that something is wrong and usually wrong about what. That is why Proverbs treats slowness as intelligence rather than mildness: the delay is what lets the actual cause surface. The colleague who did not reply, the teenager who slammed the door — the surge is real, the story you attached to it may not be. Treating the feeling as a question rather than a verdict is what turns it into understanding.",
      action: "The next time you feel the surge, write down in one line what you think happened, then ask the person whether that is what happened.",
    },
    p004: {
      devotional: "He who is slow to anger is better than the mighty — Proverbs sets self-rule above conquest, which reorders what strength means. Taking a city is external and finite; ruling your spirit is internal and daily. Nobody sees this victory, which is what makes it a matter of character rather than reputation. It is also the one battle where losing costs the people closest to you the most.",
      tip: "Nobody applauds this victory, which is exactly why it is character rather than reputation. The city you take is visible and permanent; the spirit you rule has to be ruled again tomorrow. That is discouraging until you notice it is also the only battle where losing costs the people closest to you most. Your family experiences your self-government more than any achievement you will list.",
      action: "Pick the one provocation that reliably beats you — a name, a topic, a time of day — and win that specific battle once today.",
    },
    p021: {
      devotional: "A fool vents all his feelings, but a wise man holds them back — Proverbs is not condemning the feelings, it is describing what you do with them. Venting is presented as the easy option, and the verse quietly notes who takes it. Holding back is not suppression; it is choosing the moment and the words rather than being chosen by them. What you withhold now you can still say later, better.",
      tip: "Venting feels like release and functions as rehearsal: saying it out loud makes the feeling more fixed, not less. Proverbs is not condemning the emotion, only noting who takes the easy option with it. Holding back is not swallowing it; it is choosing when and how it gets said. What you withhold now you can still say later, and almost always better.",
      action: "When you feel the urge to vent about someone today, wait until evening. If it still needs saying then, say it to the person rather than about them.",
    },
    p030: {
      devotional: "Whoever guards his mouth and tongue keeps his soul from troubles — Proverbs draws a straight line from speech to the trouble that follows it. Most damage in anger is done in a sentence that took two seconds and lasts years. Guarding is active language: a gate someone is standing at, not a door that happens to be shut. The trouble you avoid this way is invisible, which is why the discipline goes unrewarded.",
      tip: "Most of the damage done in anger takes two seconds and lasts years, which is a terrible exchange rate. Proverbs uses guarding language — someone posted at a gate — because restraint is active rather than the absence of anything to say. The trouble you avoid this way is invisible, so the discipline never feels rewarded. That is the cost of it working.",
      action: "Identify the sentence you can already feel forming about someone, and deliberately do not say it today.",
    },
    ver_24: {
      devotional: "The discretion of a man makes him slow to anger, and it is his glory to overlook a transgression — Proverbs pairs the two, so slowness and letting go are one movement. Overlooking is a decision made after seeing clearly, not a failure to notice. It is called glory because it costs you the satisfaction of being visibly right. Every offence you decline to prosecute is one you are not carrying tomorrow.",
      tip: "Overlooking is not the same as missing it. Proverbs assumes you saw clearly and decided not to prosecute, which is why it calls the choice glory rather than weakness. What it costs you is the satisfaction of being visibly right, and that is a real cost worth naming. But every offence you decline to collect is one you are not carrying into next week.",
      action: "Choose one thing you could legitimately raise with someone this week, and decide to let it go without mentioning that you did.",
    },
    ver_06: {
      devotional: "A soft answer turns away wrath, but a harsh word stirs up anger — Proverbs presents this as cause and effect, which makes gentleness a technique as much as a virtue. Your tone is one of the few variables you fully control in a heated exchange. The soft answer is not weakness; it is the deliberate refusal to add fuel that was offered to you. It also tends to end the argument faster than winning it would.",
      tip: "Your tone is one of the very few variables you fully control once a conversation turns. Proverbs presents the soft answer as cause and effect rather than as good manners: it changes what the other person does next. That makes gentleness a technique as much as a virtue, and one that usually ends things faster than winning would. It also spares you the aftermath of the sentence you would have had to apologise for.",
      action: "In the next tense exchange, lower your volume by a step instead of raising it, and notice what the other person does.",
    },
    ver_41: {
      devotional: "Patience appears in Paul's list of the Spirit's fruit, which places it among things that grow rather than things you summon. That explains why the same provocation can find you inflamed one year and settled the next — something in you is being cultivated. Fruit also takes a season; you are not failing because it is not instant. What you can do is stay planted and stop uprooting yourself every time you react badly.",
      tip: "Patience appears in Paul's list of fruit, which means it grows rather than being summoned on demand. That explains why the same provocation finds you inflamed one year and settled the next — something is being cultivated, slowly. It also gives you permission to treat a bad loss of temper as a stage rather than as proof that nothing is changing. Fruit takes a season, and you are not failing because it is not instant.",
      action: "Think of one situation you handle better now than you did two years ago, and let that be your evidence when you lose your temper today.",
    },
  },
  "Better Listener": {
    ver_04: {
      devotional: "Swift to hear comes first in James's list, and everything after it depends on that priority — most people are swift to speak and slow to hear, exactly reversed. Being swift to hear means moving toward someone's words with the same eagerness you normally bring to your own. It is a form of respect: it says what you are about to say is worth my full attention. Listening well also does the work of the other two commands, because it is hard to speak rashly about something you actually understood.",
      tip: "Being swift to hear means moving toward someone's words with the eagerness you normally reserve for your own. It is a form of respect that costs nothing and is felt immediately. It also quietly does the work of the other two commands, because it is hard to speak rashly about something you actually understood. Most people can tell within a minute whether you are listening or queuing.",
      action: "In one conversation today, be the first to listen rather than the first to respond, and do not prepare your reply while they talk.",
    },
    ver_21: {
      devotional: "He who answers a matter before he hears it, it is folly and shame to him — Proverbs is unusually blunt, naming it twice. The failure is not disagreement but sequence: replying to a version of the matter you invented before it was finished. Most arguments are two people answering things neither of them said. Hearing it fully costs you nothing but the urge to be quick.",
      tip: "Answering before hearing is not disagreement, it is replying to a version of the matter you invented before it finished. Proverbs names it folly and shame, which is unusually blunt. A great deal of conflict at home is people replying to sentences that were never finished. Hearing it fully costs nothing but the urge to be quick.",
      action: "Let one person finish completely today, then ask a second and a third question before you offer any opinion at all.",
    },
    rel_18: {
      devotional: "Listen to your father who begot you, and do not despise your mother when she is old — Proverbs frames listening as something owed across a lifetime, not just in childhood. The instruction to keep listening when a parent is old assumes the temptation is to stop. Their story holds things about you that you cannot access any other way. Listening here is honour made practical.",
      tip: "The instruction to keep listening when a parent is old assumes the temptation is to stop. Their story holds things about you that you cannot get any other way, and the window is not permanent. Listening here is honour made practical rather than sentimental. Most of us discover the questions we should have asked at the point we can no longer ask them.",
      action: "Ask a parent or older relative one question about a period of their life you know nothing about, and let the answer run long.",
    },
    rel_19: {
      devotional: "Hear, my son, your father's instruction, and do not forsake your mother's teaching — Proverbs opens its whole appeal with hear, treating listening as the doorway to wisdom rather than one skill among many. What is being described is not obedience but receptivity: a willingness to be shaped by someone who has gone before you. Instruction you refuse to hear cannot help you however true it is.",
      tip: "Proverbs opens its whole appeal with hear, which makes listening the doorway rather than one skill among many. What is being described is receptivity — a willingness to be shaped by someone who went before you. Instruction you refuse to hear cannot help you however true it is. That is a sobering thought about advice you have already dismissed.",
      action: "Take one piece of guidance you were given recently and receive it today without explaining your reasons for not following it.",
    },
    p902: {
      devotional: "Instruct a wise man and he will be still wiser — Proverbs makes teachability the thing that separates the wise from everyone else, and listening is how it operates. The wise person gains from correction because they hear it as information rather than as attack. That reaction is a choice, made in the first two seconds. Being a better listener means being genuinely reachable by what you did not want to hear.",
      tip: "The wise person gains from correction because they hear it as information rather than as attack, and that reaction is a choice made in the first two seconds. Being a better listener means staying genuinely reachable by what you did not want to hear. The alternative caps your growth at whatever you already know. That is the real cost of defensiveness.",
      action: "Take one piece of feedback today and respond with thank you and nothing else — no context, no explanation, no correction of the record.",
    },
    p001: {
      devotional: "The wise in heart accept commands, but a chattering fool comes to ruin — Proverbs sets receiving against filling the air, which is the essential contrast in listening. Chatter is not just talking too much; it is a way of never being reached. There is a kind of talking that exists specifically to prevent hearing. Silence is not the goal either — accepting is.",
      tip: "There is a kind of talking that exists specifically to prevent hearing, and most of us do it without noticing. Proverbs sets receiving against filling the air, which is the essential contrast. Chatter is not merely talking too much; it is a way of never being reached. Silence is not the goal either — accepting is.",
      action: "Notice once today when you are talking to avoid taking something in, and stop mid-sentence.",
    },
    p051: {
      devotional: "Whoever heeds life-giving correction will be at home among the wise — Proverbs describes correction as life-giving, which is not how it feels in the moment. Heeding is more than hearing; it is letting what was said change something. The promise is belonging: this is how you end up among people worth being among. Listening of this kind is rare enough to be formative.",
      tip: "Correction is described as life-giving, which is emphatically not how it feels in the moment. Heeding is more than hearing — it means something changes as a result. The promise attached is belonging: this is how you end up among people worth being among. Listening of that kind is rare enough to be formative.",
      action: "Act today on one correction you were given and quietly filed away without doing anything about.",
    },
    ver_37: {
      devotional: "Whoever loves instruction loves knowledge, but he who hates correction is stupid — Proverbs uses a deliberately unflattering word, because the failure is self-inflicted. The person who cannot hear correction has capped their own growth at whatever they already know. Loving instruction is not enjoying being wrong; it is wanting the truth more than wanting to be right. Listening is where that preference becomes visible.",
      tip: "Loving instruction is not enjoying being wrong; it is wanting the truth more than wanting to be right. Proverbs uses a deliberately unflattering word for the alternative because the failure is self-inflicted. Listening is where that preference becomes visible to other people. It is also where it becomes visible to you.",
      action: "Ask one person whose view of you you have been avoiding what they think you are getting wrong, and do not defend yourself.",
    },
  },
  Faithful: {
    ver_29: {
      devotional: "Whoever is faithful in very little is faithful also in much — Jesus makes the small thing the test, not the rehearsal for the test. Faithfulness is measured where nobody is checking, because that is where your actual character is operating. The verse assumes you want to be trusted with more; it simply reorders how that happens. Nothing about the little thing is preparation — it is already the real thing.",
      tip: "The small task is not practice for the real thing, it is the real thing, and Jesus says so plainly. That matters most where nobody audits you — the report nobody reads, the promise to a child, the hour you said you would work. Faithfulness is measured there because that is where your character is actually operating rather than performing. Being trusted with more is a consequence, not a reward you negotiate.",
      action: "Take the small task you were planning to do adequately today and do it properly instead — the one nobody will check.",
    },
    p024: {
      devotional: "A righteous man falls seven times and rises again — Proverbs assumes the falling, which is the mercy in it. Faithfulness is not an unbroken record; it is the rising, repeated. The contrast drawn is not with people who never fall but with those who stay down. That means a failure this week does not disqualify you from being faithful; refusing to get back up would.",
      tip: "A record of failure is not disqualifying; Proverbs assumes seven falls and defines the righteous by the rising. That reframes a bad week: the question is not whether you slipped but whether you resumed. Most people abandon a good habit not at the first failure but at the third, when the story becomes I am not the kind of person who does this. Getting up again is what makes that story untrue.",
      action: "Resume today the one good practice you dropped after the last time you let yourself down, without waiting for a cleaner starting point.",
    },
    p038: {
      devotional: "The soul of the sluggard desires and has nothing, but the soul of the diligent is richly supplied — Proverbs sets wanting against doing, and only one of them arrives anywhere. Faithfulness is desire that survived contact with a Tuesday. The diligent person is not more motivated; they are simply still going after motivation left. That gap between wanting and doing is where this identity actually lives.",
      tip: "Wanting and doing are separated by a gap that nothing but action crosses, and Proverbs is blunt that desire alone arrives nowhere. The sluggard is not short of intention; he has plenty. That is uncomfortable because most of us mistake strong feelings about a goal for progress toward it. Faithfulness is simply desire that survived contact with an ordinary Tuesday.",
      action: "Pick the intention you have been carrying for weeks without moving on, and take the first concrete step today.",
    },
    ver_47: {
      devotional: "The sluggard will not plow by reason of the winter — Proverbs names the excuse rather than the failure, because the excuse is always available and usually true. It was genuinely cold. Faithfulness does the work in conditions that would justify not doing it, which is what separates it from enthusiasm. The harvest referenced is simply what follows, stated without drama.",
      tip: "Proverbs names the excuse rather than the failure, and the excuse is usually true — it genuinely was too cold to plough. Faithfulness does the work in conditions that would justify not doing it, which is precisely what separates it from enthusiasm. Enthusiasm needs favourable weather; faithfulness does not. The harvest is mentioned without drama, as simply what follows.",
      action: "Do the thing today whose conditions are genuinely unfavourable — you are tired, it is late, you do not feel like it — and do it anyway.",
    },
    ver_16: {
      devotional: "The plans of the diligent lead surely to abundance, but everyone who is hasty comes only to poverty — Proverbs is contrasting steadiness with speed, not effort with laziness. Haste here is the desire to arrive without travelling. Faithfulness is willing to be slow because it trusts that accumulation is real. The word surely is doing quiet work: this is presented as reliable rather than as guaranteed to be quick.",
      tip: "Haste, in Proverbs, is the wish to arrive without travelling, and it is contrasted with steadiness rather than with laziness. Faithfulness accepts slowness because it trusts that accumulation is real. The word surely is doing quiet work: this is presented as reliable rather than as fast. Most things worth having are built at a pace that feels like nothing is happening.",
      action: "Choose the slower, more thorough method today on one task where you were about to take the shortcut.",
    },
    ver_12: {
      devotional: "Whatever you do, work heartily, as for the Lord and not for men — Paul relocates the audience, which changes work nobody will ever assess. Faithfulness needs this, because most faithful work is unobserved by anyone who could reward it. Once the audience is God, the invisible task and the visible one are worth the same care. That is a relief as much as a standard.",
      tip: "Paul relocates the audience, and that changes work no one will ever assess. Most faithful work is unobserved by anyone who could reward it, which is why an external audience is such a poor motivator. Once the audience is God, the invisible portion of a job is worth the same care as the reviewed portion. That is a standard and a relief at once.",
      action: "Identify the part of your work nobody inspects, and do that part today with the same care as the part that gets reviewed.",
    },
    p047: {
      devotional: "Even a child is known by his deeds, whether his work is pure and whether it is right — Proverbs observes that character shows early and shows through action. You are being read by what you repeatedly do, not by what you intend. Faithfulness is simply that reading coming out consistent over time. It is also strangely freeing: you do not have to explain yourself if your pattern speaks.",
      tip: "You are being read by what you repeatedly do rather than by what you intend, and Proverbs observes this without accusation. Character shows early and shows through action. That is freeing: if your pattern speaks clearly, you do not have to keep explaining yourself. It is also sobering, because the pattern is speaking whether or not you meant it to.",
      action: "Let one action today carry the message about yourself that you have been trying to convey in words.",
    },
    p039: {
      devotional: "In all labour there is profit, but idle chatter leads only to poverty — Proverbs is blunt about the difference between talking about work and doing it. Faithfulness is unglamorous by definition; it produces rather than discusses. The verse does not promise the profit will be immediate or large, only that labour is where it comes from. Talking is easier and feels productive, which is the trap.",
      tip: "Talking about work feels productive and is not, which is the trap Proverbs names. Faithfulness produces rather than discusses, and it is unglamorous by definition. The verse does not promise the profit will be large or immediate, only that labour is where it comes from. Idle talk is easier, and that alone explains why it wins so often.",
      action: "Spend on the actual task the time you would have spent today explaining, planning, or discussing it.",
    },
  },
  Trusting: {
    ver_01: {
      devotional: "Trust in the Lord with all your heart, and lean not on your own understanding — the second half assumes your understanding is genuinely limited, not merely inconvenient. Leaning is a weight-bearing word: it describes where you actually rest when you stop bracing. Trust does not mean you stop thinking; it means your thinking stops being the foundation. All your heart rules out the hedge of trusting mostly.",
      tip: "Leaning is a weight-bearing word — it describes where you actually rest once you stop bracing. Proverbs assumes your understanding will genuinely run out, not merely prove inconvenient. Trust does not ask you to stop thinking; it asks that your thinking stop being the foundation. All your heart rules out the hedge of trusting mostly.",
      action: "Name the one situation where your own analysis has run out, and say out loud that you are handing it over rather than solving it again tonight.",
    },
    p201: {
      devotional: "The Lord gives wisdom, and from His mouth comes knowledge and understanding — Proverbs makes wisdom something received rather than achieved. That is a trust posture: you ask because you accept that you do not already have it. It also means the shortage you feel is not a verdict on you, it is an invitation. Trust is what makes asking possible without embarrassment.",
      tip: "Wisdom is described as given rather than achieved, which changes what a shortage means. Feeling out of your depth is not a verdict on you; it is an invitation to ask. Trust is what makes the asking possible without embarrassment, because it accepts that the source is outside you. Most of us ask everyone else before we ask God.",
      action: "Take one decision you are facing and ask God for wisdom about it before you ask another person.",
    },
    ver_23: {
      devotional: "Do not be anxious about tomorrow, for tomorrow will be anxious for itself — Jesus does not deny that tomorrow will have trouble; He says it will have its own. Trust is the decision to carry today's portion only. Anxiety is largely the attempt to feel the weight of a day you have not been given grace for yet. The command is oddly practical: sufficient to the day is its own trouble.",
      tip: "Jesus does not deny that tomorrow holds trouble; He says it will have its own. Anxiety is largely the attempt to feel the weight of a day you have not yet been given grace for. Trust is the decision to carry today's portion only, which is a smaller load than the one most of us are hauling. Sufficient for the day is oddly comforting once you hear it as a limit rather than a warning.",
      action: "Write down the worry that belongs to a day that has not arrived, and deliberately set it down for today.",
    },
    p3001: {
      devotional: "Every word of God is pure; He is a shield to those who put their trust in Him — Proverbs pairs the reliability of what God says with protection for those who lean on it. A shield is not the absence of attack; it is what stands between you and it. Trust here rests on God's word being true rather than on circumstances being calm. That is a foundation that does not move when the situation does.",
      tip: "A shield is not the absence of attack; it is what stands between you and it. Proverbs grounds trust in the reliability of what God says rather than in circumstances being calm. That is a foundation that does not move when the situation does. It also means trust is not a feeling you generate but a fact you lean on.",
      action: "Take God at His word today on one thing you have been quietly hedging, and act as though it is true.",
    },
    ver_50: {
      devotional: "Rest in the Lord, and wait patiently for Him — the psalm places rest and waiting together, which is not how waiting usually feels. Most waiting is agitation with nothing to do. Trust converts it into rest by changing who is responsible for the outcome. The rest of that psalm is honest that other people appear to be doing fine without waiting on anyone.",
      tip: "Most waiting is agitation with nothing to do, which is why rest and waiting sound incompatible. The psalm puts them together because trust changes who is responsible for the outcome. The rest of that psalm is honest that other people appear to be doing fine without waiting on anyone, which is the real difficulty. Fretting about that is named as the thing to stop.",
      action: "Wait on one situation today without filling the wait with attempts to force it — no extra message, no extra call.",
    },
    ver_38: {
      devotional: "Humble yourselves under the mighty hand of God, that He may exalt you in due time — Peter makes trust and humility the same movement. Under is the operative word: it describes accepting a position rather than negotiating one. Due time is unspecified on purpose, and that is the part trust has to carry. Being lifted is God's business; staying under is yours.",
      tip: "Under is the operative word: it describes accepting a position rather than negotiating one. Peter ties trust and humility together, since both mean stopping the management of your own outcome. Due time is unspecified, and that is precisely the part trust has to carry. Being lifted is God's business; staying under is yours.",
      action: "Accept a lower position gracefully today — let someone else lead, decide, or be credited — without arranging your own recognition.",
    },
    p044: {
      devotional: "Commit your works to the Lord, and your thoughts will be established — Proverbs puts the committing first and the settled mind second, which reverses how we usually want it. We want to feel certain and then commit. Trust hands over the work before the clarity arrives, and the clarity follows. Establish is a building word: something becomes stable that was not.",
      tip: "We want to feel certain and then commit; Proverbs reverses the order. You hand over the work before the clarity arrives, and the settled mind follows rather than precedes. Establish is a building word: something becomes stable that was not. That sequence is uncomfortable and it is the whole mechanism.",
      action: "Hand over one project you have been gripping, then notice at the end of today whether your thinking about it has changed.",
    },
    ver_39: {
      devotional: "Those who wait upon the Lord shall renew their strength — Isaiah ties renewal to waiting, which sounds like the opposite of a strategy. The images that follow are not of grand flight but of walking and not fainting, the ordinary endurance most days require. Trust is what makes waiting restorative rather than depleting. Strength here is given, not summoned.",
      tip: "Isaiah ties renewal to waiting, which sounds like the opposite of a strategy. The images that follow are not of grand flight but of walking and not fainting — the ordinary endurance most days actually require. Trust makes waiting restorative rather than depleting. Strength here is given, not summoned.",
      action: "Before you try to manufacture the energy for the hard thing today, spend five minutes asking God for it instead.",
    },
  },
  Obedient: {
    ver_27: {
      devotional: "Faith without works is dead — James is not adding works to faith, he is saying a faith that never moves was never alive. Obedience is the evidence, not the payment. That reframes it kindly: you are not earning anything, you are showing that something is real. Dead is a strong word and a deliberate one.",
      tip: "James is not adding works to faith; he is saying a faith that never moves was never alive. Obedience is the evidence rather than the payment, which takes the anxiety out of it — you are not earning anything, you are showing that something is real. Dead is a strong word and a deliberate one. Belief that costs nothing and changes nothing is the thing he is describing.",
      action: "Take one belief you genuinely hold and put it into an action today that someone else could actually observe.",
    },
    ver_03: {
      devotional: "He has shown you what is good — to act justly, love mercy, and walk humbly with your God. Micah's point is that the requirement was never obscure; it was simply demanding. Obedience here is not decoding a hidden will but doing the plain thing. All three are relational rather than ritual.",
      tip: "Micah's point is that the requirement was never obscure, only demanding. Obedience here is not decoding a hidden will but doing the plain thing you already know. All three — justice, mercy, humility — are relational rather than ritual, which means they land on how you treat people today. Waiting for clearer instructions is usually a way of not obeying the ones you have.",
      action: "Pick whichever of the three is weakest in how you actually live, and do it once deliberately today.",
    },
    ver_25: {
      devotional: "The psalmist calls God's word a lamp to his feet and a light to his path — a lamp shows the next step, not the whole road, which is precisely how obedience works. You are given enough light to move, not enough to remove the need for trust. Waiting for the full route before obeying is a way of not obeying. The image assumes you are already walking.",
      tip: "The psalmist calls God's word a lamp to his feet — a lamp shows the next step, not the whole road. You are given enough light to move, never enough to remove the need for trust. Waiting for the full route before obeying is itself a decision. The image assumes you are already walking.",
      action: "Take the one next step you can currently see, today, instead of waiting until the whole plan is clear.",
    },
    p101: {
      devotional: "The fear of the Lord is the beginning of knowledge — Proverbs makes reverence the starting point rather than the conclusion. Obedience begins with knowing who is speaking; everything else follows from that. Fear here is not terror but the accurate weight given to God. Without it, commands become suggestions to be weighed against preference.",
      tip: "Reverence is the starting point rather than the conclusion, and everything else follows from who is speaking. Fear here is not terror but the accurate weight given to God. Without it, commands quietly become suggestions to be weighed against preference. Obeying because of who asked is a different act from obeying because you agree.",
      action: "Obey something today on the basis of who asked rather than whether you are persuaded it is the best idea.",
    },
    p014: {
      devotional: "He who covers his sins will not prosper, but whoever confesses and forsakes them will have mercy — Proverbs pairs confessing with forsaking, and obedience lives in the second word. Admission without change is only half of what is described. Mercy is promised, not withheld, which makes honesty safe rather than dangerous. Covering is exhausting in a way most of us underestimate.",
      tip: "Confession and forsaking are two halves, and obedience lives in the second. Admission without change is only the announcement. Proverbs promises mercy rather than punishment, which makes honesty safe rather than dangerous. Covering something is exhausting in a way most of us badly underestimate.",
      action: "Name one thing you have been managing rather than turning from, and take a concrete step away from it today.",
    },
    p040: {
      devotional: "Every way of a man is right in his own eyes, but the Lord weighs the hearts — Proverbs is describing self-justification as the default setting, not as an occasional lapse. Obedience requires an external standard precisely because our internal one always clears us. The weighing is God's, which removes it from your judgement and from everyone else's. That is a relief once you stop resisting it.",
      tip: "Self-justification is the default setting, not an occasional lapse — every way of a man is right in his own eyes. That is why obedience requires a standard outside you: your internal one will always clear you. The weighing belongs to God, which removes it from your judgement and everyone else's. That is a relief once you stop resisting it.",
      action: "Take one decision you have already justified to yourself and submit it today to someone whose judgement you trust.",
    },
    ver_48: {
      devotional: "Whether you eat or drink, or whatever you do, do all to the glory of God — Paul takes the most ordinary actions available and puts them in scope. Obedience is not confined to religious moments; it is the orientation of unremarkable ones. This makes most of your day available rather than irrelevant. It also means there is no neutral zone where the question does not apply.",
      tip: "Paul takes the most ordinary actions available — eating, drinking — and puts them in scope. Obedience is not confined to religious moments; it is the orientation of unremarkable ones. That makes most of your day available rather than irrelevant. It also means there is no neutral zone where the question does not apply.",
      action: "Choose one entirely ordinary task today and do it deliberately as an offering rather than as a chore.",
    },
    p020: {
      devotional: "Lying lips are an abomination to the Lord, but those who deal truthfully are His delight — Proverbs sets the two side by side with unusual force. Obedience in speech is where it is tested most often, because small untruths are the cheapest available shortcut. Delight is a warm word for something as plain as accuracy. Truthful dealing is obedience made continuous rather than occasional.",
      tip: "Obedience in speech is tested most often, because small untruths are the cheapest shortcut available. Proverbs sets lying lips against dealing truthfully with unusual force on both sides. Delight is a warm word for something as plain as accuracy. Truthful dealing makes obedience continuous rather than occasional.",
      action: "Be exact today in the one place you usually shade the story your way — the expense, the timeline, the reason you were late.",
    },
  },
  Prayerful: {
    ver_44: {
      devotional: "Be anxious for nothing, but in everything by prayer and supplication with thanksgiving let your requests be made known — Paul's alternative to anxiety is not calm, it is prayer. Everything is deliberately total; nothing is too small or too large to bring. Thanksgiving is included because gratitude changes the posture of the asking. What is promised afterwards is peace guarding you, not necessarily the circumstance changing.",
      tip: "Paul's alternative to anxiety is not calm but prayer, which is a far more actionable instruction. Everything is deliberately total: nothing is too small or too large to bring. Thanksgiving is included because gratitude changes the posture of the asking. What is promised afterwards is peace guarding you, not necessarily the circumstance changing.",
      action: "Take the specific worry you have been looping on and turn it into an actual spoken request today, out loud.",
    },
    p901: {
      devotional: "The fear of the Lord is the beginning of wisdom, and the knowledge of the Holy One is understanding — prayer starts here, with who God is rather than what you need. Knowing Him is named as understanding itself, which reframes prayer as relationship before request. Beginning implies everything else builds on it. A prayer life without this becomes a list.",
      tip: "Prayer begins with who God is rather than with what you need, and knowing Him is named as understanding itself. That reframes prayer as relationship before request. Without it, a prayer life quietly becomes a list. Beginning implies everything else is built on this footing.",
      action: "Start your praying today by saying who God is for two minutes before you say what you want.",
    },
    p041: {
      devotional: "The fear of the Lord is the instruction of wisdom, and before honour is humility — Proverbs puts humility ahead of anything worth receiving. Prayer is inherently humble: it is the admission that you are not the source. That is why it is difficult for capable people. Before is doing the sequencing work in that verse.",
      tip: "Prayer is inherently humble — it is the admission that you are not the source. That is precisely why it is difficult for capable people, who are used to being the ones who handle things. Proverbs puts humility ahead of anything worth receiving. The sequencing is stated as fact rather than as a technique.",
      action: "Pray today about the specific thing you have been handling entirely on your own competence.",
    },
    p016: {
      devotional: "Without counsel plans fail, but in the multitude of counsellors they are established — Proverbs commends seeking counsel, and prayer is the first place that happens. Bringing a plan to God is asking for counsel from the one who sees what you cannot. It also slows a decision down enough for wisdom to arrive. Established is a stability word, not a speed word.",
      tip: "Bringing a plan to God is asking counsel from the one who sees what you cannot. Proverbs commends seeking counsel and prayer is the first place that happens. It also slows a decision enough for wisdom to arrive, which is often the actual benefit. Established is a stability word rather than a speed word.",
      action: "Take one decision to God today before you take it to anyone else, and wait a day before acting.",
    },
    p010: {
      devotional: "The way of a fool is right in his own eyes, but he who heeds counsel is wise — Proverbs describes the closed loop of self-consultation. Prayer breaks that loop by introducing someone who is not you. Heeding goes past hearing: it assumes the answer may actually alter what you do. Most of us pray after deciding.",
      tip: "Self-consultation is a closed loop, and prayer breaks it by introducing someone who is not you. Consulting God only after you have decided is closer to informing than asking. Most of us pray after deciding, which is closer to informing than consulting. The way of a fool being right in his own eyes is a description, not an insult.",
      action: "Pick a decision you have not settled yet and pray about it today, before you have made up your mind rather than after.",
    },
    p003: {
      devotional: "He who answers a matter before he hears it, it is folly and shame — Proverbs is about conversation, and prayer is conversation. Much praying is talking without pausing to listen. Listening in prayer is unhurried and mostly silent, which is why it gets skipped. The verse implies the answer improves enormously once you have actually heard.",
      tip: "Much praying is talking without pausing, and Proverbs treats answering before hearing as folly in any conversation. Listening in prayer is unhurried and mostly silent, which is why it gets skipped. The verse implies the answer improves enormously once you have actually heard. Silence before God is not emptiness.",
      action: "Spend part of your prayer today saying nothing at all — set a timer for three minutes and just listen.",
    },
    ver_07: {
      devotional: "Where your treasure is, there your heart will be also — Jesus makes attention the evidence of affection. What you pray about reveals what you actually value, more honestly than what you would claim. That makes prayer diagnostic as well as relational. It is worth noticing what never appears in your praying.",
      tip: "What you pray about reveals what you actually value, more honestly than what you would claim to value. That makes prayer diagnostic as well as relational. It is worth noticing what never appears in your praying at all. Jesus makes attention the evidence of affection rather than the other way round.",
      action: "Notice what your mind keeps returning to today, pray about that specifically, and be honest with God about why it has such a hold.",
    },
    p046: {
      devotional: "Even a fool is counted wise when he holds his peace — Proverbs makes silence itself valuable, which applies directly to prayer. Restraint creates the space where listening becomes possible. Prayer is one of the few places silence is not awkward. Holding your peace before God is an act of trust, not of emptiness.",
      tip: "Restraint creates the space where listening becomes possible, and prayer is one of the few places silence is not awkward. Holding your peace before God is an act of trust rather than of emptiness. Proverbs makes silence itself valuable, which our instincts resist. Nothing is required except not speaking.",
      action: "Set a timer for two minutes today and be quiet before God before you say anything at all, including thank you.",
    },
  },
  Courageous: {
    ver_45: {
      devotional: "God has not given us a spirit of fear, but of power, love, and a sound mind — Paul names what replaces fear, and it is notably three things rather than bravado. A sound mind is included, which means courage is clear-headed rather than reckless. Fear is described as not from God, which does not mean you will not feel it. Courage is acting out of what you were given instead of what you feel.",
      tip: "Paul names what replaces fear, and it is three things rather than bravado — power, love, and a sound mind. Including soundness of mind means courage is clear-headed rather than reckless. Fear is described as not from God, which does not mean you will stop feeling it. Courage is acting out of what you were given instead of what you feel.",
      action: "Do the one thing fear has been vetoing this week — the conversation, the application, the appointment — using the clarity you already have.",
    },
    ver_42: {
      devotional: "Let your light shine before men, that they may see your good works and glorify your Father — courage here is visibility, which is a specific kind of fear to overcome. Hiding is safer and Jesus rules it out. The purpose given is not your reputation but God's, which takes the pressure off performing. Being seen is the risk being asked of you.",
      tip: "Courage here is visibility, which is a particular kind of fear to overcome. Hiding is safer and Jesus rules it out. The purpose given is not your reputation but God's, which takes the pressure off performing well. Being seen is the actual risk being asked of you.",
      action: "Do the right thing today somewhere it will be noticed, rather than only where it is comfortably private.",
    },
    p019: {
      devotional: "A good name is rather to be chosen than great riches — Proverbs makes integrity worth more than gain, and courage is what pays that price. Choosing your name over an advantage usually costs something concrete and immediate. The verse assumes the trade will be genuinely tempting. Courage is what makes the long view actionable in a short moment.",
      tip: "Choosing your name over an advantage usually costs something concrete and immediate, and Proverbs assumes the riches on offer are real. Courage is what makes the long view actionable in a short moment. A name is built slowly and spent quickly. That asymmetry is why the choice matters more than it feels like it does.",
      action: "Decline today the shortcut that would gain you something and cost you only your own integrity.",
    },
    ver_30: {
      devotional: "Proverbs says the one who covers his sins will not prosper, but whoever confesses and forsakes them finds mercy — confession takes courage, because it forfeits the version of yourself other people currently hold. Covering feels like protection and functions as a slow leak. Mercy is what is on the other side, which is worth knowing before you speak. This is one of the bravest ordinary things available.",
      tip: "Proverbs says the one who covers his sins will not prosper, but whoever confesses and forsakes them finds mercy — confession takes courage because it forfeits the version of yourself other people currently hold. Covering feels like protection and functions as a slow leak. Mercy is what is waiting on the other side, which is worth knowing before you speak. This is one of the bravest ordinary things available to anyone.",
      action: "Tell one true thing about yourself today that you have been carefully managing — to your spouse, a friend, or someone you have been performing for.",
    },
    ver_10: {
      devotional: "Do not be conformed to this world, but be transformed by the renewing of your mind — resisting conformity requires courage because the pressure is constant and mostly invisible. Paul locates the change in your mind, meaning it starts before anyone can see it. Being different is rarely dramatic; it is usually declining what everyone else accepted. Renewing is ongoing rather than once.",
      tip: "Resisting conformity takes courage because the pressure is constant and mostly invisible. Paul locates the change in your mind, which means it starts before anyone can see it. Being different is rarely dramatic; it is usually declining what everyone else accepted without comment. Renewing is ongoing rather than a single decision.",
      action: "Decline one thing today that you would normally go along with simply because everyone around you already had — a joke, a purchase, an assumption.",
    },
    p201: {
      devotional: "The Lord gives wisdom, and from His mouth comes knowledge and understanding — courage that is not informed is just risk. Proverbs supplies the other half: you can ask for what you need to act well. That makes bold action and careful thought allies rather than opposites. The source is outside you, which is why courage does not depend on feeling clever.",
      tip: "Courage that is not informed is just risk, and Proverbs supplies the other half — you can ask for what you need in order to act well. That makes bold action and careful thought allies rather than opposites. The source is outside you, which is why courage does not depend on feeling clever. Asking first is not hesitation.",
      action: "Before you do the brave thing this week, spend five minutes today asking God for wisdom about how to do it.",
    },
    p047: {
      devotional: "Even a child is known by his deeds — courage eventually shows up in the record, not in the intention. Proverbs observes that action is what people read. Bravery you never act on leaves no trace and forms nothing in you. The verse is not harsh, just observant.",
      tip: "Courage eventually shows up in the record rather than in the intention, and Proverbs observes that action is what people read. Bravery you never act on leaves no trace and forms nothing in you. The verse is not harsh, only observant. What you repeatedly do is what you are becoming.",
      action: "Take one courageous action today in place of the several you have been thinking about, and pick the one you have been postponing longest.",
    },
    p040: {
      devotional: "Every way of a man is right in his own eyes, but the Lord weighs the hearts — courage includes the willingness to have your motives examined. It is easy to call stubbornness bravery. Letting God weigh it is safer than letting yourself, because you will always clear yourself. That examination is what keeps courage from becoming ego.",
      tip: "Courage includes the willingness to have your motives examined, because it is easy to call stubbornness bravery. Letting God weigh it is safer than letting yourself, since you will always clear yourself. That examination is what keeps courage from curdling into ego. Proverbs is describing a tendency, not accusing you of anything.",
      action: "Ask yourself honestly today whether the brave thing you are planning is actually for the reason you have been giving.",
    },
  },
  Hopeful: {
    ver_18: {
      devotional: "No discipline seems pleasant at the time, but later it yields a harvest of righteousness — Hebrews is explicit that the good arrives later, which is exactly the gap hope has to cross. It does not pretend the present is fine. Hope is the willingness to believe the harvest language while still in the unpleasant part. Notice it says trained by it, implying the difficulty is doing something rather than merely lasting.",
      tip: "Hebrews is explicit that the good arrives later, which is exactly the gap hope has to cross. It does not pretend the present is pleasant. Hope is the willingness to believe the harvest language while still in the difficult part. Trained by it implies the season is doing something rather than merely lasting.",
      action: "Write one sentence today naming what this hard stretch might be training in you, without needing to be certain you are right.",
    },
    ver_41: {
      devotional: "Hope is not in Paul's list of the Spirit's fruit, but joy and peace are, and hope grows in the same soil. That matters because it means hopefulness is cultivated rather than summoned on demand. If your hope feels thin, the question is less about effort and more about what you are rooted in. Fruit also implies seasons, which gives you permission to be in a lean one.",
      tip: "Hope grows in the same soil as joy and peace, which means hopefulness is cultivated rather than summoned on demand. If your hope feels thin, the useful question is less about effort and more about what you are rooted in. Fruit implies seasons, which gives you permission to be in a lean one. Tending the root beats forcing the fruit.",
      action: "Spend ten minutes today on something that feeds you spiritually rather than trying harder to feel hopeful.",
    },
    p025: {
      devotional: "Wealth gotten by vanity shall be diminished, but he who gathers by labour shall increase — Proverbs describes slow accumulation as the thing that actually holds. Hope works the same way: it is built by small deposits rather than by one dramatic conviction. Quick hope, like quick money, tends to evaporate under pressure. Increase is gradual language, and deliberately so.",
      tip: "Hope is built by small deposits rather than by one dramatic conviction, and Proverbs describes slow accumulation as the thing that actually holds. Quick hope, like quick money, tends to evaporate under pressure. Increase is gradual language and deliberately so. What you are building will not feel like much on any given day.",
      action: "Make one small concrete deposit today toward what you are waiting on, however unimpressive it looks from outside.",
    },
    p006: {
      devotional: "The plans of the diligent lead surely to abundance — Proverbs attaches hope to planning rather than to wishing. Hope that never becomes a plan stays a mood. The diligent person is hoping with their hands. Surely is measured language: reliable, not instant.",
      tip: "Hope that never becomes a plan stays a mood, and Proverbs attaches abundance to the diligent rather than to the wishful. The diligent person is hoping with their hands. Surely is measured language — reliable rather than instant. A hope with a next step attached is a different thing from a hope you carry around.",
      action: "Turn one hope into a concrete next step today, with a date attached and written somewhere you will actually see it again.",
    },
    p050: {
      devotional: "Prepare your work outside, and make it fit for yourself in the field; and afterwards build your house — Proverbs puts the groundwork before the visible result. Hope is often impatient with the outside work because nobody sees it. But building on an unprepared field is how hope collapses later. Afterwards is the promise embedded in the order.",
      tip: "Proverbs puts the groundwork before the visible result, and hope is often impatient with the outside work because nobody sees it. But building on ground you never prepared is exactly how hope collapses later. Afterwards is the promise embedded in the order. The unglamorous part is not a delay to the real thing.",
      action: "Do one piece of unglamorous preparation today that the thing you are hoping for actually requires.",
    },
    p032: {
      devotional: "It is not good for a soul to be without knowledge, and he who hurries with his feet misses the way — Proverbs warns that haste and hope are easily confused. Rushing toward what you want can take you past it. Hope holds the destination while accepting the pace. Missing the way is presented as the predictable cost, not a possibility.",
      tip: "Rushing toward what you want can take you straight past it, which is why Proverbs pairs haste with missing the way. Hope holds the destination while accepting the pace. Missing the way is presented as the predictable cost rather than a risk. Slowing down is not giving up on it.",
      action: "Slow down today on the one thing you have been trying to force, and take no action on it for twenty-four hours.",
    },
    ver_23: {
      devotional: "Do not worry about tomorrow, for tomorrow will worry about itself — Jesus draws a boundary that hope depends on. Anxiety and hope both look forward; the difference is who is carrying the day. Hope can afford to look ahead precisely because it is not carrying what has not arrived. Sufficient for the day is its own trouble is an oddly comforting sentence.",
      tip: "Anxiety and hope both look forward; the difference is who is carrying the day. Hope can afford to look ahead precisely because it is not hauling what has not arrived. Jesus draws a boundary that hope depends on. Sufficient for the day is its own trouble turns out to be a kindness.",
      action: "Look forward today about one thing without borrowing tomorrow's weight to do it — plan it, then put it down.",
    },
    p024: {
      devotional: "Proverbs says a righteous man falls seven times and rises again — this is a hope verse as much as a perseverance one, because it assumes there will be a next time. Hope is what makes rising conceivable after the fifth fall. The verse does not soften the number. It simply refuses to make falling the end of the story.",
      tip: "Proverbs says a righteous man falls seven times and rises again, and this is a hope verse as much as a perseverance one because it assumes there will be a next time. Hope is what makes rising conceivable after the fifth fall. The verse does not soften the number. It simply refuses to let falling be the end of the story.",
      action: "Get up again today in the specific area where you most recently went down, and take the smallest possible step rather than restarting perfectly.",
    },
  },
  Kind: {
    ver_34: {
      devotional: "Whatever you want people to do to you, do also to them — Jesus makes kindness concrete by giving it a measurement you already own. You do not need to guess what would help; you know what you would want. It also removes the excuse of not knowing how. The instruction is active, not restraining: do, rather than refrain.",
      tip: "Jesus makes kindness concrete by giving it a measurement you already own — you do not need to guess what would help, because you know what you would want. That removes the excuse of not knowing how. The instruction is active rather than restraining: do, not merely refrain. It also scales down well, which is why it works on an ordinary Tuesday.",
      action: "Do for someone today the specific thing you would want done for you if you were in their situation.",
    },
    p043: {
      devotional: "The generous soul will be made rich, and he who waters will also be watered — Proverbs describes kindness as circulating rather than depleting. That is counterintuitive when kindness costs you time you do not have. The watering image is agricultural and unhurried; nothing returns immediately. Kindness is presented as participation in something that comes back around.",
      tip: "Proverbs describes kindness as circulating rather than depleting, which is counterintuitive when it costs you time you do not have. The watering image is agricultural and unhurried; nothing returns on demand. Being watered is passive, meaning the return is not something you arrange. Kindness is participation in something rather than a transaction.",
      action: "Water someone else's situation today — an hour, a favour, a piece of help — without calculating what comes back.",
    },
    ver_31: {
      devotional: "Let no corrupt word proceed out of your mouth, but what is good for edification — Paul makes kindness a matter of speech before it is a matter of deeds. Edification is building; the test of a sentence is whether it constructs anything. Most unkindness is verbal and casual rather than deliberate. Imparting grace to the hearers is the stated aim.",
      tip: "Paul makes kindness a matter of speech before it is a matter of deeds, and the test of a sentence is whether it builds anything. Most unkindness is verbal and casual rather than deliberate. Imparting grace to the hearers is the stated aim, which is a high bar for ordinary conversation. Necessary keeps it from sliding into flattery.",
      action: "Say the thing that builds someone today rather than the accurate thing that would only land.",
    },
    p002: {
      devotional: "A soft answer turns away wrath — Proverbs presents gentleness as kindness under pressure, which is where it is hardest. The soft answer is not weaker; it changes the outcome. Kindness in conflict is a decision made before you know whether it will be reciprocated. It also spares you the aftermath of the harsh word.",
      tip: "Kindness under pressure is where it is hardest and where it counts, because the soft answer changes the outcome rather than merely sounding better. It is a decision made before you know whether it will be reciprocated. Proverbs presents it as cause and effect, not as good manners. It also spares you the aftermath of the harsh word.",
      action: "Choose the person who has been short with you this week and do something genuinely helpful for them today, without mentioning it.",
    },
    ver_36: {
      devotional: "Bearing with one another and forgiving one another — Paul ties kindness to endurance, which is a less appealing version than the greeting-card one. Bearing with implies the person is genuinely difficult. Kindness here is not warmth but the decision to keep the relationship intact. As the Lord forgave you sets the measure uncomfortably high.",
      tip: "Paul ties kindness to endurance, which is a less appealing version than the greeting-card one. Bearing with implies the person is genuinely difficult rather than merely different. Kindness here is not warmth but the decision to keep the relationship intact. As the Lord forgave you sets the measure uncomfortably high.",
      action: "Bear with the person today whose faults you have been quietly cataloguing, and do not raise any of them.",
    },
    ver_15: {
      devotional: "Let nothing be done through selfish ambition, but in lowliness of mind let each esteem others better than himself — Paul roots kindness in how you rank people, not how you feel about them. Esteeming someone as better is a decision about posture. This is what stops kindness being condescension. It is also genuinely difficult and Paul does not pretend otherwise.",
      tip: "Paul roots kindness in how you rank people rather than how you feel about them, which makes it available on a bad day. Esteeming someone as better is a decision about posture. That is what stops kindness becoming condescension. It is genuinely difficult, and Paul does not pretend otherwise.",
      action: "Treat one person today as more important than you in a moment where you could easily have done the reverse.",
    },
    p048: {
      devotional: "A word fitly spoken is like apples of gold in settings of silver — Proverbs praises timing as much as content. Kindness that arrives at the wrong moment often lands as pressure. Fitly is about reading the person rather than delivering the line. The image is of something crafted, not spontaneous.",
      tip: "Proverbs praises timing as much as content, because kindness that arrives at the wrong moment often lands as pressure. Fitly is about reading the person rather than delivering the line. The image is of something crafted, not blurted. Waiting for the right moment is part of the kindness rather than a delay to it.",
      action: "Hold the encouraging thing you want to say until the moment it will actually help, even if that is not today.",
    },
    p031: {
      devotional: "Do not withhold good from those to whom it is due, when it is in the power of your hand to do it — Proverbs makes delay itself the failure. The condition is simply capability: if you can, you should. Most unkindness is not refusal but postponement. In the power of your hand is a narrow and fair test.",
      tip: "Proverbs makes delay itself the failure, and the condition is simply capability — if you can, you should. Most unkindness is not refusal but postponement. In the power of your hand is a narrow and fair test. Due suggests the good was in some sense already theirs.",
      action: "Do the good thing you are able to do today rather than intending to get to it later this week.",
    },
  },
  Humble: {
    p009: {
      devotional: "When pride comes, then comes shame, but with the humble is wisdom — Proverbs treats the pairing as reliable rather than moralising. Pride is expensive because it commits you publicly to positions you cannot later revise. Humility keeps you correctable, and therefore keeps you learning. Wisdom is presented as something that accompanies the humble rather than something they achieve.",
      tip: "Pride is expensive because it commits you publicly to positions you cannot later revise. Proverbs treats the pairing as reliable rather than moralising. Humility keeps you correctable and therefore keeps you learning. Wisdom is described as accompanying the humble rather than as something they achieve.",
      action: "Revise a position out loud today rather than defending it further — say I have changed my mind about this.",
    },
    p023: {
      devotional: "Pride goes before destruction, and a haughty spirit before a fall — Proverbs describes sequence, not punishment. Pride removes your ability to see the edge, which is why the fall follows it so reliably. Humility is not thinking less of yourself but keeping your vision unobstructed. The verse is a warning offered as a kindness.",
      tip: "Pride removes your ability to see the edge, which is why the fall follows it so reliably. Proverbs is describing a sequence, not a punishment. Humility is not thinking less of yourself but keeping your vision unobstructed. The verse is offered as a kindness rather than a threat.",
      action: "Ask one person today to tell you what you are not seeing about a situation you are close to.",
    },
    p026: {
      devotional: "Let another praise you, and not your own mouth — Proverbs is not against being praised, only against sourcing it yourself. Self-promotion is exhausting and it quietly devalues the thing being promoted. Humility can wait for recognition or do without it. That patience is what makes the praise worth something when it comes.",
      tip: "Proverbs is not against being praised, only against sourcing it yourself. Self-promotion is exhausting and quietly devalues the thing being promoted. Humility can wait for recognition or do without it entirely. That patience is what makes praise worth something when it arrives.",
      action: "Leave one accomplishment unmentioned today and let it stand on its own without your commentary.",
    },
    p041: {
      devotional: "Before honour is humility — Proverbs puts them in an order we would prefer reversed. Humility is not a strategy for getting honoured; it is simply where honour comes from. The sequencing is stated as fact rather than as a promise. Trying to shortcut it is what pride actually is.",
      tip: "Proverbs puts humility and honour in an order we would prefer reversed. Humility is not a strategy for being honoured; it is simply where honour comes from. The sequencing is stated as fact rather than as a promise you can invoke. Trying to shortcut it is what pride actually is.",
      action: "Take the lower position today — the worse seat, the unglamorous task — without arranging for anyone to notice.",
    },
    ver_15: {
      devotional: "In lowliness of mind let each esteem others better than himself — Paul's humility is relational and specific rather than a general low self-estimate. It is about how you rank the person in front of you. Selfish ambition is named as the thing it replaces. This is difficult precisely because it is a real ranking, not a polite fiction.",
      tip: "Paul's humility is relational and specific rather than a general low estimate of yourself. It is about how you rank the person in front of you right now. Selfish ambition is named as the thing it replaces. This is a real ranking, not a polite fiction, which is why it is hard.",
      action: "Defer to someone else's judgement today in an area where you privately think yours is better, and follow their call rather than yours.",
    },
    ver_03: {
      devotional: "Walk humbly with your God — Micah makes humility a way of walking rather than a feeling about yourself. It sits alongside justice and mercy as one of three practical requirements. Walking with implies proximity and pace: you are not setting either. Humility here is directional, not merely modest.",
      tip: "Micah makes humility a way of walking rather than a feeling about yourself. It sits alongside justice and mercy as one of three practical requirements. Walking with implies proximity and pace — you are setting neither. Humility here is directional rather than merely modest.",
      action: "Name the situation you have been pushing hardest, and deliberately leave it entirely alone until this time tomorrow.",
    },
    p010: {
      devotional: "The way of a fool is right in his own eyes, but he who heeds counsel is wise — Proverbs describes the closed loop that humility breaks. Everyone's way looks right to them; that is not a character flaw but a condition. Heeding counsel is the deliberate introduction of another view. Wisdom is located in the heeding rather than in the having.",
      tip: "Everyone's way looks right to them; that is a condition rather than a character flaw. Heeding counsel is the deliberate introduction of a view that is not yours. Proverbs locates wisdom in the heeding rather than in the having. The loop only breaks from outside.",
      action: "Seek counsel today on something you had already settled, and genuinely consider changing course.",
    },
    ver_38: {
      devotional: "Humble yourselves under the mighty hand of God, that He may lift you up in due time — Peter makes humility voluntary and the lifting God's business. Under is a chosen position, not an imposed one. Due time is unspecified, which is the part that requires trust. Casting your care on Him follows immediately, tying humility to relief rather than to diminishment.",
      tip: "Peter makes humility voluntary and the lifting God's business. Under is a chosen position rather than an imposed one. Due time is unspecified, which is the part requiring trust. Casting your care on Him follows immediately, tying humility to relief rather than to diminishment.",
      action: "Choose the lower position today and stop managing your own elevation — no hint, no mention, no positioning.",
    },
  },
  Honest: {
    p020: {
      devotional: "Lying lips are an abomination to the Lord, but those who deal truthfully are His delight — Proverbs uses unusually strong language on both sides. Delight is a warm response to something as plain as accuracy. Honesty is not merely avoiding falsehood; dealing truthfully covers the whole transaction. Most dishonesty is in the framing rather than the facts.",
      tip: "Proverbs uses unusually strong language on both sides — abomination and delight — for something as plain as accuracy. Honesty is not merely avoiding falsehood; dealing truthfully covers the whole transaction. Most dishonesty lives in the framing rather than in the facts. Nothing you said was false and the impression was still wrong.",
      action: "Describe one thing accurately today where a more favourable framing was easily available to you.",
    },
    p019: {
      devotional: "A good name is to be chosen rather than great riches — Proverbs prices integrity above gain, which is the trade honesty usually presents. A name is built slowly and spent quickly. The verse assumes the riches on offer are real, not imaginary. Loving favour rather than silver and gold sharpens the same point.",
      tip: "Proverbs prices integrity above gain, which is the trade honesty usually presents. A name is built slowly and spent quickly, and that asymmetry is the whole argument. The verse assumes the riches on offer are real rather than imaginary. Loving favour rather than silver sharpens the same point.",
      action: "Tell the truth today in the one place where a small, undetectable lie would genuinely profit you.",
    },
    p014: {
      devotional: "Whoever conceals his sins will not prosper, but whoever confesses and renounces them finds mercy — Proverbs pairs honesty with mercy rather than with punishment. Concealing is described as unprosperous, which is a strangely practical word. The cost of hiding is ongoing and mostly invisible to others. Renouncing is the half that makes confession more than an announcement.",
      tip: "Proverbs pairs honesty with mercy rather than with punishment, which makes confession safer than it feels. Concealing is described as unprosperous — a strangely practical word for something we usually frame morally. The cost of hiding is ongoing and mostly invisible to everyone but you. Renouncing is the half that makes confession more than an announcement.",
      action: "Stop concealing the one thing that has been quietly costing you, and tell one person about it today.",
    },
    ver_29: {
      devotional: "Whoever is faithful in very little is faithful also in much, and whoever is dishonest in very little is dishonest also in much — Jesus states both directions. Small dishonesty is not small; it is a sample. That is why integrity is tested in expense claims and rounding rather than in dramatic moments. The verse treats consistency as the whole point.",
      tip: "Jesus states both directions: faithful in little means faithful in much, and dishonest in little means dishonest in much. Small dishonesty is not small; it is a sample. That is why integrity is tested in expense claims and rounding rather than in dramatic moments. Consistency is the whole point of the saying.",
      action: "Be exact today in one small figure — a time, a cost, an estimate — that you would usually adjust a little in your own direction.",
    },
    p040: {
      devotional: "Every way of a man is right in his own eyes, but the Lord weighs the hearts — honesty begins internally, because self-justification is the default. You will clear yourself unless something outside you does the weighing. Proverbs is not accusing; it is describing how people work. Being honest with others starts with not deceiving yourself first.",
      tip: "Honesty begins internally, because self-justification runs by default and will always clear you. Proverbs is not accusing anyone; it is describing how people work. Being honest with others starts with not deceiving yourself first. The weighing belongs to God, which is safer than leaving it with you.",
      action: "Examine one motive today that you have already declared to be fine, and ask whether that is actually true.",
    },
    p027: {
      devotional: "Where there is no wood, the fire goes out, and where there is no talebearer, strife ceases — Proverbs measures honesty partly by what you refuse to carry onward. A great deal of dishonesty is accurate information delivered where it does not belong. Removing the fuel is presented as sufficient; you do not have to fight the fire. Silence is the honest option surprisingly often.",
      tip: "Much dishonesty is technically true information carried to the wrong place. Proverbs makes removing the fuel sufficient — you do not have to fight the fire. Silence is the honest option surprisingly often. The talebearer is not lying, which is exactly what makes the verse uncomfortable.",
      action: "Decline today to pass on the true thing about someone that would only cause damage — let the conversation end with you.",
    },
    p501: {
      devotional: "The ways of man are before the eyes of the Lord, and He ponders all his paths — Proverbs describes a life fully observed. That is unsettling and also freeing: there is no version of you that needs maintaining for an audience. Honesty gets easier once the hidden version has no purpose. Ponders is careful, attentive language rather than surveillance.",
      tip: "Proverbs describes a life fully observed, which is unsettling and also freeing: there is no version of you that needs maintaining for an audience. Honesty gets easier once the hidden version has no purpose. Ponders is careful, attentive language rather than surveillance. The gap between watched and unwatched behaviour is where this identity actually lives.",
      action: "Close one gap today between how you behave alone and how you behave when someone is watching.",
    },
    ver_12: {
      devotional: "Whatever you do, work heartily, as for the Lord and not for men — honesty at work is largely about effort nobody audits. Paul relocates the audience so the unobserved portion matters as much as the reviewed one. This applies to time as much as output. Not for men removes the calculation of who will notice.",
      tip: "Honesty at work is largely about effort nobody audits, and Paul relocates the audience so the unobserved portion matters as much as the reviewed one. This applies to time as much as to output. Not for men removes the calculation of who will notice. The honest hour and the reported hour should be the same hour.",
      action: "Give the honest hour today rather than the reported one, and account for your time as it actually went.",
    },
  },
  Disciplined: {
    p038: {
      devotional: "The soul of the sluggard desires and has nothing, but the soul of the diligent shall be made rich — Proverbs is unsentimental about the distance between wanting and doing. Discipline is what carries a desire across that gap. The sluggard is not described as lacking desire; he has plenty. That is the uncomfortable insight in the verse.",
      tip: "Proverbs is unsentimental about the distance between wanting and doing, and the sluggard is not described as lacking desire — he has plenty. That is the uncomfortable insight. Discipline is what carries a desire across the gap where feelings stop helping. Most of us mistake strong intention for progress.",
      action: "Act today on the desire you have been feeling for weeks rather than feeling it again more intensely.",
    },
    p039: {
      devotional: "In all labour there is profit, but idle talk leads only to poverty — Proverbs contrasts doing with discussing. Discipline is unglamorous by nature: it produces without commentary. Talking about a plan can feel like progress, which is precisely the trap named. All labour is inclusive; even the unimpressive kind counts.",
      tip: "Talking about a plan can feel like progress, which is precisely the trap Proverbs names. Discipline is unglamorous by nature: it produces without commentary. All labour is inclusive, so even the unimpressive kind counts. The profit is not promised to be large, only to come from labour.",
      action: "Spend on the actual work today the time you were going to spend planning, discussing, or researching it.",
    },
    p018: {
      devotional: "Go to the ant, consider her ways, and be wise — Proverbs points at something small and consistent rather than at a hero. The ant is praised for storing in summer, which is discipline defined as timing. No overseer is mentioned, which is the whole point: nobody is making her. Self-direction is the quality being commended.",
      tip: "Proverbs points at something small and consistent rather than at a hero, and praises the ant for storing in summer — discipline defined as timing. No overseer is mentioned, which is the whole point: nobody is making her do it. Self-direction is the quality being commended. That is the part that cannot be outsourced.",
      action: "Do the thing today that nobody is going to check, and do it at the time you said you would.",
    },
    p022: {
      devotional: "Keep your heart with all diligence, for out of it spring the issues of life — Proverbs locates discipline upstream of behaviour. Guarding the heart is the work that makes the visible disciplines possible. With all diligence signals this is active and effortful, not passive. Most behavioural failures were interior long before they were visible.",
      tip: "Proverbs locates discipline upstream of behaviour, because guarding the heart is what makes the visible disciplines possible. With all diligence signals sustained effort rather than occasional vigilance. Most behavioural failures were interior long before they were visible. Attending to inputs is cheaper than managing outputs.",
      action: "Change one input today — what you watch, read, or scroll before bed — rather than trying harder to change the behaviour it feeds.",
    },
    p024: {
      devotional: "A righteous man falls seven times and rises again — discipline is not an unbroken streak, it is the returning. Proverbs assumes repeated failure as normal rather than disqualifying. What distinguishes the righteous is not the absence of falling. This protects discipline from perfectionism, which usually ends it.",
      tip: "Discipline is not an unbroken streak; it is the returning. Proverbs assumes repeated failure as normal rather than as disqualifying. What distinguishes the righteous is not the absence of falling. This protects discipline from perfectionism, which is usually what ends it.",
      action: "Restart today the practice you dropped, without waiting for Monday or a cleaner starting point.",
    },
    ver_18: {
      devotional: "No discipline seems pleasant at the time, but painful — Hebrews concedes the point rather than arguing with it. It then attaches a harvest of righteousness and peace for those trained by it. Trained is athletic language: repetition producing capacity. The verse does not ask you to enjoy it, only to stay in it.",
      tip: "Hebrews concedes the point rather than arguing with it — discipline is genuinely unpleasant at the time. It then attaches a harvest of righteousness and peace for those trained by it. Trained is athletic language: repetition producing capacity. You are not asked to enjoy it, only to stay in it.",
      action: "Keep the practice today that is currently unpleasant and producing nothing visible, and do not renegotiate the terms while you are tired.",
    },
    p049: {
      devotional: "Do not overwork to be rich; cease from your own wisdom — Proverbs bounds discipline, which is easy to forget. Effort without limit becomes its own disorder rather than a virtue. Riches taking wings is the image for what was being chased. Discipline includes knowing when to stop.",
      tip: "Proverbs bounds discipline, which is easy to forget once you are good at it. Effort without limit becomes its own disorder rather than a virtue. Riches taking wings is the image for what was being chased in the first place. Knowing when to stop is part of the discipline, not a failure of it.",
      action: "Stop today at the point you planned rather than the point you are still able to keep going.",
    },
    p006: {
      devotional: "The plans of the diligent lead surely to abundance, but everyone who is hasty comes only to poverty — Proverbs sets steadiness against speed. Discipline is willing to be slow because it trusts accumulation. Haste wants the result without the interval. Surely is doing quiet work: this is reliable rather than fast.",
      tip: "Proverbs sets steadiness against speed rather than effort against laziness. Haste wants the result without the interval. Discipline accepts slowness because it trusts accumulation is real. Surely is doing quiet work in that verse: reliable rather than fast.",
      action: "Choose the slower and more thorough method today on the one task where you were already reaching for the shortcut.",
    },
  },
  "Self-Controlled": {
    p013: {
      devotional: "Proverbs compares the person without self-control to a city broken down and without walls — not wicked, simply unprotected. Walls do not make a city hostile; they decide what gets in. Self-control is that boundary, and its absence leaves you at the mercy of whatever arrives. The image is of vulnerability rather than of sin.",
      tip: "Walls do not make a city hostile; they decide what gets in. Proverbs compares the person without self-control to a city broken down — not wicked, simply unprotected. That reframes the whole struggle: this is about vulnerability rather than sin. Whatever arrives has free passage until something is rebuilt.",
      action: "Rebuild one wall today in the place where anything currently gets straight through — the phone at night, the second drink, the tone at 6pm.",
    },
    p004: {
      devotional: "He who is slow to anger is better than the mighty, and he who rules his spirit than he who takes a city — Proverbs rates internal government above external conquest. Ruling is ongoing rather than achieved; a city taken stays taken, a spirit does not. Self-control is therefore daily work rather than a milestone. The comparison is generous: this unremarkable discipline outranks the spectacular one.",
      tip: "Ruling is ongoing rather than achieved: a city taken stays taken, a spirit does not. That is why Proverbs rates it above conquest — the work has to be redone tomorrow. Self-control is therefore daily rather than a milestone you pass. The comparison is generous to something unremarkable.",
      action: "Govern one response today that you would normally let govern you, and notice how quickly the impulse passes when you do not act on it.",
    },
    p011: {
      devotional: "He who is slow to wrath has great understanding, but he who is impulsive exalts folly — Proverbs links restraint to comprehension. The impulsive reaction is not merely unwise, it actively promotes foolishness. Self-control buys the seconds in which understanding can arrive. Exalts is a strong word: haste puts folly on display.",
      tip: "Proverbs links restraint to comprehension, not to mildness. The impulsive reaction does not merely misfire; it actively promotes foolishness. Self-control buys the seconds in which understanding can arrive. Exalts is a strong word — haste puts folly on display for everyone.",
      action: "Delay one reaction today long enough to understand what you are actually reacting to before you respond.",
    },
    p046: {
      devotional: "Even a fool is counted wise when he holds his peace — Proverbs makes silence itself a form of self-control with immediate returns. Nothing is required except not speaking. It is the cheapest discipline available and among the hardest. Discerning is the word used of the one who shuts his lips.",
      tip: "Nothing is required except not speaking, which makes this the cheapest discipline available and among the hardest. Proverbs makes silence itself respectable, which our instincts resist. Discerning is the word used for the one who shuts his lips. It costs you only the contribution nobody asked for.",
      action: "Hold your peace today in the one conversation where you always feel obliged to contribute.",
    },
    p028: {
      devotional: "In the multitude of words sin is not lacking, but he who restrains his lips is wise — Proverbs observes that volume itself creates exposure. The more you say, the more of it will be wrong. Restraint is presented as wisdom rather than as timidity. This is self-control applied to the most constant activity you have.",
      tip: "Volume itself creates exposure — the more you say, the more of it will be wrong. Proverbs presents restraint as wisdom rather than timidity. This is self-control applied to the most constant activity you have. You cannot retract what you did not say.",
      action: "Say noticeably less than you want to in one conversation today, and see what you did not have to walk back.",
    },
    p021: {
      devotional: "A fool vents all his feelings, but a wise man holds them back — Proverbs is not against the feelings, only against the venting. Holding back is not denial; it is choosing the timing. What you keep in you can still say later, better. The fool is defined by having no gap between feeling and expression.",
      tip: "Venting feels like release and works like rehearsal — saying it aloud fixes the feeling rather than dissolving it. Proverbs is not condemning the emotion, only noting who takes the easy option. Holding back is choosing the timing rather than denying the feeling. What you keep in you can still say later.",
      action: "Feel it fully today and wait until evening to speak about it, then decide whether it still needs saying.",
    },
    p030: {
      devotional: "Whoever guards his mouth and tongue keeps his soul from troubles — Proverbs draws a direct line from restraint to the trouble avoided. The trouble you prevent is invisible, which is why this discipline feels unrewarded. Guarding is active: someone is posted at the gate. Most regret is verbal and fast.",
      tip: "Proverbs draws a direct line from restraint to trouble avoided, and the trouble you prevent is invisible — which is why this discipline never feels rewarded. Guarding is active language: someone is posted at the gate. Most regret is verbal and fast. The exchange rate on two careless seconds is terrible.",
      action: "Guard the sentence you can already feel forming today, and let the moment pass without saying it.",
    },
    p022: {
      devotional: "Keep your heart with all diligence, for out of it spring the issues of life — Proverbs puts self-control upstream of behaviour. What you guard interiorly determines what you have to restrain externally. With all diligence signals sustained attention rather than occasional vigilance. Behaviour is downstream, which is why willpower alone keeps failing.",
      tip: "Proverbs puts self-control upstream of behaviour: what you guard interiorly determines what you have to restrain externally. With all diligence signals sustained attention rather than occasional vigilance. Behaviour is downstream, which is why willpower alone keeps failing. Managing outputs is more expensive than choosing inputs.",
      action: "Change one input today rather than fighting the behaviour it produces — the feed, the show, the conversation you keep having.",
    },
  },
  Gentle: {
    p002: {
      devotional: "A soft answer turns away wrath, but a harsh word stirs up anger — Proverbs presents gentleness as effective, not merely nice. Your tone is one of the few things you fully control in a heated exchange. The soft answer is a deliberate refusal to add the fuel you were handed. It also ends things faster than winning would.",
      tip: "Proverbs presents gentleness as effective rather than merely nice — the soft answer changes what the other person does next. Your tone is one of very few variables you fully control once a conversation turns. That makes gentleness a technique as much as a virtue. It also ends things faster than winning would.",
      action: "Answer softly today at the exact moment sharpness would be completely justified, and watch what the other person does with it.",
    },
    p048: {
      devotional: "A word fitly spoken is like apples of gold in settings of silver — Proverbs praises the craft of timing. Gentleness is partly about when, not only how. The same true sentence lands as care or as pressure depending on the moment. The image is of something made rather than blurted.",
      tip: "Gentleness is partly about when, not only how — the same true sentence lands as care or as pressure depending on the moment. Proverbs praises the craft of timing with an image of something made rather than blurted. Waiting is part of the gentleness. Most poorly received truth was badly timed rather than wrong.",
      action: "Wait for the right moment today to say the true thing, even if that means it does not get said until tomorrow.",
    },
    ver_31: {
      devotional: "Let no corrupt word proceed out of your mouth, but what is good for necessary edification, that it may impart grace to the hearers — Paul makes the hearer the measure. Gentleness asks what this will build rather than whether it is deserved. Imparting grace is an active gift, not the absence of harm. Necessary keeps it from becoming flattery.",
      tip: "Paul makes the hearer the measure: the test of a sentence is what it builds, not whether it is deserved. Imparting grace is an active gift rather than the absence of harm. Necessary keeps this from sliding into flattery. Gentleness here has content, it is not merely soft.",
      action: "Choose the words that build the person you are about to correct today, and correct them anyway.",
    },
    p046: {
      devotional: "Even a fool is counted wise when he holds his peace — gentleness often looks like restraint rather than warmth. Not saying the cutting thing is itself a kindness. Proverbs makes silence respectable, which our instincts resist. Discerning is the word for the one who keeps his lips shut.",
      tip: "Gentleness often looks like restraint rather than warmth, and not saying the cutting thing is itself a kindness. Proverbs makes silence respectable, which our instincts resist. Discerning describes the one who keeps his lips shut. The remark you are sure you could land is usually the one to drop.",
      action: "Withhold today the remark you are quite sure would land, and put nothing in its place — no sigh, no look, no softer version.",
    },
    ver_04: {
      devotional: "Swift to hear, slow to speak, slow to anger — James's order produces gentleness almost as a by-product. Harshness usually begins as a failure to hear properly. Slowing the speaking gives gentleness room to arrive. The sequence is practical rather than aspirational.",
      tip: "James's order produces gentleness almost as a by-product — harshness usually begins as a failure to hear properly. Slowing the speaking gives gentleness room to arrive on its own. The sequence is practical rather than aspirational. You cannot be gentle with a person you have not actually heard.",
      action: "Hear someone out fully today and let that slow your reply into something kinder than your first draft.",
    },
    p030: {
      devotional: "Whoever guards his mouth and tongue keeps his soul from troubles — gentleness is largely a matter of what you decline to say. Guarding implies effort at the gate, not an absence of anything to say. The trouble avoided is mostly relational and mostly invisible. Proverbs treats this as protective rather than repressive.",
      tip: "Gentleness lives mostly in what you leave unsaid, and guarding implies effort at the gate rather than having nothing to offer. The trouble avoided is mostly relational and mostly invisible. Proverbs treats this as protective rather than repressive. Restraint is not the same as suppression.",
      action: "Let the sharp and accurate sentence go entirely unsaid today, and do not hint at it or save it for later either.",
    },
    p021: {
      devotional: "A fool vents all his feelings, but a wise man holds them back till afterwards — gentleness is not the absence of strong feeling. Holding back until afterwards implies the thing may still be said, better. Venting is the fast option and Proverbs notes who takes it. The wise man is not calmer, only more governed.",
      tip: "Gentleness is not the absence of strong feeling — holding back until afterwards implies the thing may still be said, better. Venting is the fast option and Proverbs notes who takes it. The wise man is not calmer, only more governed. Afterwards is doing real work in that verse.",
      action: "Wait until afterwards today to say the thing you feel now, and say it when you are no longer warm.",
    },
    p012: {
      devotional: "Proverbs says a man's discretion makes him slow to anger, and that it is his glory to overlook a transgression — gentleness includes deciding not to press what you could. Overlooking is a choice made after seeing clearly. It is called glory because it forfeits being visibly right. That forfeit is what makes it gentle rather than passive.",
      tip: "Proverbs says a man's discretion makes him slow to anger and that overlooking a transgression is his glory — gentleness includes deciding not to press what you legitimately could. Overlooking is a choice made after seeing clearly, not a failure to notice. It is called glory because it forfeits being visibly right. That forfeit is what makes it gentle rather than passive.",
      action: "See the offence clearly today and choose not to raise it, even though you would win the point.",
    },
  },

  // ── Generous ──────────────────────────────────────────────────────────────
  //
  // Written after the coverage audit. Generous already had eight verse-paired
  // devotionals and no bundle, so no screen in the app could reach any of them.
  Generous: {
    p043: {
      devotional: "The liberal soul shall be made fat, and he who waters shall be watered also himself. Proverbs states this plainly as a promise: the one who gives is enriched, and the one who refreshes others is himself refreshed. What the verse does not state is when, how, or in what form any of that arrives. A proverb describes the ordinary shape of things rather than setting terms, so the promise can be trusted without being scheduled.",
      tip: "Generosity usually fails at the moment of calculation, because pausing to work out whether you can spare it is the pause that talks you out of it. Decide before that moment, not during it.",
      action: "Give something away today that you had quietly earmarked for yourself — an hour, a seat, a portion, or a favour someone needs.",
    },
    p031: {
      devotional: "Don't withhold good from those to whom it is due, when it is in the power of your hand to do it. Proverbs frames generosity as release rather than gift: the good was already owed, and holding it back is the active choice. The condition is ability, not abundance — when it is in the power of your hand. That makes generosity a question you can answer honestly today rather than one you postpone until you feel wealthy enough.",
      tip: "Ask what good is sitting in your hands undelivered — the reply, the payment, the introduction you promised — because withholding is usually delay rather than refusal.",
      action: "Deliver one good thing today that is already in your power to give and that you have been putting off giving.",
    },
    ver_34: {
      devotional: "Whatever you desire for men to do to you, you shall also do to them. Jesus gives generosity a measure you already carry, which removes the guesswork about what would actually help. Notice the direction: it starts from your own wanting rather than from an assessment of what someone deserves. Generosity built this way is rarely grand, because what you want from others is usually small, specific and immediate.",
      tip: "When you are unsure whether something counts as generous, ask what you would hope for if the situation were reversed, because your own wanting is a more reliable guide than your guessing.",
      action: "Name one person whose situation you would hate to be in, and give them today the thing you would want in their place.",
    },
    ver_07: {
      devotional: "For where your treasure is, there your heart will be also. Jesus states the order plainly, and it is the reverse of how generosity is usually attempted: the heart follows what has already been committed rather than leading it. That is unexpectedly hopeful. You do not have to wait to feel generous before acting generously, because the feeling is downstream of where your resources have gone.",
      tip: "Stop waiting to feel generous, because the feeling arrives second. Move something real first — money, time, attention — and let the caring follow it.",
      action: "Commit one concrete resource today to a person or cause you want to care about more than you presently do.",
    },
    p007: {
      devotional: "The rich rule over the poor, and the borrower is servant to the lender. Proverbs is stating how power actually works, without approving of it: resources confer authority over people who lack them, and owing places one person under another. It is an observation rather than an instruction. For anyone holding the stronger position, it names the imbalance honestly, and generosity is what it looks like to hold that advantage without ruling by it.",
      tip: "Having more than someone else is already a kind of power over them, which is why generosity is better understood as how that advantage gets used than as an occasional kindness.",
      action: "Find one person today over whom you hold some advantage, and deliberately use it in their favour rather than your own.",
    },
    p036: {
      devotional: "A man of many companions may be ruined, but there is a friend who sticks closer than a brother. Proverbs distinguishes breadth from depth, and generosity is where that distinction gets tested. Spreading yourself thinly across many people can look generous while costing you nothing in particular. Sticking close is expensive, unglamorous and specific, and it is the kind of giving this verse holds up.",
      tip: "Generosity spread evenly across everyone often means nobody actually receives much, so choose one person to be genuinely available to rather than many to be pleasant with.",
      action: "Pick one person who needs someone to stay close to them, and give them an unhurried hour of your time today.",
    },
    ver_09: {
      devotional: "Two are better than one, because they have a good reward for their labor. Ecclesiastes makes a practical case rather than a sentimental one — shared work simply goes better. Generosity here looks like letting someone into your labour, which is harder than it sounds for people used to carrying things alone. Offering your effort to someone else's task, or admitting you would welcome theirs, are the same verse read from either end.",
      tip: "Generosity includes receiving, because letting someone help you is a real gift to them. Refusing help is often pride wearing the clothes of independence.",
      action: "Either join someone else's task today or ask one person to join yours, choosing whichever of the two is harder for you.",
    },
    ver_46: {
      devotional: "Let us consider how to provoke one another to love and good works. Hebrews asks for deliberation, and consider is the working word: this is generosity thought about beforehand rather than felt in the moment. Provoke is stronger than encourage, closer to prodding someone awake. The most generous thing available to you today may be the nudge that nobody else is close enough to give.",
      tip: "Some generosity is spoken rather than spent, which means a well-timed nudge toward something good can be worth more than money and costs you only courage.",
      action: "Think of one person you could stir toward something good, and actually say that thing to them before the day ends.",
    },
  },

  // ── Present ───────────────────────────────────────────────────────────────
  Present: {
    ver_11: {
      devotional: "The psalm says to be still, and know that I am God. The stillness comes first in the sentence and the knowing follows it, which is an uncomfortable order for anyone who would rather understand before slowing down. Being present is not primarily a productivity technique here; it is the condition under which anything true becomes noticeable. The verse assumes hurry is not neutral — that it actively costs you awareness of what is already there.",
      tip: "Stillness is not the reward for finishing everything, because a day is only legible from inside a pause. Take one before the day is done rather than after.",
      action: "Sit still for two minutes today with nothing in your hands, no screen in front of you, and nothing to finish.",
    },
    ver_04: {
      devotional: "Let every man be swift to hear, slow to speak, and slow to anger. James puts speed where most people put it last. Being present is largely a matter of which of these three you are quickest at, and the ordering makes a fair diagnostic for any conversation you have had this week. Swift to hear is not passive; it costs more energy than replying, which is why it is the first thing to lapse when you are tired.",
      tip: "Notice which of the three you reach for first in a conversation, because presence is mostly the discipline of keeping James's order when you are tired.",
      action: "In your next real conversation today, let the other person finish completely before you begin forming your reply.",
    },
    ver_21: {
      devotional: "He who answers before he hears, that is folly and shame to him. Proverbs is blunt about a habit almost everyone has, and the word before carries the whole issue: the answer arrives while the other person is still speaking. Presence is not being quiet, it is not having already decided. The verse calls this folly rather than rudeness, which suggests the cost falls mainly on the one who stopped listening.",
      tip: "The moment you notice you are rehearsing a reply you have stopped hearing, which means the useful move is to drop the reply rather than to polish it.",
      action: "Catch yourself preparing an answer mid-sentence today, let that answer go, and ask a genuine question instead.",
    },
    ver_35: {
      devotional: "For everything there is a season, and a time for every purpose under heaven. Ecclesiastes gives presence its footing: this hour has a purpose that is not the same as another hour's. Much of what feels like distraction is really living in a season that has not arrived yet, or one that has already closed. Being present means accepting that the time in front of you is the time you have actually been given to work with.",
      tip: "Ask what this particular hour is for rather than what the whole week requires, because a day lived as one undifferentiated block is almost impossible to be present in.",
      action: "Name what the next hour is actually for, and decline the tasks that plainly belong to a different one.",
    },
    p001: {
      devotional: "The wise in heart accept commandments, but a chattering fool will fall. Proverbs sets receiving against chattering, and that contrast is really about attention. Chatter fills the space where instruction would otherwise land. Presence, in this verse, is the capacity to be told something — to have enough quiet in you that a word from outside can get in and change what you do next.",
      tip: "If you cannot remember what you were told today you were probably talking through it, which means the fix is leaving silence after someone finishes speaking.",
      action: "Ask one person for their honest input today, and write down what they say without arguing with any of it.",
    },
    p051: {
      devotional: "The ear that listens to reproof lives, and will be at home among the wise. Proverbs promises belonging to people who can stand being corrected. Presence is what makes correction survivable: if you are fully in the room, criticism is information, and if you are half elsewhere it feels like an ambush. At home among the wise is a picture of ease rather than achievement — the ease of someone not defending anything.",
      tip: "Correction lands very differently when you are actually present for it, because staying in the room lets you hear information instead of an attack.",
      action: "When someone corrects you today, say thank you and ask one clarifying question before you respond to it.",
    },
    ver_50: {
      devotional: "Rest in Yahweh, and wait patiently for him. Don't fret because of him who prospers in his way. The psalm names a specific thief of presence: watching how someone else is doing. Comparison relocates you into another person's life, where you can do nothing useful at all. Rest and wait are both stationary words, and fretting is the opposite of both — motion that arrives nowhere while looking like concern.",
      tip: "Comparison is a form of absence, which is why measuring yourself against someone else leaves your own work untouched. Return your attention to what is in front of you.",
      action: "Notice one comparison you make today, stop it deliberately, and turn your attention back to your own work.",
    },
    rel_35: {
      devotional: "Anxiety in a man's heart weighs it down, but a kind word makes it glad. Proverbs describes weight, which is a good account of what anxiety does to attention — it does not remove you from the room so much as slow you inside it. The remedy offered is small and external: a kind word. That is worth knowing in both directions, because your presence with someone anxious can be genuinely useful without being clever.",
      tip: "When your own head is heavy a short exchange with a real person often lifts more than another hour of thinking, which means presence is frequently the cure rather than the demand.",
      action: "Say one specific kind thing today to someone who seems weighed down, and stay long enough to hear their answer.",
    },
  },

  // ── Compassionate ─────────────────────────────────────────────────────────
  Compassionate: {
    ver_49: {
      devotional: "Paul's instruction is to be kind to one another, tender hearted, forgiving each other. He puts tenderness between kindness and forgiveness, which suggests it is the thing that makes the other two possible. Tender hearted describes a condition rather than an act — a heart that has not hardened toward the person in front of it. Hardness is usually the accumulated residue of small unforgiven things, so this verse treats compassion and forgiveness as one practice rather than two.",
      tip: "Compassion fails when the heart has quietly hardened, and that happens through small unaddressed offences rather than large ones, which is why clearing them early matters more than it seems.",
      action: "Name one person you have quietly hardened toward, and do one warm, ordinary thing for them today.",
    },
    ver_15: {
      devotional: "Do nothing through rivalry or through conceit, but in humility count others better than yourself. Paul locates the obstacle to compassion precisely: rivalry. It is difficult to feel for someone you are measuring yourself against. Counting others better is not a claim about their actual worth relative to yours; it is a deliberate reordering of attention, and it is what clears the space compassion needs in order to notice anything.",
      tip: "You cannot feel much for someone you are competing with, which means compassion often begins by dropping a comparison you had not admitted you were making.",
      action: "Identify one person you quietly compete with, and today do something that helps them succeed.",
    },
    ver_33: {
      devotional: "Love is patient and is kind; love doesn't envy, doesn't brag, is not proud. Paul defines love mostly by what it refrains from, and three of the four restraints concern the self — envy, bragging, pride. Compassion is what is left when those are absent. That is a useful diagnosis: if compassion feels difficult today, the obstacle is more likely something in you than something in the person you are struggling to feel for.",
      tip: "When compassion feels hard, check for envy or wounded pride before you examine the other person, because Paul lists exactly those as the things love has to do without.",
      action: "Pick the person you find least sympathetic today, and do one patient, unhurried thing for them.",
    },
    rel_24: {
      devotional: "In love of the brothers be tenderly affectionate to one another; in honour preferring one another. Paul makes compassion competitive in the only healthy way — outdoing each other at giving honour away. Preferring is an active verb. It means putting someone else's standing ahead of your own in a specific moment, which usually costs you a small amount of credit you had been holding on to.",
      tip: "Honour is one of the few things that costs nothing to give and is felt immediately, which is why deliberately handing someone credit is compassion you can practise anywhere.",
      action: "Give someone public credit today for something you could have taken quiet credit for yourself.",
    },
    ver_21: {
      devotional: "He who answers before he hears, that is folly and shame to him. Proverbs is describing a failure of listening, and compassion depends on listening more than on feeling. An answer prepared in advance is an answer to a situation you have imagined rather than the one in front of you. Most unhelpful comfort comes from this — a real reply to an unreal problem, offered warmly and landing nowhere.",
      tip: "Comfort that arrives before understanding usually misses, because it answers the situation you imagined rather than the one they are actually in.",
      action: "Ask someone what is actually hard about their situation today, and listen to the whole answer before responding.",
    },
    rel_35: {
      devotional: "Anxiety in a man's heart weighs it down, but a kind word makes it glad. Proverbs sets a very small remedy against a very heavy problem, and the disproportion is the point. A kind word does not solve anxiety; it lightens it. Compassion does not require you to fix anything, which is worth knowing when someone's situation is genuinely beyond your ability to change.",
      tip: "You do not need a solution to be useful to someone struggling, because Proverbs offers a kind word rather than an answer as the thing that lifts weight.",
      action: "Send one specific, kind message today to someone carrying something heavy, without offering advice.",
    },
    p035: {
      devotional: "He who covers an offence promotes love, but he who repeats a matter separates best friends. Proverbs is not describing dishonesty. Covering here is declining to publicise — choosing not to repeat something true and unflattering. Compassion often looks like a story you do not tell. The verse names the cost of the alternative plainly: repetition separates people who were close, and it usually does so slowly enough that nobody notices the cause.",
      tip: "Compassion is often a story you decide not to repeat, because retelling something true and unflattering separates people slowly enough that the cause goes unnoticed.",
      action: "Decline one opportunity today to repeat something unflattering about someone, even though it is true.",
    },
    ver_46: {
      devotional: "Let us consider how to provoke one another to love and good works. Hebrews asks for thought before action — consider is the instruction. Compassion here is not only softness; it includes stirring someone toward something good for them. That takes knowing a person well enough to judge what would actually help, which is why the verse asks for consideration rather than impulse.",
      tip: "Real compassion sometimes stirs rather than soothes, which means the useful question is what this particular person needs rather than what feels kindest to give.",
      action: "Think about what one person genuinely needs from you today, then give that rather than what is easiest.",
    },
  },

  // ── Grateful ──────────────────────────────────────────────────────────────
  Grateful: {
    ver_44: {
      devotional: "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known. Paul puts thanksgiving inside the request rather than after the answer. That ordering is deliberate: gratitude arrives before the outcome is known, which is what distinguishes it from relief. Asking and thanking in the same breath is a strange discipline, and it changes the character of the asking.",
      tip: "Gratitude offered before an outcome is known is different from relief afterwards, which is why Paul places thanksgiving inside the request rather than at the end of it.",
      action: "Write down one thing you are asking for today, and beside it one thing you are already thankful for.",
    },
    p041: {
      devotional: "The fear of Yahweh teaches wisdom, and before honour is humility. Proverbs sets an order that gratitude depends on: humility comes first. A person convinced they earned everything has nothing to be thankful for, because gratitude requires acknowledging that something came to you rather than from you. The verse is not asking for self-deprecation, only for an accurate account of where things originated.",
      tip: "Gratitude requires admitting that something came to you rather than from you, which is why humility has to arrive before thankfulness can be honest.",
      action: "Name one good thing in your life today that you did not earn, and thank whoever had a hand in it.",
    },
    ver_07: {
      devotional: "For where your treasure is, there your heart will be also. Jesus describes the direction of attachment, and gratitude is one way to read it. What you regularly notice becomes what you value. Thanksgiving is therefore not merely a response to a good life; it is partly what makes a life feel good, because it decides which things get counted at all.",
      tip: "What you regularly notice becomes what you value, which means gratitude is less about feeling thankful and more about deciding what gets counted.",
      action: "List three specific things from today that you would not have noticed if you had not stopped to look.",
    },
    ver_03: {
      devotional: "What does Yahweh require of you, but to act justly, to love mercy, and to walk humbly with your God? Micah reduces a complicated religious life to three things, and gratitude is implied in the third. Walking humbly assumes company — someone to walk with. The verse is worth sitting with because it sets a very low bar for what is required and a very high one for how consistently it is required.",
      tip: "Micah names three requirements rather than many, which is itself a relief worth being thankful for when religious life starts to feel like an unmanageable list.",
      action: "Pick one of Micah's three requirements today, do it once deliberately, and note afterwards what it cost you.",
    },
    p101: {
      devotional: "The fear of Yahweh is the beginning of knowledge, but fools despise wisdom and instruction. Proverbs opens its whole argument here, and gratitude has a place in it: reverence is the recognition that you did not originate what you know. Every piece of understanding you hold came from someone. Treating knowledge as self-generated is the specific foolishness this verse names, and thankfulness is its correction.",
      tip: "Every piece of understanding you hold came from someone, which is why treating your own knowledge as self-generated is the foolishness Proverbs names first.",
      action: "Thank one person today who taught you something you now use constantly without ever thinking about it.",
    },
    ver_48: {
      devotional: "Whether therefore you eat, or drink, or whatever you do, do all to the glory of God. Paul takes the most ordinary activities available — eating, drinking — and makes them capable of carrying meaning. Gratitude works the same way. It does not require remarkable circumstances; it requires attention to unremarkable ones, which are the majority of any day and are usually spent without being noticed at all.",
      tip: "Gratitude does not need remarkable circumstances, because Paul assigns significance to eating and drinking, which is as ordinary as a day gets.",
      action: "Eat one meal today slowly and without a screen, paying attention to it from beginning to end.",
    },
    p3001: {
      devotional: "Every word of God is flawless; he is a shield to those who take refuge in him. Proverbs offers two images, and the second is the one gratitude leans on. A shield is something you get behind rather than something you carry. Taking refuge is an admission that you needed cover. Thankfulness follows naturally from that admission, and rarely precedes it.",
      tip: "A shield is something you get behind rather than carry, which means thankfulness usually follows the admission that you needed cover in the first place.",
      action: "Name one situation you came through that you did not handle alone, and say thank you for it out loud.",
    },
    ver_10: {
      devotional: "Don't be conformed to this world, but be transformed by the renewing of your mind. Paul describes change that works from the inside out, and gratitude is one of its instruments. A mind trained to notice what is good is measurably different from one trained to notice what is missing, and the difference compounds. Renewing is continuous in the original sense — not a decision made once but a pattern maintained.",
      tip: "A mind trained to notice what is good works differently from one trained to notice what is missing, which is why gratitude has to be a pattern rather than a decision.",
      action: "At the end of today, write one sentence about something that went right rather than something that went wrong.",
    },
  },

  // ── Wise ──────────────────────────────────────────────────────────────────
  Wise: {
    p901: {
      devotional: "The fear of Yahweh is the beginning of wisdom, and the knowledge of the Holy One is understanding. Proverbs makes reverence the starting point rather than the summit, which reorders how wisdom is usually pursued. Intelligence is not named. What is named is a posture — knowing where you stand relative to God — and the verse treats that as the ground everything else is built on rather than an achievement at the end.",
      tip: "Wisdom starts with a posture rather than an intellect, which means the first question is not how much you know but whether you know where you stand.",
      action: "Begin one decision today by asking what you actually owe God in it, before asking what you want.",
    },
    p201: {
      devotional: "For Yahweh gives wisdom; out of his mouth comes knowledge and understanding. Proverbs describes wisdom as given rather than assembled, and that has a practical consequence: it can be asked for. Much of the frustration in trying to be wise comes from treating it as a capacity you either have or lack, when the verse presents it as something handed over to people who request it.",
      tip: "Wisdom is described as given rather than assembled, which means asking for it is a legitimate first move rather than an admission of inadequacy.",
      action: "Ask God plainly for wisdom about one specific decision you are facing this week, and name the decision aloud.",
    },
    p016: {
      devotional: "Where there is no counsel, plans fail; but in a multitude of counsellors they are established. Proverbs is unromantic about wisdom — it is partly a numbers problem. One perspective has predictable blind spots, and no amount of thinking harder inside one head removes them. Multitude is a stronger word than most people act on; the verse is not describing a single trusted friend but a genuine range.",
      tip: "No amount of thinking harder inside one head removes that head's blind spots, which is why Proverbs prescribes more counsellors rather than more reflection.",
      action: "Take one decision you have been making alone and ask two people with different views what they think.",
    },
    p029: {
      devotional: "A simple man believes everything, but the prudent man carefully considers his ways. Proverbs contrasts credulity with examination, and the object of examination is telling: his ways, not other people's claims. Prudence here is mostly self-directed. It is the habit of checking your own reasoning and your own direction rather than the habit of doubting everyone else, which is a different and less useful skill.",
      tip: "Proverbs points prudence at your own ways rather than at other people's claims, which is what makes wisdom a matter of self-examination rather than of scepticism about everyone else.",
      action: "Write down one belief you act on daily and check today whether you have ever actually tested it.",
    },
    p032: {
      devotional: "It isn't good to have zeal without knowledge, nor being hasty with one's feet and missing the way. Proverbs describes a specific and common failure: sincere energy pointed slightly wrong. Zeal is not criticised, and neither is speed in itself — the problem is arriving somewhere you did not intend because you moved before you understood. Missing the way is the consequence, and it is usually only visible afterwards.",
      tip: "Sincere energy pointed slightly wrong still arrives somewhere you did not intend, which is why Proverbs treats haste as a navigation problem rather than a pace problem.",
      action: "Take the thing you are most eager to start, and spend twenty minutes today understanding it before acting.",
    },
    ver_25: {
      devotional: "Your word is a lamp to my feet, and a light for my path. The psalm chooses a small light deliberately. A lamp at your feet shows the next step, not the whole route, and that is an honest description of how guidance usually arrives. Wisdom in this verse is not foresight; it is having enough light to take the step in front of you without stumbling.",
      tip: "A lamp at your feet shows the next step rather than the whole route, which means wanting the entire path lit is asking for something this verse never promises.",
      action: "Identify the single next step in something you have been over-planning, and take only that step today.",
    },
    p033: {
      devotional: "One who trusts in himself is a fool, but one who walks in wisdom is kept safe. Proverbs draws the line at self-trust rather than at confidence, which is a finer distinction than it first appears. The issue is not believing you are capable; it is treating your own judgement as the final court. Walking in wisdom implies a path laid down by someone else that you are following rather than inventing.",
      tip: "The problem is not confidence but treating your own judgement as the final court, which is why Proverbs describes wisdom as a path you follow rather than invent.",
      action: "Name one area where you never seek input, and deliberately seek someone else's view on it today.",
    },
    ver_17: {
      devotional: "So teach us to number our days, that we may gain a heart of wisdom. The psalm connects wisdom to mortality rather than to study. Numbering days is arithmetic about a limited quantity; the request is to feel that limit accurately. A heart of wisdom, in this verse, is what develops in someone who has genuinely accepted that time is finite and has adjusted their choices to match.",
      tip: "The psalm ties wisdom to counting a limited quantity, which means clarity about your priorities often comes from taking your own finitude seriously.",
      action: "Choose one thing today that you would keep doing if you knew this year were your last, and do it.",
    },
  },

  // ── Calm ──────────────────────────────────────────────────────────────────
  Calm: {
    p004: {
      devotional: "One who is slow to anger is better than the mighty; one who rules his spirit, than he who takes a city. Proverbs makes an unexpected comparison, setting inner restraint above military achievement. The claim is about difficulty as much as value — governing yourself is presented as the harder conquest. Ruling a spirit implies ongoing governance rather than a single victory, which is why calm is a practice and not a temperament.",
      tip: "Proverbs treats self-governance as harder than conquest, which means calm is not a personality you either have or lack but something continually ruled.",
      action: "Identify the moment today when you are most likely to lose your temper, and plan now how you will not.",
    },
    p021: {
      devotional: "A fool vents all of his anger, but a wise man brings himself under control. Proverbs uses all, and that word carries the contrast. The difference is not between feeling anger and not feeling it; it is between discharging the whole of it and holding some back. Bringing yourself under control describes an internal action taken while the feeling is still present, which is the only time it is available to be taken.",
      tip: "The contrast is between venting all of your anger and holding some back, which means calm is exercised while the feeling is present rather than after it passes.",
      action: "The next time you feel anger rising today, deliberately say only half of what you first wanted to say.",
    },
    ver_40: {
      devotional: "He who is slow to anger has great understanding, but he who has a quick temper displays folly. Proverbs links delay to comprehension, which suggests the pause is doing cognitive work rather than merely suppressing a reaction. In the gap between provocation and response, information arrives — context, motive, the other side. A quick temper does not simply react badly; it acts on less than it could have known.",
      tip: "The pause between provocation and response is where the missing information arrives, which is why a quick temper reliably acts on less than it could have known.",
      action: "When something irritates you today, wait ten seconds and name one thing you might not know yet.",
    },
    ver_22: {
      devotional: "Like a city broken down and without walls is a man whose spirit is without restraint. Proverbs offers a picture of exposure rather than of aggression. Walls do not stop a city living; they decide what gets in. A person without restraint is not simply badly behaved in this image — they are unprotected, subject to whatever arrives, with nothing filtering the day before it reaches them.",
      tip: "Walls decide what gets in rather than stopping a city from living, which is why restraint is better understood as protection for you than as politeness for everyone else.",
      action: "Choose one thing today that reliably agitates you, and put a deliberate limit on your exposure to it.",
    },
    ver_24: {
      devotional: "The discretion of a man makes him slow to anger, and it is his glory to overlook an offence. Proverbs calls overlooking a glory, which is a strong word for something that usually looks like nothing happening. That is the difficulty with this kind of calm: no one sees it, and it can feel indistinguishable from weakness from the inside. The verse insists the opposite, and treats it as an achievement worth naming.",
      tip: "Overlooking an offence is invisible from the outside and can feel like weakness from the inside, which is why Proverbs bothers to call it a glory.",
      action: "Let one small offence go completely today without mentioning it, and notice how much energy it saves.",
    },
    ver_50: {
      devotional: "Rest in Yahweh, and wait patiently for him. Don't fret because of him who prospers in his way. The psalm identifies a specific agitator: someone else doing well, apparently unfairly. Fretting is the word chosen, and it describes a low continuous churn rather than an outburst. Calm here is not the absence of provocation but a decision about where to place your attention while the provocation continues.",
      tip: "The psalm names a specific agitator, which is someone else prospering unfairly. Calm is a decision about attention while that continues rather than after it stops.",
      action: "Notice one person whose success unsettles you, and deliberately wish them well today without qualifying it.",
    },
    ver_45: {
      devotional: "For God didn't give us a spirit of fear, but of power, love, and self-control. Paul names self-control alongside power and love rather than beneath them, which is a striking arrangement. Fear is the opposite being ruled out. Much of what presents as anger is fear that has found a more comfortable expression, and this verse addresses the root rather than the symptom.",
      tip: "Much of what presents as anger is fear wearing a more comfortable expression, which is why Paul sets self-control against fear rather than against feeling.",
      action: "When you feel reactive today, ask what you are afraid of before you decide what to do about it.",
    },
    ver_06: {
      devotional: "A gentle answer turns away wrath, but a harsh word stirs up anger. Proverbs describes an effect you can produce in someone else, which makes calm contagious rather than merely private. The verb turns away implies redirection rather than suppression — the wrath goes somewhere else instead of escalating. This is one of the few places where a small choice has an immediately observable result.",
      tip: "A gentle answer redirects wrath rather than suppressing it, which means your tone is doing measurable work in the other person and not only in you.",
      action: "Answer the sharpest thing said to you today noticeably more gently than it was said to you.",
    },
  },

  // ── Respectful ────────────────────────────────────────────────────────────
  Respectful: {
    ver_15: {
      devotional: "Do nothing through rivalry or through conceit, but in humility count others better than yourself. Paul makes respect a matter of internal accounting before it is a matter of manners. Rivalry and conceit both distort how you see someone, and courteous behaviour on top of a distorted view tends to feel hollow to the person receiving it. Counting others better is the correction, and it happens before anything is said.",
      tip: "Courtesy laid over a low opinion tends to feel hollow to the person receiving it, which is why Paul corrects the accounting before he addresses the behaviour.",
      action: "Think of someone you privately look down on, and today deliberately treat their view as worth hearing.",
    },
    ver_34: {
      devotional: "Whatever you desire for men to do to you, you shall also do to them. Jesus gives a standard that adjusts to context, which makes it more demanding than a fixed rule. Respect measured this way is not a set of manners applied evenly but a live question asked in each situation. It also removes the defence of not knowing what would have been appropriate, since you generally know what you would have wanted.",
      tip: "A fixed set of manners is easier than this standard, because Jesus asks a live question in each situation rather than a rule applied evenly.",
      action: "In one interaction today, ask yourself what you would want here, and then do exactly that.",
    },
    rel_24: {
      devotional: "In love of the brothers be tenderly affectionate to one another; in honour preferring one another. Paul describes respect as something actively conferred rather than merely withheld. Preferring one another means going first — not waiting to be honoured before honouring. That order matters, because respect held back until it is reciprocated is really a negotiation, and the verse does not describe a negotiation.",
      tip: "Respect withheld until it is returned is really a negotiation rather than respect, which is why Paul describes going first instead of responding in kind.",
      action: "Honour someone today who has not honoured you, and do it before they have any chance to reciprocate.",
    },
    ver_31: {
      devotional: "Let no corrupt speech proceed out of your mouth, but only what is good for building others up. Paul sets a construction test for language: does this sentence build anything. Most disrespect is verbal, casual and unintended, which is exactly why a test is useful — it catches what intention does not. Building up is a positive requirement rather than a restriction, meaning silence is not automatically the respectful option.",
      tip: "Paul sets a construction test rather than a prohibition, which means silence is not automatically respectful if something building could have been said.",
      action: "Say one specific, true, building thing to someone today that you would normally leave unsaid.",
    },
    p041: {
      devotional: "The fear of Yahweh teaches wisdom, and before honour is humility. Proverbs puts humility first in sequence, and respect for others follows the same order. A person who has not accurately measured themselves tends to misjudge everyone else in one direction or the other. Honour arrives after humility here rather than being competed for, which changes what you do to obtain it.",
      tip: "Someone who has not accurately measured themselves tends to misjudge everyone else, which is why Proverbs places humility before honour rather than beside it.",
      action: "Ask someone today to tell you honestly how you come across, and thank them for the answer.",
    },
    p026: {
      devotional: "Let another man praise you, and not your own mouth; a stranger, and not your own lips. Proverbs is describing where credit properly originates. Self-praise is not condemned as untrue, only as misplaced — the claim may be accurate and still be the wrong person's to make. Leaving that space open for someone else is a form of respect for their judgement as well as restraint on your own.",
      tip: "Self-praise is not condemned as untrue but as misplaced, which means leaving the claim for someone else to make respects their judgement as much as it restrains yours.",
      action: "Resist describing your own achievement today, and name someone else's out loud in front of other people.",
    },
    rel_32: {
      devotional: "Let your speech always be with grace, seasoned with salt, that you may know how you ought to answer each one. Paul asks for two qualities at once — grace and salt — which rules out both blandness and harshness. Each one is the striking phrase: the standard is adjusted per person. Respectful speech in this verse is not a uniform tone but attention to who is actually in front of you.",
      tip: "Paul asks for grace and salt together, which is a combination that rules out blandness as much as harshness and means tone has to be adjusted per person rather than applied evenly.",
      action: "Before one difficult conversation today, decide specifically how this particular person needs to be spoken to.",
    },
    p046: {
      devotional: "Even a fool, when he keeps silent, is counted wise; when he shuts his lips, he is thought to be discerning. Proverbs is being wry, but the practical observation holds. Silence protects other people from your least considered thoughts, and respect frequently consists of the sentences you did not contribute. The verse suggests the benefit runs both ways, which is a reasonable incentive.",
      tip: "Respect frequently consists of the sentences you decided not to contribute, because silence protects other people from your least considered thoughts.",
      action: "In one meeting or conversation today, deliberately contribute nothing until you have heard everyone else.",
    },
  },

  // ── Responsible ───────────────────────────────────────────────────────────
  Responsible: {
    wp_03: {
      devotional: "It is required of stewards that they be found faithful. Paul describes a steward as someone managing what belongs to another, and the single requirement named is faithfulness rather than brilliance or results. Found is a passive word — it implies inspection at a time not of your choosing. Responsibility in this verse is less about achievement than about being consistent when nobody is checking.",
      tip: "The requirement named is faithfulness rather than results, which means responsibility is measured by consistency when nobody is checking rather than by outcome.",
      action: "Do one small task today exactly as well as you would if the person who assigned it were watching.",
    },
    wp_16: {
      devotional: "Make it your ambition to lead a quiet life, to do your own business, and to work with your own hands. Paul attaches ambition to something unremarkable, which is an odd pairing on purpose. Your own business is the phrase carrying the weight — responsibility begins with the portion actually assigned to you. Much energy is spent on other people's portions, and that spending usually looks like concern rather than avoidance.",
      tip: "Much energy goes into other people's portions and looks like concern rather than avoidance, which is why Paul narrows ambition to your own business.",
      action: "Identify one thing you have been managing that is not yours to manage, and hand it back today.",
    },
    ver_29: {
      devotional: "He who is faithful in a very little is faithful also in much. Jesus states a principle about scale, and the direction is the useful part: reliability in small things predicts reliability in large ones. It is not a promise of promotion. It is an observation that character does not change when the stakes rise, which means the small task in front of you is already the test you were waiting for.",
      tip: "Character does not change when the stakes rise, which means the small task in front of you is already the test rather than the practice for it.",
      action: "Finish properly today the smallest outstanding task you have been treating as unimportant.",
    },
    p047: {
      devotional: "Even a child makes himself known by his doings, whether his work is pure and whether it is right. Proverbs observes that conduct is legible before anyone declares anything about themselves. Responsibility is therefore mostly retrospective in how it is recognised — people learn what you are like from an accumulation of actions rather than from what you say you value. The verse treats this as unavoidable rather than unfair.",
      tip: "People learn what you are like from an accumulation of actions rather than from stated values, which is why responsibility is recognised retrospectively.",
      action: "Look at what you actually did yesterday and ask what it would tell a stranger about your priorities.",
    },
    p050: {
      devotional: "Prepare your work outside, and get your fields ready; afterwards, build your house. Proverbs prescribes an order — productive capacity before comfort. The house is not forbidden, only sequenced. Responsibility here has a specific shape: doing the unglamorous thing that makes the desirable thing sustainable, at a point when nobody would fault you for reversing the order.",
      tip: "The house is not forbidden but sequenced, which is why responsibility here is a matter of order rather than denial, and why the unglamorous work has to come first.",
      action: "Do the groundwork task today that quietly makes something you want next month actually possible.",
    },
    p3101: {
      devotional: "Open your mouth for the mute, in the cause of all who are left desolate. Judge righteously, and serve justice to the poor and needy. Proverbs extends responsibility past your own affairs to people with no standing to speak for themselves. The instruction is to open your mouth, which is concrete and public. It assumes you have a voice that carries somewhere, and treats that as an obligation rather than an asset.",
      tip: "The instruction assumes you have a voice that carries somewhere and treats that as an obligation, which is what turns speaking up into a responsibility rather than an option.",
      action: "Speak up today in one situation where someone affected is not in the room to speak for themselves.",
    },
    p501: {
      devotional: "For the ways of man are before Yahweh's eyes; he examines all his paths. Proverbs describes comprehensive attention, and for responsibility that cuts in an encouraging direction as well as a sobering one. Work done unseen by anyone else is not unseen. The verse is not primarily a warning about being caught; it is a statement that nothing done well is wasted for lack of an audience.",
      tip: "Work done unseen by anyone else is still seen, which means the effort you put into things nobody notices is not wasted merely for lack of an audience.",
      action: "Do one piece of work today to a standard nobody will ever inspect, and do it properly anyway.",
    },
    ver_27: {
      devotional: "Even so faith, if it has no works, is dead in itself. James is describing evidence rather than earning. A conviction that never changes a behaviour has no way of demonstrating that it exists. Responsibility is where belief becomes checkable — not because action purchases anything, but because James treats an unexpressed faith as indistinguishable from an absent one.",
      tip: "James treats an unexpressed conviction as indistinguishable from an absent one, which is why action functions as the evidence of belief rather than as the payment for it.",
      action: "Take one thing you say you believe, and do a specific thing today that only makes sense if it is true.",
    },
  },

  // ── Purposeful ────────────────────────────────────────────────────────────
  Purposeful: {
    wp_10: {
      devotional: "We are his workmanship, created in Christ Jesus for good works, which God prepared beforehand that we would walk in them. Paul describes purpose as something already laid out rather than invented — prepared beforehand, waiting to be walked in. That removes a particular pressure. The task is recognition rather than origination, which is a very different search from trying to manufacture significance out of nothing.",
      tip: "Paul describes the good works as prepared beforehand, which means the task is recognising what is already in front of you rather than manufacturing significance from nothing.",
      action: "Look at the responsibilities already in your hands today and treat one of them as assigned rather than accidental.",
    },
    wp_11: {
      devotional: "A man's heart plans his course, but Yahweh directs his steps. Proverbs holds two things together that people usually pick between — real planning and real dependence. The planning is not criticised. What the verse adds is that the outcome is not fully yours to determine, which makes purposeful living a matter of holding a plan firmly and its details loosely at the same time.",
      tip: "The planning is not criticised here, only its finality, which means a purposeful life holds the direction firmly and the specifics loosely rather than abandoning either.",
      action: "Write down your plan for this week, then name the one part of it you are willing to have changed.",
    },
    wp_15: {
      devotional: "I press on toward the goal for the prize of the high calling of God in Christ Jesus. Paul uses the language of exertion — pressing on implies resistance. Purpose here is not a feeling of clarity but a direction maintained under strain. Notice that he writes this as someone still travelling rather than someone arrived, which is worth remembering when a sense of purpose feels unfinished.",
      tip: "Paul writes as someone still travelling rather than arrived, which means an unfinished sense of purpose is the normal condition rather than evidence of a wrong turn.",
      action: "Name the single goal you are pressing toward this season, and do one thing today that advances only that.",
    },
    wp_12: {
      devotional: "Be steadfast, immovable, always abounding in the Lord's work, because you know that your labour is not in vain in the Lord. Paul gives a reason rather than an exhortation alone, and the reason is durability — the work lasts. Purposeful effort in this verse is sustained by a belief about outcome rather than by enthusiasm, which is what allows it to continue on days when enthusiasm is unavailable.",
      tip: "Paul anchors steadiness in a belief about outcome rather than in enthusiasm, which is why purposeful work can continue on days when the enthusiasm has gone.",
      action: "Do the useful thing today that you would normally postpone until you felt motivated to do it.",
    },
    p044: {
      devotional: "Commit your deeds to Yahweh, and your plans shall be established. Proverbs makes commitment the first move and establishment the result. The order is worth noticing, because the instinct is usually the reverse — to secure a plan first and offer it once it is working. Committing beforehand means releasing something while it is still uncertain, which is the part that actually costs anything.",
      tip: "Committing a plan beforehand means releasing it while it is still uncertain, which is the part that costs something and the part the verse actually asks for.",
      action: "Take the plan you are most anxious about and deliberately hand it over in prayer before you work on it today.",
    },
    ver_17: {
      devotional: "So teach us to number our days, that we may gain a heart of wisdom. The psalm ties purpose to limits. Numbering is a counting exercise applied to something finite, and the request is to feel that finitude rather than merely acknowledge it. Purposefulness follows almost automatically from an honest sense of scarcity — nobody spends a limited thing casually once they have grasped that it is limited.",
      tip: "Nobody spends a limited resource casually once they have genuinely grasped it is limited, which is why the psalm asks for a felt sense of finitude rather than a fact.",
      action: "Work out roughly how many weeks you have left this year, and choose one thing to stop spending them on.",
    },
    p022: {
      devotional: "Keep your heart with all diligence, for out of it is the wellspring of life. Proverbs locates the source upstream. What flows out of a life is determined by something guarded rather than by something achieved, which reorders effort considerably. Purposeful living here starts as maintenance work on the interior, and the verse treats that as requiring diligence rather than inspiration.",
      tip: "What flows out of a life is decided upstream, which means purposeful living starts as maintenance on the interior rather than as effort applied at the outlet.",
      action: "Identify one input you consume daily that shapes your outlook, and change it deliberately today.",
    },
    p3001: {
      devotional: "Every word of God is flawless; he is a shield to those who take refuge in him. Proverbs offers a fixed reference point, and purpose needs one. Direction is meaningless without something stationary to take a bearing from. The verse presents Scripture as that fixed thing, which is a claim about reliability rather than about comprehensiveness — not every question is answered, but what is said holds.",
      tip: "Direction is meaningless without something stationary to take a bearing from, which is why a fixed reference point matters more to purpose than a complete set of answers.",
      action: "Read one short passage today and write down the single thing it settles about how you should live.",
    },
  },

  // ── Reliable ──────────────────────────────────────────────────────────────
  Reliable: {
    wp_01: {
      devotional: "Well done, good and faithful servant. You have been faithful over a few things, I will set you over many things. Jesus tells this as a story about a master's return, and the commendation names faithfulness rather than results. A few things is not a diminishment; it is where reliability is actually demonstrated. The pattern described moves from small to large, never the other way round.",
      tip: "The commendation in the story names faithfulness rather than results, which means reliability is demonstrated in the few things rather than proven by the large ones.",
      action: "Pick the smallest commitment you have made this week and keep it exactly, without adjusting the terms.",
    },
    ver_29: {
      devotional: "He who is faithful in a very little is faithful also in much. Jesus states it as an observation about consistency rather than as a promise of advancement. The insight is that scale does not change character — whatever you are with small things is what you will be with large ones. That makes present behaviour predictive, and it removes the idea that reliability can be switched on when the stakes justify it.",
      tip: "Scale does not change character, which means reliability cannot be switched on later when the stakes seem to justify it and is being decided by today's small things.",
      action: "Reply today to the message you have been leaving unanswered because it did not seem important enough.",
    },
    p019: {
      devotional: "A good name is more desirable than great riches, and loving favour is better than silver and gold. Proverbs values reputation above resources, and reputation is the accumulated public record of whether you do what you said. It is slow to build for exactly that reason. The verse is not recommending image management; a good name in this sense is a by-product rather than a project.",
      tip: "A good name is the accumulated record of whether you did what you said, which is why it is a by-product of reliability rather than something you can work on directly.",
      action: "Review the promises you made last week and complete the one you quietly let slide without mentioning it.",
    },
    p047: {
      devotional: "Even a child makes himself known by his doings, whether his work is pure and whether it is right. Proverbs points out that conduct communicates without needing to be explained, and the example chosen is a child, which suggests this operates well before anyone is trying to manage impressions. Reliability is legible early and by everyone, whether or not it is being deliberately displayed.",
      tip: "Conduct communicates without being explained and does so early, which means people already know whether you are reliable regardless of what you have told them.",
      action: "Ask someone who depends on you whether you are actually dependable, and accept the answer without arguing.",
    },
    wp_03: {
      devotional: "It is required of stewards that they be found faithful. Paul names one requirement and it is not competence. Stewardship assumes the thing being managed belongs elsewhere, which changes the standard: the question is not whether you did well by your own measure but whether you were true to what the owner intended. Reliability is defined relative to someone else's purposes here.",
      tip: "Stewardship measures you against the owner's intentions rather than your own standards, which is why being reliable means asking what was actually wanted of you.",
      action: "Check with one person today whether what you delivered was what they actually needed from you.",
    },
    ver_27: {
      devotional: "Faith, if it has no works, is dead in itself. James is describing something that cannot be verified from the outside — and reliability has the same structure. A stated intention that never becomes an action leaves no trace and, from anyone else's perspective, may as well not exist. The verse treats this as a matter of evidence rather than of sincerity.",
      tip: "A stated intention that never becomes an action leaves no trace, which means from anyone else's perspective it is indistinguishable from never having been intended.",
      action: "Convert one thing you have been intending to do into a scheduled time today, and then do it.",
    },
    p024: {
      devotional: "A righteous man falls seven times and rises up again, but the wicked are overthrown by calamity. Proverbs assumes the falling. What distinguishes the two is not an unbroken record but what happens afterwards. Reliability, read this way, is not the absence of failure; it is a pattern of return that other people can count on even after you have let them down.",
      tip: "Proverbs assumes the falling and distinguishes people by what happens afterwards, which means reliability is a pattern of return rather than an unbroken record.",
      action: "Go back today to one commitment you dropped, acknowledge the drop plainly to whoever it affected, and restart it.",
    },
    p501: {
      devotional: "The ways of man are before Yahweh's eyes; he examines all his paths. Proverbs describes total visibility, and for reliability that changes where the standard comes from. If everything is already seen, consistency stops being about managing which parts are observed. The verse quietly removes the distinction between public and private performance, which is where most unreliability actually lives.",
      tip: "The verse removes the distinction between public and private performance, which matters because most unreliability lives specifically in the part nobody checks.",
      action: "Do the unchecked part of a task today to exactly the same standard as the part someone is going to see.",
    },
  },

  // ── Confident ─────────────────────────────────────────────────────────────
  Confident: {
    ver_45: {
      devotional: "God didn't give us a spirit of fear, but of power, love, and self-control. Paul is writing to encourage someone timid, and the three things named as the alternative are worth noting: not certainty, not success, but power, love and self-control. Confidence in this verse is composed rather than felt. It is what becomes available when fear is not the thing organising your choices.",
      tip: "Paul names power, love and self-control rather than certainty, which means the confidence described here is composed of what you do rather than of how sure you feel.",
      action: "Do the one thing today you have been avoiding out of fear rather than out of good judgement.",
    },
    p3101: {
      devotional: "Open your mouth for the mute, in the cause of all who are left desolate. Judge righteously, and serve justice to the poor and needy. Proverbs gives confidence a job. The instruction assumes someone with standing enough to be heard, and directs that standing outward. Confidence used this way stops being about self-assurance and becomes a resource spent on people who have none of it.",
      tip: "The instruction directs standing outward rather than inward, which means confidence is most usefully understood as a resource to spend on people who have none.",
      action: "Use whatever standing you have today to say something on behalf of someone who cannot say it.",
    },
    p019: {
      devotional: "A good name is more desirable than great riches, and loving favour is better than silver and gold. Proverbs ranks reputation above wealth, and there is a quiet source of confidence in that. A name built by conduct does not fluctuate the way circumstances do. Confidence grounded here is unusually stable, because it rests on a record rather than on a current result.",
      tip: "A name built by conduct does not fluctuate the way circumstances do, which is why confidence grounded in a record is steadier than confidence grounded in results.",
      action: "Write down three things you have consistently done well over years, and read the list before your hardest task.",
    },
    p047: {
      devotional: "Even a child makes himself known by his doings, whether his work is pure and whether it is right. Proverbs observes that actions speak first. For confidence this is freeing: you do not have to announce what you are, because the work does the announcing over time. It also sets a limit on self-promotion, since the verse assumes the message is being sent whether or not you intend it.",
      tip: "Actions announce what you are without your help, which means confidence does not require self-promotion and self-promotion rarely changes what has already been communicated.",
      action: "Let one piece of your work stand today without explaining, justifying or apologising for it.",
    },
    wp_15: {
      devotional: "I press on toward the goal for the prize of the high calling of God in Christ Jesus. Paul describes forward motion under strain, and he writes it while still short of the goal. Confidence here is directional rather than positional — it comes from knowing where you are heading, not from having arrived. That is available to someone who is currently doing badly, which is the point.",
      tip: "Confidence here is directional rather than positional, which means it remains available to someone currently doing badly as long as they know where they are heading.",
      action: "Name where you are trying to get to, and take one visible step toward it today despite the current results.",
    },
    rel_32: {
      devotional: "Let your speech always be with grace, seasoned with salt, that you may know how you ought to answer each one. Paul assumes you will be answering people, and links good answering to preparation of character rather than of scripts. Confidence in conversation, on this reading, comes from having become a certain kind of person rather than from having rehearsed the right lines.",
      tip: "Paul links good answering to character rather than to scripts, which means conversational confidence comes from who you have become rather than from lines rehearsed beforehand.",
      action: "Enter one conversation today you have been dreading, without rehearsing what you plan to say.",
    },
    p040: {
      devotional: "Every way of a man is right in his own eyes, but Yahweh weighs the hearts. Proverbs names a universal blind spot, and it is a useful corrective to confidence. Being sure is not evidence of being right — everyone is sure. The verse does not counsel self-doubt; it counsels an external check, which is a more practical response than second-guessing yourself indefinitely.",
      tip: "Being sure is not evidence of being right because everyone is sure, which is why the useful response is an external check rather than indefinite self-doubt.",
      action: "Take the position you are most certain about, and ask one person you respect to argue against it.",
    },
    ver_42: {
      devotional: "Let your light shine before men, that they may see your good works. Jesus instructs visibility rather than modesty here, with a stated purpose that points beyond the person shining. That reframes confident visibility as a duty rather than an indulgence — hiding capable work is presented as a failure, and the verse gives the reason the light is meant to be seen at all.",
      tip: "Jesus instructs visibility with a stated purpose beyond yourself, which means hiding work you are capable of is a failure rather than an appropriate modesty.",
      action: "Volunteer today for the visible task you would normally stand back and let somebody else take on.",
    },
  },

  // ── Hardworking ───────────────────────────────────────────────────────────
  Hardworking: {
    wp_13: {
      devotional: "The hands of the diligent shall rule, but laziness ends in forced labour. Proverbs describes a trajectory rather than a moral judgement: diligence accumulates options, and its absence removes them. Rule here means having a say over your circumstances. The verse is making a practical observation about how freedom is acquired, and it locates that acquisition in ordinary sustained work.",
      tip: "Diligence accumulates options and its absence removes them, which is why Proverbs connects ordinary sustained work to having any say over your own circumstances.",
      action: "Do the work today that expands your future options rather than the work that merely fills the day.",
    },
    wp_14: {
      devotional: "He becomes poor who works with a lazy hand, but the hand of the diligent brings wealth. Proverbs uses the hand twice, which keeps this concrete. The contrast is between two ways of doing the same task rather than between working and not working. Slack effort is still effort; the verse says it produces different results, which is a more uncomfortable claim than a simple call to be busy.",
      tip: "The contrast is between two ways of doing the same task rather than between working and not working, which means slack effort is still effort with different results.",
      action: "Take one task you routinely do at half attention, and do it today with your full attention throughout.",
    },
    wp_18: {
      devotional: "Not lagging in diligence; fervent in spirit; serving the Lord. Paul strings three phrases together and the middle one governs the others. Fervent in spirit describes heat — sustained energy rather than occasional intensity. Lagging is the specific failure named, which is a gradual falling behind rather than a stop, and it is usually invisible until a good deal of ground has gone.",
      tip: "Lagging is a gradual falling behind rather than a stop, which is why it usually goes unnoticed until a considerable amount of ground has already been lost.",
      action: "Identify where you have quietly slowed down over the last month, and put in one deliberate hour there today.",
    },
    wp_20: {
      devotional: "One who is slack in his work is brother to him who is a master of destruction. Proverbs makes a startling comparison, equating neglect with active damage. The logic is that unmaintained things decay, so failing to do the work is not neutral. This is a hard verse for anyone who assumes that not doing harm is the same as not causing it.",
      tip: "Unmaintained things decay on their own, which is why Proverbs treats neglect as active rather than neutral and refuses to distinguish it from damage.",
      action: "Repair or maintain one thing today that you have been allowing to deteriorate quietly for months.",
    },
    wp_25: {
      devotional: "The appetite of the labouring man labours for him, for his mouth urges him on. Proverbs makes an honest observation about motivation: need drives work, and that is not treated as shameful. There is realism here about why people get up. The verse suggests that harnessing a genuine appetite is more sustainable than relying on abstract discipline, which tends to run out first.",
      tip: "Proverbs treats need as a legitimate engine for work, which means harnessing a real appetite is usually more sustainable than relying on abstract discipline alone.",
      action: "Connect one task you keep avoiding to something you actually want, and work on it for an hour today.",
    },
    wp_26: {
      devotional: "He who tills his land shall have plenty of bread, but he who chases fantasies is void of understanding. Proverbs contrasts tending what you already have with pursuing what you imagine. Tilling is unglamorous and repetitive. The verse does not condemn ambition, but it does identify a specific failure — being drawn to the imagined at the cost of the actual ground in front of you.",
      tip: "The contrast is between tending what you already have and pursuing what you imagine, which means the risk is being drawn away from the actual ground in front of you.",
      action: "Spend today on the unglamorous work of what you already have rather than planning something new.",
    },
    wp_05: {
      devotional: "Whatever your hand finds to do, do it with your might. Ecclesiastes removes the question of which task deserves your best. Whatever is deliberately unselective — the standard applies to the work that came to you rather than to the work you would have chosen. That is a demanding instruction precisely because most people reserve full effort for what they consider worthy of it.",
      tip: "The instruction is deliberately unselective, which means full effort belongs to the work that came to you rather than being reserved for work you judge worthy of it.",
      action: "Give your full effort today to the least interesting task on your list rather than saving it for later.",
    },
    ver_47: {
      devotional: "The sluggard will not plough by reason of the winter; therefore he shall beg in harvest. Proverbs describes a timing failure rather than an effort failure. The ploughing was unpleasant when it needed doing, and the consequence arrives much later, disconnected enough that it may not seem related. Hard work in this verse is largely about doing the right thing in the right season.",
      tip: "The consequence arrives much later and disconnected from the cause, which is why seasonal work gets skipped and why the skipping rarely feels costly at the time.",
      action: "Do the unpleasant preparatory task today whose consequences you would not feel for months.",
    },
  },

  // ── Teachable ─────────────────────────────────────────────────────────────
  Teachable: {
    p003: {
      devotional: "He who answers before he hears, that is folly and shame to him. Proverbs describes the closed loop of an unteachable person: the reply was ready before the information arrived. Teachability is not agreement, it is a delay long enough for something new to get in. The verse locates the fault in sequence rather than in attitude, which makes it fixable.",
      tip: "The fault is located in sequence rather than in attitude, which means teachability is fixable by delaying your reply long enough for new information to arrive.",
      action: "In your next disagreement today, restate the other person's point accurately before you answer it.",
    },
    ver_37: {
      devotional: "Whoever loves correction loves knowledge, but he who hates reproof is stupid. Proverbs is deliberately blunt, and the strong word is aimed at the reaction rather than the person's ability. Loving correction is an odd phrase because correction is unpleasant; what is being described is valuing the outcome enough to accept the process, which is learnable rather than innate.",
      tip: "Loving correction means valuing the outcome enough to accept an unpleasant process, which is a learnable response rather than a temperament some people happen to have.",
      action: "Thank someone today for a criticism they gave you, and act on one specific part of it before tonight.",
    },
    p051: {
      devotional: "The ear that listens to reproof lives, and will be at home among the wise. Proverbs promises belonging rather than merely improvement. At home among the wise describes company you gain access to by being correctable. That is an unusual currency — the entry requirement is not intelligence but a willingness to be told, which is available to anyone at any level of ability.",
      tip: "The entry requirement described is willingness to be told rather than intelligence, which means the company of wiser people is available at any level of ability.",
      action: "Ask someone more experienced than you what you are getting wrong, and take notes on their answer.",
    },
    p902: {
      devotional: "Instruct a wise man and he will be still wiser; teach a righteous man and he will increase in learning. Proverbs describes compounding. The people who gain most from instruction are the ones already receiving it well, which means teachability accelerates over time. It also means the gap between the teachable and the unteachable widens quietly, without either party doing anything dramatic.",
      tip: "Those who gain most from instruction are the ones already receiving it well, which means the gap between teachable and unteachable widens quietly over time.",
      action: "Ask for feedback today on something you already do well rather than only on something you struggle with.",
    },
    p001: {
      devotional: "The wise in heart accept commandments, but a chattering fool will fall. Proverbs contrasts accepting with chattering, and the second is the obstacle to the first. Talk fills the space instruction would occupy. Teachability requires a quantity of silence, and the verse implies the fall comes not from ignorance but from never having stopped talking long enough to receive anything.",
      tip: "Talk fills the space instruction would occupy, which is why teachability requires a quantity of silence rather than merely a willingness to be taught.",
      action: "Spend one conversation today asking questions only, without offering any opinion of your own.",
    },
    p010: {
      devotional: "The way of a fool is right in his own eyes, but he who is wise listens to counsel. Proverbs sets internal certainty against external input. The fool is not described as wrong about everything, only as satisfied with his own assessment. Teachability is the ongoing suspicion that your own eyes are not sufficient, held without collapsing into an inability to decide anything.",
      tip: "The fool is described as satisfied with his own assessment rather than as wrong about everything, which means teachability is a suspicion of sufficiency rather than of accuracy.",
      action: "Take a decision you consider settled and genuinely ask one person whether you have it right.",
    },
    p037: {
      devotional: "Where there is no wise guidance the nation falls, but in the multitude of counsellors there is victory. Proverbs scales the principle up to a whole people, which suggests it is structural rather than personal preference. Multiple counsellors are presented as a safeguard against a single failure of judgement, and the stakes named are as high as they get.",
      tip: "Multiple counsellors function as a safeguard against a single failure of judgement, which is why Proverbs applies the principle to nations and not only to individuals.",
      action: "Before your next significant decision, deliberately collect three opinions rather than one.",
    },
    p016: {
      devotional: "Where there is no counsel plans fail, but in a multitude of counsellors they are established. Proverbs states the same principle at the level of a plan. Established is the operative word — counsel does not merely improve a plan's quality, it makes it stand up. Teachability at the planning stage is cheaper than teachability after something has already failed.",
      tip: "Counsel makes a plan stand up rather than merely improving it, which means being teachable at the planning stage costs far less than learning after a failure.",
      action: "Show your current plan to someone likely to find a flaw in it, and ask them to look for one.",
    },
  },

  // ── Joyful ────────────────────────────────────────────────────────────────
  Joyful: {
    ver_41: {
      devotional: "The fruit of the Spirit is love, joy, peace, patience, kindness, goodness, faith. Paul calls this fruit, which is a growing image rather than a manufacturing one. Joy appears second in the list and is not presented as something to be worked up. Fruit is a by-product of a healthy plant, so the practical question this verse raises is about conditions rather than about effort.",
      tip: "Fruit is a by-product of a healthy plant rather than a thing manufactured, which means the useful question about joy is what conditions you are living in.",
      action: "Change one condition today that reliably drains you, rather than trying to feel better inside it.",
    },
    ver_42: {
      devotional: "Let your light shine before men, that they may see your good works. Jesus assumes light is meant to be visible, and joy is one of the more visible things a person carries. It affects other people whether or not you intend it to. That makes cheerfulness less private than it seems — a mood is something you bring into a room and set down there.",
      tip: "A mood is something you bring into a room and set down there, which means joy affects other people whether or not you intended it to be visible at all.",
      action: "Walk into one room today deliberately carrying warmth rather than whatever the last hour left you with.",
    },
    p052: {
      devotional: "The life of the body is a heart at peace, but envy rots the bones. Proverbs names a specific corrosive, and it is envy rather than hardship. That is worth sitting with: what most reliably destroys contentment is not what you lack but what you notice someone else having. Rot is slow and internal, which describes accurately how comparison does its damage.",
      tip: "What most reliably destroys contentment is not what you lack but what you notice someone else having, which is why Proverbs names envy rather than hardship.",
      action: "Identify one person you envy, and today do something that genuinely celebrates what they have.",
    },
    ver_10: {
      devotional: "Don't be conformed to this world, but be transformed by the renewing of your mind. Paul describes two forces — one that presses from outside and one that works from within. Joy is affected by both. What you are shaped by by default is rarely cheerful, and the alternative offered is not positive thinking but a slower reordering of how you interpret things.",
      tip: "What shapes you by default is rarely cheerful, which is why Paul offers a slow reordering of interpretation rather than a decision to think positively.",
      action: "Notice one thing you interpreted badly today, and deliberately consider a more generous reading of it.",
    },
    ver_34: {
      devotional: "Whatever you desire for men to do to you, you shall also do to them. Jesus gives a rule whose side effect is joy, though that is not its stated aim. Doing for others what you would want tends to produce a better day than being done for. The verse does not argue this; it simply prescribes an action, and the effect is discovered by people who try it.",
      tip: "The verse prescribes an action rather than arguing for a feeling, which is why the effect on your own mood is something discovered by doing it rather than believed first.",
      action: "Do for someone today the exact thing you have been quietly hoping someone would do for you.",
    },
    p043: {
      devotional: "The liberal soul shall be made fat, and he who waters shall be watered also himself. Proverbs describes a return that reaches the giver, and joy is one form that return takes. The verse does not specify what comes back or when. Read alongside ordinary experience, the most immediate thing generosity returns is usually a change in the giver's own mood.",
      tip: "The verse does not specify what comes back or when, which matters because the most immediate return on generosity is usually a change in the giver's own mood.",
      action: "Give something away today without telling anyone, and notice how you feel an hour afterwards.",
    },
    p3102: {
      devotional: "Charm is deceitful and beauty is vain, but one who fears Yahweh shall be praised. Proverbs is dismissing two things that produce a quick and unreliable kind of pleasure. What is offered instead is durable rather than immediate. Joy built on reverence outlasts joy built on how you are currently being received, which is the practical claim the verse makes.",
      tip: "Charm and beauty produce a quick and unreliable pleasure, which is why the verse points toward something durable rather than toward how you are currently being received.",
      action: "Spend twenty minutes today on something that will still matter in ten years rather than on how you appear.",
    },
    ver_45: {
      devotional: "God didn't give us a spirit of fear, but of power, love, and self-control. Paul is naming what fear displaces. Joy is not on his list, but it is difficult to hold alongside fear, and the verse implies fear is not the assigned condition. Reading it this way, recovering joy often begins by identifying the specific fear currently occupying the space.",
      tip: "Fear and joy are difficult to hold at once, which means recovering joy usually begins by identifying the specific fear currently occupying the space.",
      action: "Name the specific thing you are afraid of today, say it out loud, and then do one thing you enjoy.",
    },
  },

  // ── Peaceful ──────────────────────────────────────────────────────────────
  Peaceful: {
    p002: {
      devotional: "A gentle answer turns away wrath, but a harsh word stirs up anger. Proverbs describes two levers, and both are in your hands rather than the other person's. Turning away is a redirection: the wrath does not vanish, it loses its target. Peace here is not passive, it is an active de-escalation performed by choosing the register you answer in.",
      tip: "Both levers in this verse are in your hands rather than the other person's, which means the tone you answer in is doing measurable work on where the conflict goes next.",
      action: "Answer the most provoking message you receive today in a deliberately gentler register than it was written.",
    },
    p015: {
      devotional: "It is an honour for a man to keep aloof from strife, but every fool will be quarrelling. Proverbs assigns honour to withdrawal, which cuts against the instinct that stepping back looks weak. Keeping aloof is not avoidance of every difficulty; it is declining the quarrel specifically. The verse suggests most quarrels are optional, and that recognising which ones is a skill.",
      tip: "Most quarrels are optional and recognising which ones is the actual skill, which is why Proverbs assigns honour to stepping back rather than to winning.",
      action: "Identify one argument that is available to you today, and deliberately decline to have it at all.",
    },
    ver_20: {
      devotional: "If it is possible, as much as it is up to you, be at peace with all men. Paul adds two qualifications, and they are unusually honest. If it is possible admits that sometimes it is not. As much as it is up to you limits your responsibility to your own half. Peacefulness on these terms is doing your part fully while accepting that the outcome is not entirely yours.",
      tip: "Paul limits your responsibility to your own half of the relationship, which means peacefulness is doing your part fully rather than securing an outcome you cannot control.",
      action: "Do your whole half today in one strained relationship, and stop trying to control the other half.",
    },
    ver_36: {
      devotional: "Bearing with one another, and forgiving each other, if any man has a complaint against any. Paul assumes the complaints are legitimate — he does not say if you imagine you have a complaint. Bearing with is the ongoing work of tolerating what genuinely annoys you about someone. Peace in this verse costs something continuously rather than being settled once.",
      tip: "Paul assumes the complaints are legitimate rather than imagined, which means peace involves tolerating what genuinely annoys you rather than deciding it was never real.",
      action: "Choose one thing that genuinely irritates you about someone, and carry it today without raising it.",
    },
    p027: {
      devotional: "For lack of wood a fire goes out; without gossip, a quarrel dies down. Proverbs identifies the fuel rather than the flame. A conflict does not usually continue on its own energy — it continues because it keeps being discussed. That points to a specific and unglamorous form of peacemaking, which is simply not being one of the people supplying wood.",
      tip: "A conflict continues because it keeps being discussed rather than on its own energy, which means peacemaking is often just declining to supply any more fuel.",
      action: "Refuse today to pass on one piece of conflict-related information you would normally repeat.",
    },
    p035: {
      devotional: "He who covers an offence promotes love, but he who repeats a matter separates best friends. Proverbs describes an active choice with a slow consequence. Repeating a matter is rarely dramatic; it is a comment made in passing. Peace is built here by the accumulation of things you decided not to bring up again, and the verse frames covering as promotion rather than mere restraint.",
      tip: "Repeating a matter is rarely dramatic and is usually a comment made in passing, which is why the damage accumulates without any single moment seeming to cause it.",
      action: "Take one old grievance you still mention occasionally, and decide today to stop mentioning it entirely.",
    },
    p012: {
      devotional: "The discretion of a man makes him slow to anger, and it is his glory to overlook an offence. Proverbs pairs discretion with slowness, which suggests the delay is a judgement rather than a suppression. Overlooking is chosen, not failed to notice. That distinction matters for peace, because unnoticed offences return later while overlooked ones are genuinely finished.",
      tip: "Overlooking is chosen rather than failing to notice, which matters because unnoticed offences return later while genuinely overlooked ones are actually finished.",
      action: "Consciously overlook one offence today, naming it to yourself first so you know you are choosing it.",
    },
    p030: {
      devotional: "Whoever guards his mouth and his tongue keeps his soul from troubles. Proverbs connects speech to the speaker's own peace rather than to the hearer's. Guarding is a defensive posture, and what it protects is you. Much of the trouble a person carries was introduced by something they said, and the verse presents restraint as self-protection rather than as consideration for others.",
      tip: "The verse connects speech to the speaker's own peace, which means restraint is self-protection and not only consideration for whoever is listening.",
      action: "Leave one thing unsaid today that you would normally say, and notice what trouble it saves you.",
    },
  },

  // ── Content ───────────────────────────────────────────────────────────────
  Content: {
    p007: {
      devotional: "The rich rule over the poor, and the borrower is servant to the lender. Proverbs is describing a power relationship created by owing. Contentment has a practical dimension here: wanting more than you have often ends in an arrangement that costs you freedom. The verse does not moralise about debt, it simply names what debt does to a person's standing.",
      tip: "Wanting more than you have often ends in an arrangement that costs you freedom, which is why contentment has a practical dimension and not only a spiritual one.",
      action: "Decline one purchase today that you would have to borrow or stretch uncomfortably in order to make.",
    },
    p049: {
      devotional: "Don't weary yourself to be rich; in your wisdom, show restraint. Proverbs targets the weariness rather than the wealth. What is being questioned is the exhaustion involved in pursuit. Restraint is offered as the wise response, and it is a decision about effort rather than about possessions — you can be discontent while owning a great deal, and the tiredness is the symptom.",
      tip: "The verse targets the weariness rather than the wealth, which means the useful signal is how tired the pursuit is making you rather than how much you currently own.",
      action: "Identify one thing you are exhausting yourself to obtain, and take today off from pursuing it.",
    },
    ver_07: {
      devotional: "For where your treasure is, there your heart will be also. Jesus describes a link, and it runs from treasure to heart rather than the reverse. That is useful for contentment because it means dissatisfaction can be relocated by moving what you invest in. Where your resources go, your attachment follows, and attachment is what makes a thing feel like enough or not enough.",
      tip: "The link runs from treasure to heart rather than the reverse, which means dissatisfaction can be relocated by changing what you actually invest in.",
      action: "Move one regular expense today toward something you want to care about more than you currently do.",
    },
    p025: {
      devotional: "Wealth gained dishonestly dwindles away, but he who gathers by hand makes it grow. Proverbs contrasts two rates of accumulation, and the slower one lasts. Gathering by hand is unhurried and small. Contentment is built into that method — the person accumulating slowly has to be satisfied with a modest daily result, or they will not stay with it long enough for it to work.",
      tip: "Slow accumulation requires being satisfied with a modest daily result, which means contentment is a prerequisite for the method rather than a reward at the end of it.",
      action: "Do the small version of something today rather than waiting for the opportunity to do the large version.",
    },
    ver_23: {
      devotional: "Don't be anxious for tomorrow, for tomorrow will be anxious for itself. Jesus is not dismissing planning; he is addressing the emotional occupation of a day that has not arrived. Contentment is largely a question of which day you are living in. Anxiety about tomorrow removes you from a present that may be perfectly adequate, and the verse points out that tomorrow will still be there to attend to.",
      tip: "Anxiety about tomorrow removes you from a present that may be perfectly adequate, which is why contentment is largely a question of which day you are actually living in.",
      action: "Write down tomorrow's worry, put the paper away, and give your attention to today's actual work.",
    },
    p3001: {
      devotional: "Every word of God is flawless; he is a shield to those who take refuge in him. Proverbs offers security from a source that does not fluctuate. Discontent often traces back to insecurity rather than to genuine lack — the sense that you need more in order to be safe. A shield addresses the safety directly, which changes how much accumulating actually feels necessary.",
      tip: "Discontent often traces back to insecurity rather than genuine lack, which is why addressing where your safety comes from changes how much accumulating feels necessary.",
      action: "Name what you are trying to make yourself safe with, and spend ten minutes today praying about it instead.",
    },
    p801: {
      devotional: "Wisdom is better than rubies, and all the things that may be desired cannot be compared to it. Proverbs makes a ranking claim, placing something unownable above everything ownable. Contentment follows from getting this order right. If the most valuable thing available is not purchasable, then the pursuit of possessions is aimed at a lower category than the one you actually want.",
      tip: "If the most valuable thing available cannot be purchased, that means the pursuit of possessions is aimed at a lower category than the one you were actually after.",
      action: "Spend money or a full hour today on becoming wiser rather than on acquiring one more thing.",
    },
    ver_50: {
      devotional: "Rest in Yahweh, and wait patiently for him. Don't fret because of him who prospers in his way. The psalm addresses contentment at its usual point of failure — the sight of someone else doing better. Fretting is continuous low-grade agitation. Rest and wait are what the psalm offers instead, and both are stationary, which is the opposite of the striving that comparison provokes.",
      tip: "Comparison provokes striving, and the psalm offers stationary words instead, which means the response to someone else prospering is to stay put rather than to accelerate.",
      action: "Unfollow or mute one source today that reliably leaves you feeling behind everybody else you know.",
    },
  },

  // ── Focused ───────────────────────────────────────────────────────────────
  Focused: {
    wp_24: {
      devotional: "I am doing a great work, so that I can't come down. Nehemiah says this to people trying to draw him into a meeting away from the wall he is rebuilding. It is a refusal without hostility, and it is grounded in a clear sense of what he is currently for. Focus in this account is protected by knowing your work well enough to decline things without arguing about them.",
      tip: "Nehemiah refuses without hostility because he knows what he is currently for, which is why clarity about your work is what makes declining things possible without argument.",
      action: "Decline one legitimate request today with a plain sentence about what you are currently working on.",
    },
    wp_15: {
      devotional: "I press on toward the goal for the prize of the high calling of God in Christ Jesus. Paul names a single goal, which is what makes pressing on possible. Effort divided across several destinations does not accumulate. Focus here is not intensity but singularity, and the verse implies that knowing the one thing is prior to working hard at anything.",
      tip: "Effort divided across several destinations does not accumulate, which means focus is a matter of singularity rather than of intensity or hours worked.",
      action: "Name your one goal for this month, and cut one competing commitment out of your week today.",
    },
    wp_09: {
      devotional: "Which of you, desiring to build a tower, doesn't first sit down and count the cost, to see if he has enough to complete it? Jesus asks a rhetorical question about planning, and sitting down is the striking detail. Counting the cost requires a pause before the enthusiasm carries you into a start you cannot finish. Focus depends on finishing, and finishing depends on this arithmetic.",
      tip: "Counting the cost requires a deliberate pause before enthusiasm carries you into a start you cannot finish, which is why focus depends on arithmetic done beforehand.",
      action: "Sit down today and honestly cost the project you are about to begin, in hours and in money.",
    },
    ver_16: {
      devotional: "The plans of the diligent surely lead to profit, and everyone who is hasty surely rushes to poverty. Proverbs contrasts planned diligence with haste, not with laziness. Both people in this verse are moving. The difference is that one is moving according to something worked out beforehand, and the other is moving because moving feels productive.",
      tip: "Both people in the verse are moving, and the difference is that one is following something worked out beforehand while the other is moving because it feels productive.",
      action: "Write tomorrow's three priorities tonight, before the day starts making the decision for you.",
    },
    p044: {
      devotional: "Commit your deeds to Yahweh, and your plans shall be established. Proverbs describes a way of stabilising a plan that has nothing to do with tightening it. Committing is a release rather than a grip. For focus, this addresses a specific problem — the anxious over-management of a plan tends to scatter attention rather than concentrate it.",
      tip: "Anxious over-management of a plan scatters attention rather than concentrating it, which is why committing a plan is a stabilising move rather than a passive one.",
      action: "Hand your current project over in prayer this morning, then work on it without checking the outcome.",
    },
    p022: {
      devotional: "Keep your heart with all diligence, for out of it is the wellspring of life. Proverbs treats the interior as the source, and focus is downstream of it. A scattered inner life produces scattered work regardless of how the calendar is arranged. Guarding is described as requiring diligence, which implies it is ongoing rather than achieved once.",
      tip: "A scattered inner life produces scattered work regardless of how the calendar is arranged, which is why guarding the interior is upstream of any scheduling fix.",
      action: "Remove one recurring distraction from your environment today rather than trying harder to resist it.",
    },
    ver_17: {
      devotional: "So teach us to number our days, that we may gain a heart of wisdom. The psalm asks for an accurate sense of a limited quantity. Focus is what naturally follows from that: you cannot do everything, so something has to be chosen. Numbering is the arithmetic that makes the choosing feel necessary rather than merely advisable.",
      tip: "You cannot do everything, which means something has to be chosen, and the psalm's arithmetic is what makes that choosing feel necessary rather than merely advisable.",
      action: "Cross one thing off your list today permanently, on the grounds that you will never actually do it.",
    },
    p032: {
      devotional: "It isn't good to have zeal without knowledge, nor being hasty with one's feet and missing the way. Proverbs describes energy without direction, which is the specific failure focus prevents. Missing the way is the result — not stopping, not failing to try, but arriving somewhere unintended. Enthusiasm is not the problem; unexamined enthusiasm is.",
      tip: "Enthusiasm is not the problem but unexamined enthusiasm is, which is why the failure described here is arriving somewhere unintended rather than failing to move.",
      action: "Pause the thing you are most excited about today and check that it is still pointed where you wanted.",
    },
  },

  // ── Helpful ───────────────────────────────────────────────────────────────
  Helpful: {
    p031: {
      devotional: "Don't withhold good from those to whom it is due, when it is in the power of your hand to do it. Proverbs sets the threshold at ability rather than convenience. In the power of your hand is a narrow test and most people fail it not by refusing but by delaying. Helpfulness described this way is largely a matter of timing — the good was available and simply did not get delivered.",
      tip: "Most people fail this test by delaying rather than refusing, which means helpfulness is largely a matter of timing on things you had already decided to do.",
      action: "Deliver today the help you already agreed to give and have somehow still not actually given.",
    },
    ver_34: {
      devotional: "Whatever you desire for men to do to you, you shall also do to them. Jesus supplies the missing information most helpfulness lacks — what would actually be useful. People often help in the way that is easiest to give rather than in the way that is needed. This standard corrects that by anchoring the question in your own experience of needing something.",
      tip: "People often help in the way that is easiest to give rather than the way that is needed, which is why anchoring the question in your own experience corrects it.",
      action: "Ask one person today what would actually help, and then do that rather than what you assumed.",
    },
    ver_19: {
      devotional: "The liberal soul shall be made rich; he who waters shall be watered also himself. Proverbs uses irrigation imagery, and watering is unspectacular, repeated work that produces results elsewhere and later. Helpfulness has the same shape. The verse's promise is not immediate reciprocity but participation in a system where things circulate.",
      tip: "Watering is unspectacular repeated work that produces results elsewhere and later, which is why helpfulness rarely feels effective at the moment you are doing it.",
      action: "Do one small helpful thing today whose eventual effect you will never personally get to see.",
    },
    rel_25: {
      devotional: "Bear one another's burdens, and so fulfil the law of Christ. Paul uses bear, which implies weight transferred rather than advice offered. A burden borne is one you have taken some of onto yourself. That distinguishes real help from sympathy, and it explains why genuine helpfulness costs something and cannot be done at scale.",
      tip: "A burden borne is weight actually transferred rather than advice offered, which is why genuine help costs something and cannot be given to everyone at once.",
      action: "Take one concrete task off somebody else's list today, and then quietly complete it yourself.",
    },
    ver_46: {
      devotional: "Let us consider how to provoke one another to love and good works. Hebrews asks for forethought about how to help. Consider implies studying the person — what would move them, what they respond to. This is help that is designed rather than dispensed, and the verse assumes you know someone well enough to do it accurately.",
      tip: "Consider implies studying the person rather than dispensing a standard response, which means good help is designed for someone rather than offered generally.",
      action: "Think about what specifically motivates one person you know, and use that today to encourage them.",
    },
    wp_02: {
      devotional: "As each has received a gift, employ it in serving one another, as good managers of the grace of God in its various forms. Peter assumes everyone has received something and that it was given for other people's use. Managers is the operative word — what you have is being administered rather than owned. Helpfulness follows directly from that arrangement.",
      tip: "What you have is being administered rather than owned, which means the question is what your particular capability was given for rather than whether you feel like sharing it.",
      action: "Use your strongest skill today on something that chiefly benefits somebody other than yourself.",
    },
    ver_09: {
      devotional: "Two are better than one, because they have a good reward for their labour. Ecclesiastes makes a plain productivity argument. Helping is not framed as sacrifice here but as a better arrangement for both parties. That matters, because help offered as pure self-denial tends to be unsustainable, while help offered as sensible cooperation tends to last.",
      tip: "Help offered as pure self-denial tends to be unsustainable while help offered as sensible cooperation lasts, which is why Ecclesiastes argues from results.",
      action: "Pair up with someone today on a task that the two of you were each going to do separately.",
    },
    p036: {
      devotional: "A man of many companions may be ruined, but there is a friend who sticks closer than a brother. Proverbs distinguishes availability from proximity. Being helpful to many people in small ways is easier than being genuinely available to one. Sticking close is the harder and rarer thing, and the verse presents it as the one that actually holds.",
      tip: "Being helpful to many people in small ways is easier than being genuinely available to one, which is why sticking close is the rarer and more valuable form.",
      action: "Tell one person today that you are genuinely available to them this week, and mean it specifically.",
    },
  },

  // ── More Forgiving ────────────────────────────────────────────────────────
  "More Forgiving": {
    rel_36: {
      devotional: "Peter asks how often he should forgive, suggesting seven times, and Jesus answers seventy times seven. The number is not a quota to track but a refusal of quotas. Peter's question assumes forgiveness has a limit that can be reached and then legitimately withdrawn. The answer removes the accounting entirely, which is harder than any specific number would have been.",
      tip: "Peter's question assumes forgiveness has a limit that can be reached, which is why the answer removes the accounting entirely rather than simply raising the number.",
      action: "Stop counting one person's offences today, and treat the next one as though it were the first.",
    },
    rel_37: {
      devotional: "Whenever you stand praying, forgive, if you have anything against anyone. Jesus attaches forgiveness to prayer, which gives it a recurring trigger rather than leaving it to whenever you feel ready. If you have anything against anyone is deliberately broad. The instruction turns forgiveness into a regular practice tied to something you already do.",
      tip: "Attaching forgiveness to prayer gives it a recurring trigger rather than leaving it until you feel ready, which is why it becomes a practice rather than an event.",
      action: "Before you pray today, name one person you hold something against and deliberately let it go first.",
    },
    rel_38: {
      devotional: "Don't judge, and you won't be judged. Don't condemn, and you won't be condemned. Set free, and you will be set free. Jesus describes a reciprocal pattern, and the last clause is the one worth noticing. Setting someone free is presented as the route to your own freedom, which reframes forgiveness as something you do partly for your own sake.",
      tip: "Setting someone free is presented as the route to your own freedom, which is why forgiveness is partly something done for your own sake rather than purely for theirs.",
      action: "Release one person today from a private judgement you have been quietly holding them under.",
    },
    ver_36: {
      devotional: "Bearing with one another, and forgiving each other, if any man has a complaint against any. Paul pairs bearing with forgiving, which suggests they are different operations. Bearing is tolerating what is ongoing; forgiving is releasing what has happened. Most relationships need both, and confusing them leads to forgiving things that need addressing or enduring things that need releasing.",
      tip: "Bearing is tolerating what is ongoing and forgiving is releasing what has happened, which means confusing the two leads to enduring things that should have been released.",
      action: "Decide today whether one difficulty needs forgiving or bearing, and then do that specific thing.",
    },
    ver_49: {
      devotional: "Paul's instruction is to be kind to one another, tender hearted, forgiving each other. The order runs from disposition to action — tenderness makes forgiveness possible rather than following it. Hardness accumulates from unresolved small matters, and once it has set, forgiveness of a large matter becomes very difficult. The verse implies maintenance rather than crisis response.",
      tip: "Hardness accumulates from unresolved small matters, and once set it makes forgiving a large matter very difficult, which is why this is maintenance rather than crisis work.",
      action: "Clear one small resentment today before it has any time at all to harden into something larger.",
    },
    p035: {
      devotional: "He who covers an offence promotes love, but he who repeats a matter separates best friends. Proverbs treats forgiveness as partly a decision about speech. An offence you have forgiven but keep mentioning has not really been released. Covering is the practical test — whether the matter has stopped being available to you as material.",
      tip: "An offence you keep mentioning has not really been released, which is why your speech is the practical test of whether forgiveness has actually happened yet.",
      action: "Go a full day without once referring to a specific thing you say you have already forgiven.",
    },
    ver_24: {
      devotional: "The discretion of a man makes him slow to anger, and it is his glory to overlook an offence. Proverbs offers a route that stops short of full forgiveness because it never escalates into an offence being reckoned at all. Overlooking is cheaper than forgiving. For minor matters the verse suggests this is not avoidance but discretion, and it calls it a glory.",
      tip: "Overlooking is cheaper than forgiving because the offence is never reckoned in the first place, which is why Proverbs treats it as discretion rather than avoidance.",
      action: "Let one minor slight pass today without registering it as something requiring forgiveness at all.",
    },
    p015: {
      devotional: "It is an honour for a man to keep aloof from strife, but every fool will be quarrelling. Proverbs connects forgiveness to conflict avoidance in a specific way — much of what needs forgiving was generated by a quarrel that did not need to happen. Keeping aloof reduces the volume of material requiring forgiveness later, which is a preventative rather than a remedy.",
      tip: "Much of what needs forgiving was generated by a quarrel that did not need to happen, which is why stepping back functions as a preventative rather than as a remedy.",
      action: "Step out of one escalating exchange today before it produces something you will have to forgive.",
    },
  },

  // ── More Encouraging ──────────────────────────────────────────────────────
  "More Encouraging": {
    rel_34: {
      devotional: "Exhort one another, and build each other up, even as you also do. Paul uses construction language and adds that they are already doing it. Encouragement here is not a special intervention for people in crisis but a normal ongoing activity between people. Building up implies incremental work — nobody is constructed in a single conversation.",
      tip: "Nobody is built up in a single conversation, which means encouragement is incremental ordinary work rather than a special intervention reserved for a crisis.",
      action: "Say one specific encouraging thing today to somebody who does not obviously appear to need it.",
    },
    rel_35: {
      devotional: "Anxiety in a man's heart weighs it down, but a kind word makes it glad. Proverbs sets a very small input against a very large problem. The disproportion is the encouragement: you do not need to match the weight of someone's anxiety to lighten it. A word is presented as sufficient to change the state of a weighed-down heart.",
      tip: "You do not need to match the weight of someone's anxiety in order to lighten it, which is why a single word is presented as sufficient to change their state.",
      action: "Send one specific and warm message today to somebody you know is carrying something heavy.",
    },
    rel_30: {
      devotional: "Pleasant words are a honeycomb, sweet to the soul and health to the bones. Proverbs claims a physical effect, which is a striking thing to say about speech. Health to the bones suggests something structural rather than momentary. Encouragement on this account is not flattery producing a brief lift but nourishment producing durable strength.",
      tip: "Health to the bones suggests something structural rather than momentary, which is what distinguishes real encouragement from flattery that produces only a brief lift.",
      action: "Tell someone today something true about their character rather than about their recent performance.",
    },
    ver_46: {
      devotional: "Let us consider how to provoke one another to love and good works. Hebrews asks for deliberate thought about how to stir someone. Provoke is a strong verb and it implies encouragement that moves a person rather than merely comforting them. Considering how means the approach is tailored, because what stirs one person leaves another unmoved.",
      tip: "What stirs one person leaves another unmoved, which is why Hebrews asks you to consider how rather than simply to encourage whenever you get the opportunity.",
      action: "Work out what actually motivates one specific person, and appeal to that when you encourage them today.",
    },
    ver_31: {
      devotional: "Let no corrupt speech proceed out of your mouth, but only what is good for building others up. Paul frames encouragement as the positive replacement for careless speech rather than as an addition to it. The test is constructive effect. That is demanding in ordinary conversation, where most sentences are neither harmful nor building, and the verse leaves little room for the neutral middle.",
      tip: "Most sentences are neither harmful nor building, which is why Paul's constructive test is demanding in ordinary conversation rather than only in difficult ones.",
      action: "Replace one piece of idle commentary today with something that actually builds the person up.",
    },
    ver_19: {
      devotional: "The liberal soul shall be made rich; he who waters shall be watered also himself. Proverbs describes a return that comes back to the giver, and encouragement is one of the clearest examples. Encouraging someone genuinely tends to change your own outlook in the same moment, which is not the stated point of the verse but is consistent with the picture it draws.",
      tip: "Encouraging someone genuinely tends to change your own outlook in the same moment, which is consistent with the circulation the verse describes.",
      action: "Encourage someone today on a morning when you yourself feel discouraged, and notice the effect.",
    },
    p031: {
      devotional: "Don't withhold good from those to whom it is due, when it is in the power of your hand to do it. Proverbs treats withheld good as a debt. Encouragement is often owed in this sense — you noticed something admirable and did not say it. The verse suggests the noticing creates the obligation, and that silence is a form of keeping back what belongs elsewhere.",
      tip: "Noticing something admirable creates the obligation to say it, which means unspoken encouragement is a form of keeping back something that already belonged to someone else.",
      action: "Say out loud today one admiring thing you have often thought about someone and never told them.",
    },
    p048: {
      devotional: "A word fitly spoken is like apples of gold in settings of silver. Proverbs praises fitness — the right word at the right moment, not simply a good word at any moment. The image is of something crafted and placed. Encouragement described this way requires attention to timing and to the person, which is why the same sentence can land well or badly.",
      tip: "The verse praises fitness rather than positivity, which is why the same sentence can land well or badly depending entirely on timing and on who is hearing it.",
      action: "Wait for the right moment today to say the encouraging thing, rather than saying it at the first opportunity.",
    },
  },

  // ── Better Husband ────────────────────────────────────────────────────────
  //
  // The marital identities are the only place in the library where marriage
  // language belongs. Every other identity stays general on purpose.
  "Better Husband": {
    rel_01: {
      devotional: "Husbands, love your wives, even as Christ also loved the assembly and gave himself up for it. Paul sets the standard by an act of self-giving rather than by a feeling or a role. Gave himself up is the measure, and it is costly rather than ceremonial. The instruction is directional: it describes what you spend rather than what you are owed in return.",
      tip: "The measure Paul gives is what was spent rather than what was felt, which means the practical question is what this love is currently costing you.",
      action: "Give up one thing today that you genuinely wanted, so that she gets something she needed instead.",
    },
    rel_02: {
      devotional: "Husbands, love your wives, and don't be bitter against them. Paul adds a warning that assumes bitterness is the likely failure rather than open hostility. Bitterness accumulates quietly out of small unaddressed things and hardens without any decision being made. The instruction is preventative, and it implies the work is noticing resentment early rather than managing it late.",
      tip: "Bitterness accumulates quietly out of small unaddressed things and hardens without a decision being made, which is why noticing it early is the whole of the work.",
      action: "Name one small resentment you have been carrying, and deal with it today rather than storing it.",
    },
    rel_03: {
      devotional: "Live with your wives according to knowledge, giving honour to the woman. Peter asks for knowledge, which is an unusual requirement to attach to a relationship. It means studying a particular person rather than applying general principles about people. Honour is then given on the basis of what you have actually learned rather than on assumption.",
      tip: "Peter asks for knowledge of a particular person rather than general principles, which means paying attention is the requirement and not merely good intentions.",
      action: "Ask her one question today about something you have never actually asked her about before.",
    },
    rel_04: {
      devotional: "Each of you must love his own wife even as himself, and let the wife see that she respects her husband. Paul supplies a measure that is always available: how you treat yourself. You already know what consideration you extend to your own comfort, plans and feelings, so the standard requires no guessing about what would be adequate.",
      tip: "You already know what consideration you extend to your own comfort and plans, which means this standard requires no guessing about what would be adequate.",
      action: "Extend to her today exactly the same benefit of the doubt you automatically extend to yourself.",
    },
    rel_05: {
      devotional: "Therefore a man will leave his father and his mother, and will join with his wife, and they will be one flesh. Genesis describes leaving before joining, and the order carries weight. Something has to be released for the new bond to hold. One flesh is a unity claim rather than a sentiment, and it implies shared outcomes rather than parallel lives.",
      tip: "Genesis puts leaving before joining, which means something has to be genuinely released before the new bond has any room to hold, and the releasing is the part that gets skipped.",
      action: "Identify one loyalty that still quietly competes with your marriage, and deliberately reorder it today.",
    },
    rel_06: {
      devotional: "A worthy woman is the crown of her husband. Proverbs uses an image of visible honour that is worn rather than earned. A crown is displayed publicly. The verse suggests something about how a husband speaks of his wife when she is not present, since a crown that is hidden is not functioning as a crown at all.",
      tip: "A crown is worn publicly and a hidden one is not functioning as a crown, which is why how you speak of her when she is absent matters as much as how you speak to her.",
      action: "Say something admiring about her today in front of someone else, without her being there to hear it.",
    },
    ver_34: {
      devotional: "Whatever you desire for men to do to you, you shall also do to them. Jesus gives a general rule that applies with unusual force at close range. Marriage is where you are most likely to expect a standard you do not extend. The measure is your own wanting, which in a shared life is usually specific, immediate and easy to identify.",
      tip: "Marriage is where you are most likely to expect a standard you do not extend, which is why measuring by your own wanting is particularly clarifying at close range.",
      action: "Do the specific thing today that you have been quietly waiting for her to do for you first.",
    },
    ver_19: {
      devotional: "The liberal soul shall be made rich; he who waters shall be watered also himself. Proverbs uses the language of irrigation rather than exchange. Watering is repeated, unglamorous and rarely acknowledged in the moment. Applied to a shared life, it describes the ordinary daily investment that produces conditions rather than events.",
      tip: "Watering is repeated and rarely acknowledged in the moment, which is why the ordinary daily investment produces conditions over time rather than noticeable events.",
      action: "Do one unremarkable but genuinely useful thing for her today that nobody will think to thank you for.",
    },
  },

  // ── Better Wife ───────────────────────────────────────────────────────────
  "Better Wife": {
    rel_07: {
      devotional: "She opens her mouth with wisdom; faithful instruction is on her tongue. Proverbs describes speech as a settled characteristic rather than an occasional achievement. Faithful instruction suggests reliability over time — the same person saying true things consistently. What is praised here is not eloquence but a steady quality of what gets said.",
      tip: "What is praised here is reliability rather than eloquence, which means the standard is the steady quality of what gets said over months rather than any single conversation.",
      action: "Say one true and genuinely useful thing today that you have been softening or leaving unsaid.",
    },
    rel_08: {
      devotional: "Every wise woman builds her house, but the foolish one tears it down with her own hands. Proverbs sets building against tearing down and locates both in the same hands. That is the sharp part: the same person can do either. Building is described as ongoing construction, which implies most of it happens through accumulated ordinary decisions rather than large ones.",
      tip: "The same hands can build or tear down, which means the outcome is decided by accumulated ordinary decisions rather than by any single large one.",
      action: "Identify one habit of yours that quietly undermines your home, and choose differently about it today.",
    },
    rel_04: {
      devotional: "Let the wife see that she respects her husband. Paul names respect specifically, which is a different currency from affection and can be present or absent independently of it. Respect is largely communicated through how someone is spoken to and spoken about. The verse treats it as something deliberately shown rather than merely felt.",
      tip: "Respect is a different currency from affection and can be absent while affection remains, which is why Paul names it as something deliberately shown.",
      action: "Speak to him today in the tone you would naturally use for someone whose judgement you respect.",
    },
    rel_06: {
      devotional: "A worthy woman is the crown of her husband. Proverbs describes an effect on someone else rather than a quality held privately. A crown confers standing. The image suggests that character has public consequences within a marriage, and that one person's integrity noticeably changes how the other is regarded.",
      tip: "The image describes an effect on someone else rather than a private quality, which is why character in a marriage has consequences beyond the person holding it.",
      action: "Do one thing today that visibly raises his standing with other people rather than your own.",
    },
    rel_30: {
      devotional: "Pleasant words are a honeycomb, sweet to the soul and health to the bones. Proverbs claims a restorative effect from speech. Health to the bones implies something structural and slow rather than a momentary lift. In a long relationship, this suggests the cumulative register of ordinary conversation matters more than any individual exchange.",
      tip: "Health to the bones implies something slow and structural, which means the cumulative register of ordinary conversation matters more than any individual exchange.",
      action: "Make your ordinary conversation today warmer than usual, in the small unimportant exchanges.",
    },
    rel_34: {
      devotional: "Exhort one another, and build each other up, even as you also do. Paul describes mutual construction as an ongoing normal activity. Building up is incremental, and the phrase even as you also do acknowledges it is already happening. Applied to a shared life, encouragement is maintenance rather than intervention.",
      tip: "Building up is incremental and already happening, which means encouragement functions as maintenance rather than as an intervention reserved for hard weeks.",
      action: "Tell him today one specific thing he is doing well that you have noticed but not mentioned.",
    },
    ver_31: {
      devotional: "Let no corrupt speech proceed out of your mouth, but only what is good for building others up. Paul applies a construction test to language, and at close range that test gets used many times a day. Most speech in a shared home is ordinary and unconsidered, which is exactly where a standard has the most work to do.",
      tip: "Most speech at home is ordinary and unconsidered, which is precisely where a construction test has the most work to do and the most opportunities to apply.",
      action: "Catch one critical sentence today before you say it, and replace it with something genuinely useful.",
    },
    p3102: {
      devotional: "Charm is deceitful and beauty is vain, but one who fears Yahweh shall be praised. Proverbs dismisses two things that produce quick approval and names something durable instead. The contrast is between what secures attention now and what actually lasts, which is a useful ordering in a relationship measured in decades rather than moments.",
      tip: "The contrast is between what secures attention now and what actually lasts, which is a useful ordering for a relationship measured in decades rather than moments.",
      action: "Spend twenty minutes today on something that builds your character rather than your appearance.",
    },
  },

  // ── Better Father ─────────────────────────────────────────────────────────
  "Better Father": {
    rel_09: {
      devotional: "Fathers, don't provoke your children to wrath, but nurture them in the discipline and instruction of the Lord. Paul gives a prohibition and a replacement. Provoking is the named risk, which assumes a father has enough power to produce that reaction without intending to. Nurture is the alternative, and it is a growing word rather than a controlling one.",
      tip: "Paul assumes a father has enough power to provoke without intending to, which is why the instruction is to notice your effect rather than only your intentions.",
      action: "Ask yourself which one of your habits most provokes your child, and change that habit today.",
    },
    rel_10: {
      devotional: "Fathers, don't provoke your children, so that they won't be discouraged. Paul names the outcome he is guarding against, and it is discouragement rather than rebellion. That is a quieter failure and much harder to notice. A discouraged child often looks compliant, which means the warning concerns something that will not announce itself.",
      tip: "A discouraged child often looks compliant, which means the failure Paul warns about will not announce itself and has to be actively looked for.",
      action: "Look for signs your child has stopped trying at something, and encourage them there today.",
    },
    rel_11: {
      devotional: "These words shall be on your heart, and you shall teach them diligently to your children, and shall talk of them when you sit in your house and when you walk by the way. Deuteronomy locates instruction in ordinary movement rather than in set lessons. The list of occasions is deliberately mundane, which makes the teaching continuous and mostly informal.",
      tip: "The occasions listed are deliberately mundane, which means this kind of teaching is continuous and informal rather than delivered in scheduled lessons.",
      action: "Say one true thing about God to your child today during something ordinary, like a car journey.",
    },
    rel_12: {
      devotional: "Train up a child in the way he should go, and when he is old he will not depart from it. Proverbs describes a long horizon — the result is named at old age. Training is repetitive by nature. The verse is a proverb rather than a guarantee, and what it offers is a direction worth investing in rather than a mechanism that cannot fail.",
      tip: "The result is named at old age rather than soon, which means this kind of investment has to be made long before there is any evidence that it is working.",
      action: "Repeat today, without any irritation at all, the lesson your child has still not learned yet.",
    },
    rel_13: {
      devotional: "Children are a heritage of Yahweh; the fruit of the womb is his reward. The psalm frames children as entrusted rather than owned. Heritage implies something received and passed on. That framing changes the posture of fatherhood from producing an outcome to stewarding a person who was given rather than made.",
      tip: "The framing is entrusted rather than owned, which is why fatherhood is stewarding a person who was given rather than producing an outcome you designed.",
      action: "Spend twenty unhurried minutes with your child today with no agenda at all for improving them.",
    },
    rel_14: {
      devotional: "A righteous man walks in integrity; blessed are his children after him. Proverbs draws a line from a father's ordinary conduct to his children's benefit. Walks suggests continuous unremarkable behaviour rather than notable acts. The inheritance described is character-shaped rather than material, and it is transmitted by being observed.",
      tip: "The inheritance described is transmitted by being observed rather than taught, which is why ordinary unremarkable conduct is doing most of the work.",
      action: "Do the honest thing today in a situation where your child is able to actually watch you do it.",
    },
    rel_15: {
      devotional: "If anyone doesn't provide for his own, and especially his own household, he has denied the faith. Paul states this in unusually strong terms, which indicates how seriously provision is regarded. Provision is broader than money — it covers whatever a household actually needs, and the strength of the language sets it as a baseline rather than an achievement.",
      tip: "Provision is broader than money and covers whatever the household actually needs, which is why the strength of Paul's language sets it as a baseline rather than an achievement.",
      action: "Identify what your household actually needs from you this week, and supply one part of it today.",
    },
    rel_16: {
      devotional: "As for me and my house, we will serve Yahweh. Joshua speaks for a household and does so publicly, having just told the people to choose. The declaration is a decision made in advance rather than a response to circumstances. Fatherhood here includes settling a direction that others in the house can then rely on.",
      tip: "The declaration is a decision made in advance rather than a reaction, which means part of leading a household is settling a direction others can rely on.",
      action: "Say out loud to your family today what your household actually stands for, and then act like it.",
    },
  },

  // ── Better Mother ─────────────────────────────────────────────────────────
  "Better Mother": {
    rel_10: {
      devotional: "Fathers, don't provoke your children, so that they won't be discouraged. Paul addresses fathers directly, and that is the verse's own wording. Taking it as guidance for a mother is a broader application rather than a quotation, resting on the principle underneath it: a parent's authority can wear a child down without anyone intending it. Discouragement is the risk Paul names — not rebellion, but a child concluding that trying is not worth it.",
      tip: "Discouragement usually presents as cooperation rather than resistance, which is why a child concluding that trying is not worth it can go unnoticed for a long time.",
      action: "Praise your child today for their effort on something they have not yet managed to do well.",
    },
    rel_11: {
      devotional: "These words shall be on your heart, and you shall teach them diligently to your children, talking of them when you sit and when you walk. Deuteronomy places instruction inside daily routine rather than beside it. On your heart comes first — what is being transmitted has to be genuinely held before it can be talked about naturally in passing.",
      tip: "What is transmitted has to be genuinely held first, which is why the verse puts it on your heart before it asks you to talk about it in passing.",
      action: "Talk about something you actually believe today, in the middle of an ordinary task together.",
    },
    rel_13: {
      devotional: "Children are a heritage of Yahweh; the fruit of the womb is his reward. The psalm uses gift language for something that is also relentless daily work. Both are true at once. Holding the gift framing on a difficult day is not denial of the difficulty; it is a deliberate act of memory about what the difficulty is for.",
      tip: "The gift framing and the relentless work are both true at once, which means recalling the first on a hard day is an act of memory rather than a denial of the second.",
      action: "Write down one thing you are grateful for about your child on a day when they are difficult.",
    },
    rel_07: {
      devotional: "She opens her mouth with wisdom; faithful instruction is on her tongue. Proverbs describes a settled habit of speech. Faithful implies consistency over years rather than the right words in a crisis. For a mother, most instruction is delivered in small ordinary corrections, and the verse suggests their cumulative character is what forms someone.",
      tip: "Most instruction is delivered in small ordinary corrections, which means their cumulative character forms a person far more than any single important conversation.",
      action: "Give one correction today calmly and with a reason, rather than in the middle of frustration.",
    },
    rel_08: {
      devotional: "Every wise woman builds her house, but the foolish one tears it down with her own hands. Proverbs puts both outcomes within the same person's reach. Building a house here means more than managing it — it describes making a place where people can grow. The tearing down is described as done with her own hands, which insists on agency rather than circumstance.",
      tip: "Building a house means making a place where people can grow rather than merely managing it, which is why the verse insists on agency rather than circumstance.",
      action: "Change one thing about the atmosphere of your home today that is within your power to change.",
    },
    rel_12: {
      devotional: "Train up a child in the way he should go, and when he is old he will not depart from it. Proverbs describes training rather than telling, which implies repetition and practice. The horizon is long enough that no feedback arrives for years. That makes mothering largely an act of faith in a process whose results are not currently visible.",
      tip: "No feedback arrives for years, which means this is largely an act of faith in a process whose results stay invisible for the whole time you are doing the work.",
      action: "Practise one habit alongside your child today rather than simply telling them all about it.",
    },
    rel_35: {
      devotional: "Anxiety in a man's heart weighs it down, but a kind word makes it glad. Proverbs describes a very small remedy for a heavy condition. Children carry anxieties they cannot articulate, and the verse suggests the intervention that helps is often verbal, brief and warm rather than a solution to the underlying problem.",
      tip: "Children carry anxieties they cannot articulate, which means the help that lands is usually brief and warm rather than a solution to the underlying problem.",
      action: "Say one specific reassuring thing today to a child who seems worried, without solving anything.",
    },
    ver_33: {
      devotional: "Love is patient and is kind; love doesn't envy, doesn't brag, is not proud. Paul defines love largely by restraint, and patience comes first. In a household the demand for patience is continuous rather than occasional. Reading the list as a description of ordinary parenting makes it considerably more demanding than reading it as a wedding text.",
      tip: "The demand for patience at home is continuous rather than occasional, which is why Paul's list reads as far more demanding once it is taken as a description of parenting.",
      action: "Pick the moment when your patience usually fails today, and hold on for thirty seconds longer.",
    },
  },

  // ── Better Son ────────────────────────────────────────────────────────────
  "Better Son": {
    rel_17: {
      devotional: "Honour your father and your mother, that your days may be long in the land which Yahweh your God gives you. The commandment attaches a promise to honour, and it does not attach conditions to the parents. Honour is broader than obedience and outlasts childhood, which is why this remains an instruction for adults with ageing parents rather than only for children.",
      tip: "Honour is broader than obedience and outlasts childhood, which is why this remains an instruction for adults rather than something you grow out of at eighteen.",
      action: "Do one thing today that honours your parents in a way that genuinely costs you time or convenience.",
    },
    rel_18: {
      devotional: "Listen to your father who gave you life, and don't despise your mother when she is old. Proverbs looks forward to a stage when the relationship reverses and the parent becomes vulnerable. Despise is a strong word for what usually happens quietly through impatience. The verse anticipates that ageing parents become easy to dismiss, and forbids it in advance.",
      tip: "The verse anticipates that ageing parents become easy to dismiss through impatience rather than intention, which is why it forbids it in advance.",
      action: "Call or visit a parent today, and let the conversation run considerably longer than you had planned.",
    },
    rel_19: {
      devotional: "Listen to your father's instruction, and don't forsake your mother's teaching. Proverbs uses forsake, which implies abandoning something you already have rather than never receiving it. Much parental teaching is absorbed and then quietly dropped in adulthood. The verse treats that dropping as a loss rather than as independence.",
      tip: "Forsake implies abandoning something you already have, which is why the verse treats quietly dropping what you were taught as a loss rather than as independence.",
      action: "Identify one thing your parents taught you that you have quietly stopped doing, and do it again today.",
    },
    rel_20: {
      devotional: "Children, obey your parents in the Lord, for this is right. Paul gives a reason that is simply rightness rather than benefit. In the Lord is a qualifier, indicating this operates within a larger allegiance rather than being absolute. For an adult son the obedience of childhood becomes something closer to serious consideration of counsel.",
      tip: "In the Lord is a qualifier indicating this operates within a larger allegiance, which is why the adult form of it is serious consideration rather than compliance.",
      action: "Ask a parent's advice today on something that actually matters, and genuinely weigh it before deciding.",
    },
    rel_21: {
      devotional: "A wise son makes a father glad, but a foolish man despises his mother. Proverbs observes that a child's conduct lands on the parents emotionally, long after they can influence it. That is worth knowing: how you live is still affecting people who raised you. The verse presents this as an ordinary consequence rather than as a burden imposed.",
      tip: "How you live still affects the people who raised you long after they can influence it, which means your ordinary choices reach further than you tend to assume.",
      action: "Tell a parent today about something good you are doing that they would genuinely be glad to hear.",
    },
    rel_15: {
      devotional: "If anyone doesn't provide for his own, and especially his own household, he has denied the faith. Paul writes this in a passage concerning care for widows in a family, which makes it directly relevant to grown children. Provision flows upward as well as downward, and the strength of the language indicates this is treated as a basic obligation.",
      tip: "Paul writes this in a passage about caring for family members in need, which is why provision is understood to flow upward toward parents as well as downward.",
      action: "Check today what practical help a parent actually needs from you, and arrange one piece of it.",
    },
    ver_37: {
      devotional: "Whoever loves correction loves knowledge, but he who hates reproof is stupid. Proverbs is blunt, and correction from parents is often the hardest to receive because of the history attached to it. The verse makes no exception for that difficulty. Loving correction means valuing what it produces enough to tolerate who it comes from.",
      tip: "Correction from parents is hardest to receive because of the history attached, which is why loving it means valuing the outcome enough to tolerate the source.",
      action: "Receive one piece of parental criticism today without defending yourself, and consider it seriously.",
    },
    p051: {
      devotional: "The ear that listens to reproof lives, and will be at home among the wise. Proverbs promises belonging to the correctable. For a son, parents are usually the longest-standing source of unwelcome observation, and they frequently have information nobody else has. The verse suggests the willingness to hear it is what admits you to wiser company generally.",
      tip: "Parents frequently have information about you that nobody else has, which means dismissing their observations discards a source you cannot replace elsewhere.",
      action: "Ask a parent today what they think your biggest blind spot is, and write their answer down.",
    },
  },

  // ── Better Daughter ───────────────────────────────────────────────────────
  "Better Daughter": {
    rel_17: {
      devotional: "Honour your father and your mother, that your days may be long in the land which Yahweh your God gives you. The commandment is given without conditions attached to the parents' performance. Honour concerns how someone is treated and spoken of rather than whether their views are adopted, which makes it possible even where agreement is not.",
      tip: "Honour concerns how someone is treated and spoken of rather than whether their views are adopted, which is why it remains possible even where agreement is not.",
      action: "Speak about your parents today in a way you would be entirely content for them to overhear.",
    },
    rel_18: {
      devotional: "Listen to your father who gave you life, and don't despise your mother when she is old. Proverbs pairs listening with a warning about later years. The two are connected: a habit of listening built early is what makes patience possible when a parent becomes slower, more repetitive or more difficult to be around.",
      tip: "A habit of listening built early is what makes patience possible later, which is why the verse pairs listening now with the warning about a parent's old age.",
      action: "Listen to a parent today without interrupting, correcting them, or hurrying them along at all.",
    },
    rel_19: {
      devotional: "Listen to your father's instruction, and don't forsake your mother's teaching. Proverbs names both parents and both kinds of transmission — instruction given deliberately and teaching absorbed by example. The second is usually larger and less examined. Much of what a daughter carries was never formally taught to her at all.",
      tip: "Much of what you carry was absorbed by example rather than formally taught, which means examining what you learned unintentionally matters more than reviewing the lessons.",
      action: "Name one thing you learned from your mother without being taught it, and use it deliberately today.",
    },
    rel_20: {
      devotional: "Children, obey your parents in the Lord, for this is right. Paul appeals to rightness rather than to outcome. The phrase in the Lord sets the boundary — this is obedience within a larger loyalty rather than an unlimited one. For an adult daughter that boundary matters, and so does the honour that remains once obedience no longer applies.",
      tip: "The phrase in the Lord sets a boundary on this, which matters because honour remains owed long after the obedience of childhood has stopped applying.",
      action: "Honour a parent today in something specific, even in an area where you have chosen differently.",
    },
    rel_21: {
      devotional: "A wise son makes a father glad, but a foolish man despises his mother. Proverbs is describing the emotional reach of a grown child's choices. Parents remain affected by how their children live, without any power to change it. That is a quiet responsibility, and the verse names gladness rather than obligation as what is at stake.",
      tip: "Parents remain affected by how their children live without any power to change it, which is why this is a quiet responsibility rather than an obligation being enforced.",
      action: "Share one piece of good news with a parent today that you would normally not bother mentioning.",
    },
    ver_38: {
      devotional: "Humble yourselves therefore under the mighty hand of God, that he may exalt you in due time. Peter describes voluntary lowering with a promise attached to timing. Due time is not specified. In family relationships this is often the relevant instruction — taking a lower position now, without knowing when or whether the situation will change.",
      tip: "Due time is deliberately unspecified, which means the instruction is to take the lower position now without knowing when or whether the situation will change.",
      action: "Take the lower position today in one family disagreement rather than pressing your own case further.",
    },
    ver_21: {
      devotional: "He who answers before he hears, that is folly and shame to him. Proverbs describes a habit that is especially strong with family, where you believe you already know what will be said. Long history makes premature answering feel justified. The verse does not allow for that exception, and treats the assumption itself as the failure.",
      tip: "Long family history makes premature answering feel justified, which is precisely why the assumption that you already know what they will say is the failure.",
      action: "Let a family member finish an argument you have heard before, as though you were hearing it fresh.",
    },
    ver_33: {
      devotional: "Love is patient and is kind; love doesn't envy, doesn't brag, is not proud. Paul's list applies unusually sharply within families, where envy between siblings and pride about one's own choices both find easy footing. Patience heads the list, and family is generally where the longest history of provocation makes it hardest to sustain.",
      tip: "Family is where the longest history of provocation makes patience hardest to sustain, which is why the first item on Paul's list is also the most tested one at home.",
      action: "Respond patiently today to whichever family member most reliably manages to test your patience.",
    },
  },

  // ── Better Brother ────────────────────────────────────────────────────────
  "Better Brother": {
    rel_22: {
      devotional: "See how good and how pleasant it is for brothers to live together in unity. The psalm calls unity both good and pleasant, which are different claims — one moral, one experiential. Unity between siblings is not automatic and usually has to be chosen repeatedly. The psalm treats its presence as worth remarking on, which suggests it is not the default.",
      tip: "The psalm remarks on unity as notable, which means it is not the default state between siblings and has to be chosen repeatedly rather than simply assumed.",
      action: "Make one deliberate move toward unity today with whichever sibling you feel furthest from.",
    },
    rel_23: {
      devotional: "A brother offended is more difficult than a fortified city, and disputes are like the bars of a fortress. Proverbs describes sibling conflict as unusually hard to resolve, using military imagery for the difficulty. Shared history makes both the offence and the defences deeper. The verse is realistic rather than discouraging: it explains why this takes more than an ordinary apology.",
      tip: "Shared history makes both the offence and the defences deeper, which is why repairing a sibling relationship takes considerably more than an ordinary apology.",
      action: "Make the first move today toward a brother or sister you have a long-standing dispute with.",
    },
    rel_24: {
      devotional: "In love of the brothers be tenderly affectionate to one another; in honour preferring one another. Paul describes actively giving precedence. Between siblings this cuts against a long habit of comparison and ranking. Preferring one another means deliberately putting the other ahead in a relationship where keeping score began very early.",
      tip: "Between siblings the habit of comparison began very early, which is why deliberately preferring the other cuts against something long-established rather than merely new.",
      action: "Praise a sibling today for something you have quietly and privately felt competitive about.",
    },
    rel_25: {
      devotional: "Bear one another's burdens, and so fulfil the law of Christ. Paul asks for weight to be shared. Siblings often know each other's burdens more accurately than anyone else and are simultaneously the least likely to offer, because the relationship has its own history. Bearing means taking on part of the load rather than commenting on it.",
      tip: "Siblings often know each other's burdens most accurately and are least likely to offer help, which is why bearing means taking part of the load rather than commenting.",
      action: "Take on one practical burden for a sibling today without waiting to be asked to do it at all.",
    },
    ver_32: {
      devotional: "A friend loves at all times, and a brother is born for adversity. Proverbs assigns a specific function to siblinghood — it is what adversity is for. That reframes difficult seasons as the occasion the relationship exists to meet rather than an interruption to it. Born for suggests the role was there before the crisis arrived.",
      tip: "The verse assigns adversity as the occasion siblinghood exists to meet, which is why a hard season is the point of the relationship rather than a strain upon it.",
      action: "Contact the sibling currently going through the hardest time, and offer something concrete.",
    },
    p035: {
      devotional: "He who covers an offence promotes love, but he who repeats a matter separates best friends. Proverbs warns about repetition, and families keep unusually long records. Old stories get retold at gatherings, often affectionately, and still do damage. Covering an offence within a family means retiring material that has been in circulation for years.",
      tip: "Families keep unusually long records and retell old stories affectionately, which is why covering an offence often means retiring material that has circulated for years.",
      action: "Retire one old family story today that is funny to everybody except the person it is about.",
    },
    p036: {
      devotional: "A man of many companions may be ruined, but there is a friend who sticks closer than a brother. Proverbs uses the sibling bond as its benchmark for closeness, which is a high compliment to what the relationship can be. It also implies the bond is not automatic — being born a brother is the starting position rather than the achievement.",
      tip: "Being born a brother is the starting position rather than the achievement, which is why the verse uses the bond as a benchmark that has to be earned into.",
      action: "Do something today that makes you a closer brother than mere family membership would require.",
    },
    ver_20: {
      devotional: "If it is possible, as much as it is up to you, be at peace with all men. Paul's two qualifications matter especially with siblings, where one party may not be willing. As much as it is up to you defines your portion precisely. Peace here is a responsibility to discharge fully rather than a result you can guarantee.",
      tip: "Paul defines your portion precisely, which matters with a sibling who may not be willing, because it makes peace a responsibility to discharge rather than a result to secure.",
      action: "Do your entire half today in a sibling relationship that is strained, and then leave the rest.",
    },
  },

  // ── Better Sister ─────────────────────────────────────────────────────────
  "Better Sister": {
    rel_22: {
      devotional: "See how good and how pleasant it is for brothers to live together in unity. The psalm celebrates something that requires ongoing maintenance. Family unity is rarely achieved once and then held; it is repaired repeatedly. Calling it pleasant is worth noticing, because the work involved is not, and the psalm is pointing at the result rather than the process.",
      tip: "Family unity is repaired repeatedly rather than achieved once, which means the pleasantness the psalm describes is the result and not the work that produces it.",
      action: "Do one deliberate repair today in a sibling relationship rather than waiting for it to settle itself.",
    },
    rel_24: {
      devotional: "In love of the brothers be tenderly affectionate to one another; in honour preferring one another. Paul asks for warmth and for precedence together. Between sisters, comparison often runs along lines set in childhood and never revisited. Preferring one another interrupts that pattern by deliberately handing over ground that was previously contested.",
      tip: "Comparison between siblings often runs along lines set in childhood and never revisited, which is why deliberately handing over ground interrupts a very old pattern.",
      action: "Give a sibling credit today in the exact area you have always quietly competed with them over.",
    },
    rel_25: {
      devotional: "Bear one another's burdens, and so fulfil the law of Christ. Paul describes shared weight rather than sympathy at a distance. Sisters often carry a disproportionate share of family logistics and care. The instruction is mutual, which means it also licenses asking for help rather than only offering it.",
      tip: "The instruction is mutual, which means it licenses asking for help as much as offering it, and asking is usually the harder half for whoever carries the most.",
      action: "Ask a sibling today to take one thing off you that you have been carrying entirely on your own.",
    },
    rel_34: {
      devotional: "Exhort one another, and build each other up, even as you also do. Paul frames encouragement as reciprocal and ongoing. Between siblings, encouragement often stops in adulthood because the relationship settles into logistics. The verse describes something continuous, which suggests deliberately restarting it where it has quietly lapsed.",
      tip: "Sibling encouragement often stops in adulthood because the relationship settles into logistics, which means restarting it usually requires a deliberate decision.",
      action: "Send a sibling one message today that is purely encouraging and contains no logistics at all.",
    },
    ver_09: {
      devotional: "Two are better than one, because they have a good reward for their labour. Ecclesiastes makes a practical argument for partnership. Siblings share history, context and often responsibilities for parents, which makes them unusually well placed to work together. The verse suggests that acting jointly produces better outcomes than dividing the ground.",
      tip: "Siblings share history and context, which makes them unusually well placed to work together and means dividing responsibilities is often worse than sharing them.",
      action: "Coordinate with a sibling today on one family responsibility you have each handled separately.",
    },
    ver_46: {
      devotional: "Let us consider how to provoke one another to love and good works. Hebrews asks for deliberate thought about how to stir someone. Siblings usually know exactly what would motivate each other, which makes this instruction unusually actionable — and unusually easy to use badly, since the same knowledge can be used to needle rather than to stir.",
      tip: "Siblings usually know exactly what motivates each other, which is why this instruction is unusually actionable and equally easy to misuse for needling instead.",
      action: "Use what you know about a sibling today to stir them toward something good rather than to needle.",
    },
    rel_35: {
      devotional: "Anxiety in a man's heart weighs it down, but a kind word makes it glad. Proverbs offers a small intervention for a heavy state. Between siblings, a kind word carries additional weight because it comes from someone with a long view of who you are, and it lands differently for exactly that reason.",
      tip: "A kind word from a sibling carries extra weight because it comes from someone with a long view of who you are, which is why it lands differently from anyone else's.",
      action: "Tell a sibling today about one good thing you have watched them become over the last few years.",
    },
    ver_32: {
      devotional: "A friend loves at all times, and a brother is born for adversity. Proverbs describes a relationship built for difficulty. At all times covers the unremarkable stretches as well as the crises, and both are named. The verse implies availability maintained through ordinary seasons is what makes availability in a crisis possible at all.",
      tip: "Availability maintained through ordinary seasons is what makes availability in a crisis possible, which is why the verse names all times before it names adversity.",
      action: "Make contact with a sibling today for no reason at all, at a time when nothing at all is wrong.",
    },
  },

  // ── Better Friend ─────────────────────────────────────────────────────────
  "Better Friend": {
    rel_26: {
      devotional: "Greater love has no one than this, that someone lay down his life for his friends. Jesus sets the ceiling of friendship at total cost, and says it about the people he is speaking to. Most friendships are never asked for anything like that. What the standard does is establish a direction, and it makes smaller sacrifices look like the beginning of something rather than the whole of it.",
      tip: "The standard establishes a direction rather than a requirement, which means the smaller sacrifices you actually make are the beginning of something instead of the whole of it.",
      action: "Give up something you genuinely wanted today so that a friend gets something they needed instead.",
    },
    rel_27: {
      devotional: "Faithful are the wounds of a friend, although the kisses of an enemy are profuse. Proverbs contrasts painful honesty with pleasant flattery and calls the first faithful. A wound here is a truth that hurt. The verse assumes real friendship will occasionally involve saying something the other person does not want to hear, and treats avoiding it as the lesser loyalty.",
      tip: "The verse treats avoiding a hard truth as the lesser loyalty, which means friendship occasionally requires saying what the other person would rather not hear.",
      action: "Tell a friend today the true thing you have been avoiding because you knew it would be unwelcome.",
    },
    rel_28: {
      devotional: "Perfume and incense bring joy to the heart, and so does earnest counsel from a friend. Proverbs compares good advice to something pleasant rather than to something bitter, which is a different emphasis from the wounds of the previous verse. Earnest is the operative word — counsel given with evident care lands as a gift rather than as criticism.",
      tip: "Counsel given with evident care lands as a gift rather than as criticism, which is why earnestness changes how exactly the same advice is received.",
      action: "Give a friend one piece of genuine counsel today, and make your care for them obvious in it.",
    },
    p035: {
      devotional: "He who covers an offence promotes love, but he who repeats a matter separates best friends. Proverbs names the specific casualty: best friends. Close friendship generates more material for repetition because more is known. The verse points at how the closest relationships are ended, and it is rarely by a single betrayal.",
      tip: "Close friendship generates more material for repetition because more is known, which is why the closest relationships are usually ended gradually rather than by one betrayal.",
      action: "Decline today to repeat something a friend told you, even to someone who would find it harmless.",
    },
    ver_32: {
      devotional: "A friend loves at all times, and a brother is born for adversity. Proverbs sets the standard at all times, which includes the long stretches when nothing is happening. Friendship is often lost during those rather than during difficulty. The verse implies continuity is the actual test, and adversity merely reveals whether it was maintained.",
      tip: "Friendship is usually lost during uneventful stretches rather than during difficulty, which means continuity is the real test and adversity only reveals the result.",
      action: "Contact a friend today whom nothing is currently happening with, simply in order to stay in touch.",
    },
    ver_02: {
      devotional: "Iron sharpens iron, so a man sharpens his friend's countenance. Proverbs uses an image involving friction. Sharpening requires contact and resistance, which means a certain amount of disagreement is part of the function rather than a failure of it. The result is a keener edge on both parties, since both pieces of iron are altered.",
      tip: "Sharpening requires friction and alters both pieces, which means a certain amount of disagreement is part of the function of friendship rather than a failure of it.",
      action: "Have the disagreement with a friend today that you have been smoothing over to keep the peace.",
    },
    ver_46: {
      devotional: "Let us consider how to provoke one another to love and good works. Hebrews asks for deliberate thought about how to move someone. Friends are unusually well placed for this because they know what actually motivates each other. Consider implies the approach is designed rather than generic, which is what distinguishes it from generalised encouragement.",
      tip: "Friends know what actually motivates each other, which is why Hebrews asks for a designed approach rather than the generalised encouragement anyone could offer.",
      action: "Push a friend today toward the good thing that you know perfectly well they have been avoiding.",
    },
    p036: {
      devotional: "A man of many companions may be ruined, but there is a friend who sticks closer than a brother. Proverbs contrasts quantity with depth and treats quantity as a genuine risk. Sticking close is described as exceeding even a family bond, which sets a high bar. The verse implies choosing where to invest, since this kind of closeness cannot be given to many.",
      tip: "This kind of closeness cannot be given to many people at once, which means friendship requires deciding where to invest rather than spreading yourself evenly.",
      action: "Name the two friendships that are worth real investment, and give one of them proper time today.",
    },
  },

  // ── Better Communicator ───────────────────────────────────────────────────
  "Better Communicator": {
    rel_30: {
      devotional: "Pleasant words are a honeycomb, sweet to the soul and health to the bones. Proverbs claims two effects — immediate pleasure and structural benefit. Health to the bones is the surprising half, suggesting words do something durable rather than only momentary. Communication on this account has consequences that outlast the conversation.",
      tip: "Health to the bones suggests words do something durable rather than momentary, which means a conversation's effects outlast the conversation itself by a long way.",
      action: "Say something to someone today that they will still be carrying around with them next week.",
    },
    p048: {
      devotional: "A word fitly spoken is like apples of gold in settings of silver. Proverbs praises fit rather than content. The image is of something valuable placed in a setting that suits it, and both parts matter. Timing and framing are presented as constituting the value, which means a true statement delivered badly is not the same gift.",
      tip: "Timing and framing constitute the value here, which means a true statement delivered at the wrong moment is not the same gift as the same statement delivered well.",
      action: "Wait for the right moment today to say something important rather than saying it immediately.",
    },
    rel_32: {
      devotional: "Let your speech always be with grace, seasoned with salt, that you may know how you ought to answer each one. Paul requires two qualities at once and then individualises the standard. Each one means the same words are not appropriate for everybody. Good communication here involves knowing your audience well enough to adjust without becoming insincere.",
      tip: "Each one means the same words are not right for everybody, which is why communicating well requires knowing your audience well enough to adjust without becoming insincere.",
      action: "Adjust how you deliver one message today specifically for the person who will be receiving it.",
    },
    rel_33: {
      devotional: "A gentle tongue is a tree of life, but deceit in it crushes the spirit. Proverbs contrasts gentleness with deceit rather than with harshness, which is an unexpected pairing. It suggests the opposite of gentle speech is not blunt speech but dishonest speech. Crushing is a strong image for what dishonesty does to the person receiving it.",
      tip: "The verse contrasts gentleness with deceit rather than with bluntness, which means honest directness belongs on the gentle side of the line rather than opposite it.",
      action: "Say the direct and honest thing today, in the very gentlest words you are able to find for it.",
    },
    ver_31: {
      devotional: "Let no corrupt speech proceed out of your mouth, but only what is good for building others up. Paul replaces a prohibition with a positive standard. Only is a strong word — it leaves little room for speech that is merely harmless. The test is constructive effect, which most casual conversation would not survive if applied strictly.",
      tip: "Only is a strong word that leaves little room for speech that is merely harmless, which is why most casual conversation would not survive this test applied strictly.",
      action: "Audit one conversation today and count how much of what you said actually built anything at all.",
    },
    ver_26: {
      devotional: "In the multitude of words there is no lack of disobedience, but he who restrains his lips does wisely. Proverbs makes a volume argument: more words statistically produce more error. Restraint is presented as wisdom rather than as reticence. The insight is not that speech is dangerous but that quantity increases exposure regardless of intent.",
      tip: "More words statistically produce more error regardless of intent, which is why restraint is presented as wisdom rather than as shyness or reticence.",
      action: "Say noticeably less than you want to in one conversation today, and see what the silence produces.",
    },
    ver_06: {
      devotional: "A gentle answer turns away wrath, but a harsh word stirs up anger. Proverbs describes causation running from your tone to the other person's state. That places a good deal of a conflict's trajectory in the hands of whoever answers. The verse is unusually practical, describing an effect you can produce deliberately within a single sentence.",
      tip: "A good deal of a conflict's trajectory sits with whoever answers, which means the register you choose is doing more work than the content of what you say.",
      action: "Answer one heated message today in a register deliberately calmer than the one it arrived in.",
    },
    p046: {
      devotional: "Even a fool, when he keeps silent, is counted wise; when he shuts his lips, he is thought to be discerning. Proverbs is dryly observing that silence conceals. There is a genuine point beneath the wryness: speech reveals, and constant speech reveals everything including what was not thought through. Discernment and restraint look identical from outside.",
      tip: "Constant speech reveals everything including what was not thought through, which is why discernment and restraint are indistinguishable from the outside.",
      action: "Hold back one opinion today until you have had proper time to work out whether it is right.",
    },
  },

  // ── Productive ────────────────────────────────────────────────────────────
  Productive: {
    wp_21: {
      devotional: "One who works his land will have an abundance of food, but one who chases fantasies will have his fill of poverty. Proverbs contrasts working what you have with pursuing what you imagine. His land is specific — the ground already assigned to you. Productivity here begins with accepting the actual material in front of you rather than waiting for better material.",
      tip: "His land is the ground already assigned to you, which means productivity begins by accepting the material in front of you rather than waiting for better material.",
      action: "Work today on the project you already have rather than the one you keep imagining starting.",
    },
    wp_26: {
      devotional: "He who tills his land shall have plenty of bread, but he who chases fantasies is void of understanding. Proverbs adds a judgement about comprehension: chasing fantasies is not merely unproductive but reveals a failure to understand how results are produced. Tilling is repetitive and slow, and the verse presents that repetition as the actual mechanism.",
      tip: "Repetition is presented as the actual mechanism by which results are produced, which is why chasing something more exciting is treated as a failure of understanding.",
      action: "Do the same repetitive task today that produced your last real result, without varying it.",
    },
    wp_12: {
      devotional: "Be steadfast, immovable, always abounding in the Lord's work, because you know that your labour is not in vain in the Lord. Paul supplies a reason for persistence — the work is not wasted. Productivity sustained by that belief survives seasons without visible output, which is when most sustained effort actually stops.",
      tip: "Effort sustained by a belief about outcome survives seasons without visible output, which is exactly when most sustained effort actually stops.",
      action: "Continue today with the work that has produced no visible result at all for several weeks.",
    },
    ver_16: {
      devotional: "The plans of the diligent surely lead to profit, and everyone who is hasty surely rushes to poverty. Proverbs contrasts planned work with hurried work, and both involve effort. Haste is described as rushing, which conveys motion without direction. The verse suggests productivity is a function of planning quality rather than of speed.",
      tip: "Both people described are working, which means productivity is a function of planning quality rather than of speed or of the number of hours put in.",
      action: "Spend the first twenty minutes of today planning the work rather than starting it immediately.",
    },
    p039: {
      devotional: "In all hard work there is profit, but the talk of the lips leads only to poverty. Proverbs sets doing against discussing. All hard work is inclusive — the verse does not distinguish between kinds of labour, only between labour and talk about labour. Planning is useful, but the verse is pointing at the substitution of conversation for effort.",
      tip: "The verse points at the substitution of conversation for effort, which is a specific failure mode that feels productive while producing nothing at all.",
      action: "Replace one meeting or discussion today with a solid hour of actually doing the thing itself.",
    },
    p044: {
      devotional: "Commit your deeds to Yahweh, and your plans shall be established. Proverbs describes a way of stabilising work that involves releasing rather than gripping. Committing something means transferring responsibility for the outcome. That frees a considerable amount of energy usually spent on anxiety about results, and that energy is available for the work itself.",
      tip: "Committing something transfers responsibility for the outcome, which is why it frees the energy usually spent on anxiety about results and returns it to the work.",
      action: "Hand today's outcome over in prayer this morning, then work without checking on the results.",
    },
    wp_05: {
      devotional: "Whatever your hand finds to do, do it with your might. Ecclesiastes removes selectivity from the standard. Whatever is deliberately broad, and might is total rather than proportional. The instruction is uncomfortable because most people calibrate effort to how much a task appears to matter, and this verse refuses that calculation.",
      tip: "Most people calibrate effort to how much a task appears to matter, which is exactly the calculation this verse refuses by making the standard whatever your hand finds.",
      action: "Give your full effort today to a task that you privately consider to be beneath your attention.",
    },
    p038: {
      devotional: "The soul of the sluggard desires and has nothing, but the desire of the diligent shall be fully satisfied. Proverbs points out that both parties want the same thing. Desire is not the differentiator; it is present in both. What separates them is whether wanting was converted into working, which makes motivation a much less useful explanation than it appears.",
      tip: "Desire is present in both people described, which means motivation explains far less than it appears to and the differentiator is conversion into action.",
      action: "Take one thing you have wanted for months, and do the first concrete step toward it today.",
    },
  },

  // ── Prepared ──────────────────────────────────────────────────────────────
  Prepared: {
    wp_09: {
      devotional: "Which of you, desiring to build a tower, doesn't first sit down and count the cost, to see if he has enough to complete it? Jesus asks this rhetorically, assuming the answer is obvious. Sitting down is the detail worth noticing — preparation requires a deliberate stop. The concern is finishing rather than starting, which is where most unprepared efforts fail.",
      tip: "The concern in the question is finishing rather than starting, which is where unprepared efforts actually fail and why the counting has to happen beforehand.",
      action: "Cost out in full today the thing you were about to start, including what it needs to finish.",
    },
    wp_08: {
      devotional: "Know well the state of your flocks, and pay attention to your herds. Proverbs asks for current knowledge of what you are responsible for. Know well implies more than a general sense. Preparation depends on accurate information about your actual position, and most unpleasant surprises are things that could have been known earlier by looking.",
      tip: "Most unpleasant surprises could have been known earlier by looking, which is why preparation depends on accurate current information rather than on a general sense.",
      action: "Look properly today at the numbers or the details that you have been carefully avoiding checking.",
    },
    p017: {
      devotional: "A prudent man sees danger and hides himself, but the simple pass on and suffer for it. Proverbs describes two people encountering the same information. The danger was visible to both. What differs is the response — one acts on what was seen and the other continues. Preparation here is less about foresight than about acting on foresight you already have.",
      tip: "The danger was visible to both people described, which means preparation is less about foresight than about acting on the foresight you already have.",
      action: "Act today on one risk you have already identified and have so far been doing nothing about.",
    },
    p042: {
      devotional: "A prudent man sees danger and takes refuge, but the simple pass on and suffer for it. Proverbs repeats the observation with takes refuge rather than hides. Refuge implies a prepared place — somewhere to go that was arranged beforehand. That adds a dimension: prudence includes having built the shelter before the weather arrived.",
      tip: "Refuge implies a place arranged beforehand, which means prudence includes building the shelter well before the weather that will require it arrives.",
      action: "Build one buffer today, in savings or time or margin, well before you actually need to use it.",
    },
    p050: {
      devotional: "Prepare your work outside, and get your fields ready; afterwards, build your house. Proverbs prescribes a sequence in which capacity precedes comfort. The house is legitimate and simply comes second. Preparation described this way is largely about order, and the temptation it addresses is doing the enjoyable part before the enabling part.",
      tip: "The temptation addressed is doing the enjoyable part before the enabling part, which means preparation is largely a question of order rather than of effort.",
      action: "Do the enabling work today and postpone the enjoyable part of the project until it is done.",
    },
    ver_16: {
      devotional: "The plans of the diligent surely lead to profit, and everyone who is hasty surely rushes to poverty. Proverbs ties outcomes to planning. Diligent modifies plans here rather than effort, which is worth noticing: the diligence is applied to the thinking. Haste is not merely fast but unprepared, and the verse treats the two as inseparable.",
      tip: "The diligence in this verse is applied to the planning rather than to the effort, which is why haste is treated as an absence of preparation rather than as speed.",
      action: "Write out the full sequence of steps today before beginning the next stage of your project.",
    },
    p029: {
      devotional: "A simple man believes everything, but the prudent man carefully considers his ways. Proverbs sets careful consideration against uncritical acceptance. His ways is the object — the prudent man examines his own course rather than merely evaluating claims. Preparation involves regular review of the direction you are already travelling in.",
      tip: "The prudent man examines his own course rather than merely evaluating claims, which is why preparation involves regularly reviewing the direction you are already travelling.",
      action: "Review today whether the plan you are executing still matches the situation you are actually in.",
    },
    p037: {
      devotional: "Where there is no wise guidance the nation falls, but in the multitude of counsellors there is victory. Proverbs presents consultation as a form of preparation. Other people see the risks you cannot, which makes gathering counsel a way of extending your own foresight. The stakes named are national, which indicates the principle is structural rather than optional.",
      tip: "Other people see the risks you cannot, which means gathering counsel extends your own foresight rather than being merely a courtesy extended toward them.",
      action: "Ask two people today what could go wrong with your plan, and write down everything they say.",
    },
  },

  // ── Excellent ─────────────────────────────────────────────────────────────
  Excellent: {
    wp_06: {
      devotional: "Do you see a man skilled in his work? He will serve kings; he won't serve obscure men. Proverbs observes that skill opens doors, and it does so without moralising about ambition. The verse simply notes that competence gets noticed and relocated. Excellence in this account is a route rather than a virtue held for its own sake.",
      tip: "Competence gets noticed and relocated without needing to be advertised, which means the most reliable route upward is becoming genuinely good at the work.",
      action: "Spend a full hour today deliberately improving the single skill your work most depends upon.",
    },
    wp_07: {
      devotional: "Give diligence to present yourself approved by God, a workman who doesn't need to be ashamed. Paul makes the audience for good work explicit, and it is not the person paying for it. A workman who doesn't need to be ashamed describes work that survives inspection. Excellence here is defined by what you could stand behind rather than by what was accepted.",
      tip: "Excellence is defined by what you could stand behind rather than by what was accepted, which is a considerably higher bar than whether anyone complained.",
      action: "Redo today the piece of work you were quietly not proud of but which passed inspection anyway.",
    },
    wp_19: {
      devotional: "Whatever you do, in word or in deed, do all in the name of the Lord Jesus. Paul extends the standard to everything, including speech. Whatever removes the category of work that does not count. That is the demanding part, since most people maintain a private list of tasks they consider exempt from their own standards.",
      tip: "Whatever removes the category of work that does not count, which is demanding because most people keep a private list of tasks exempt from their own standards.",
      action: "Take a task you have quietly exempted from your own standards, and do it properly again today.",
    },
    wp_23: {
      devotional: "Establish the work of our hands for us; yes, establish the work of our hands. The psalm asks twice, which suggests the request matters. Establish means to make lasting. This is a prayer about durability rather than about success, and it acknowledges that whether work endures is not entirely within the worker's control.",
      tip: "The psalm asks for durability rather than success, and asks twice, which means it acknowledges that whether work endures is not entirely within the worker's control.",
      action: "Ask that today's work would last, then do it as though the lasting depended on the quality.",
    },
    wp_22: {
      devotional: "In all things showing yourself an example of good works; in your teaching showing integrity, seriousness, incorruptibility. Paul lists three qualities that concern character rather than output. Incorruptibility is the strongest: work that cannot be bought off. Excellence here includes the conditions under which the work was produced.",
      tip: "Paul lists qualities concerning character rather than output, which means excellence includes the conditions the work was produced under and not only the result.",
      action: "Refuse one shortcut today that absolutely nobody else would ever have noticed you were taking.",
    },
    ver_12: {
      devotional: "Whatever you do, work heartily, as for the Lord and not for men. Paul relocates the audience, which changes the standard in both directions. Work no one will praise still matters, and work that would impress people is not thereby adequate. Heartily concerns the manner as much as the result, which makes this about engagement rather than output alone.",
      tip: "Relocating the audience changes the standard in both directions, because unnoticed work still matters and impressive work is not thereby adequate.",
      action: "Do one piece of work today at full standard that nobody will ever see or comment upon at all.",
    },
    ver_48: {
      devotional: "Whether therefore you eat, or drink, or whatever you do, do all to the glory of God. Paul chooses the most ordinary examples available. That placement is the argument: if eating can be done to that end, no task is too small to be done well. Excellence becomes a question of attention rather than of the significance of the work.",
      tip: "If eating can be done to that end, no task is too small to be done well, which means excellence is a question of attention rather than of how significant the work is.",
      action: "Bring your full attention to the most trivial task on your list today rather than rushing it.",
    },
    p047: {
      devotional: "Even a child makes himself known by his doings, whether his work is pure and whether it is right. Proverbs notes that work communicates character without commentary. Pure and right are two separate tests — one about motive and one about execution. Excellence, measured this way, is visible to observers long before it is claimed by the worker.",
      tip: "Pure and right are two separate tests, one about motive and one about execution, which means work can be technically good and still fail half of the standard.",
      action: "Check one piece of your work today against both tests: was it done well, and done honestly.",
    },
  },

  // ── Good Steward ──────────────────────────────────────────────────────────
  "Good Steward": {
    wp_02: {
      devotional: "As each has received a gift, employ it in serving one another, as good managers of the grace of God in its various forms. Peter assumes everyone received something and that it was given for other people's benefit. Managers is the governing word — what you hold is administered rather than owned, which sets the terms for how it may be spent.",
      tip: "What you hold is administered rather than owned, which is why the question is what your capability was given for rather than whether you feel inclined to share it.",
      action: "Use one thing you are unusually good at today entirely for somebody else's benefit rather than your own."
    },
    wp_17: {
      devotional: "If you have not been faithful in the unrighteous mammon, who will commit to your trust the true riches? Jesus draws a line from how money is handled to what else can be entrusted to a person. Money is treated as the lesser thing and as the test for the greater, which makes financial habits a matter of character rather than of arithmetic.",
      tip: "Money is treated as the lesser thing and the test for the greater, which means financial habits are being read as evidence of character rather than of arithmetic.",
      action: "Handle one financial decision today exactly as you would if somebody you respected were reviewing it."
    },
    wp_08: {
      devotional: "Know well the state of your flocks, and pay attention to your herds. Proverbs asks for current, accurate knowledge of what is under your care. Know well excludes a vague impression. Stewardship begins with looking properly at what you actually have, which is a step people skip when they suspect the picture will be uncomfortable.",
      tip: "Know well excludes a vague impression, which matters because people skip looking properly at what they have precisely when they suspect the picture is uncomfortable.",
      action: "Check the real state of one thing you are responsible for today rather than relying on your impression."
    },
    wp_03: {
      devotional: "It is required of stewards that they be found faithful. Paul names the single requirement, and it is faithfulness rather than results. Found is passive, implying an inspection you do not schedule. Stewardship on these terms is about being consistent with what was entrusted rather than about producing an impressive outcome from it.",
      tip: "The requirement named is faithfulness rather than results, which means stewardship is measured by consistency with what was entrusted rather than by an impressive outcome.",
      action: "Do one thing today exactly as it was entrusted to you rather than as you would have preferred to do it."
    },
    ver_29: {
      devotional: "He who is faithful in a very little is faithful also in much. Jesus states a principle about scale that runs upward from small things. For stewardship this means the current amount is never too small to be the real test. Waiting for larger responsibility before becoming careful gets the sequence exactly backwards.",
      tip: "Waiting for larger responsibility before becoming careful gets the sequence backwards, which is why the amount currently in your hands is already the real test.",
      action: "Steward the smallest resource in your care today with the attention you would give a large one."
    },
    p007: {
      devotional: "The rich rule over the poor, and the borrower is servant to the lender. Proverbs describes an arrangement that transfers authority. Debt is not condemned outright, but its effect on standing is named plainly. Stewardship includes protecting your own capacity to decide, since borrowed money quietly hands some of that decision-making away.",
      tip: "Borrowed money quietly hands away some of your capacity to decide, which means protecting that capacity is itself an act of stewardship rather than mere caution.",
      action: "Take one concrete step today toward reducing an obligation that limits your freedom to choose."
    },
    p025: {
      devotional: "Wealth gained dishonestly dwindles away, but he who gathers by hand makes it grow. Proverbs contrasts two methods and two outcomes. Gathering by hand is slow and unspectacular. The verse claims durability for the slower method, which is a claim about how things actually last rather than about how quickly they can be acquired.",
      tip: "The verse claims durability for the slower method, which is a statement about how things last rather than about how quickly they can be acquired in the first place.",
      action: "Add one small honest amount today to something you are building slowly rather than seeking a shortcut."
    },
    ver_07: {
      devotional: "For where your treasure is, there your heart will be also. Jesus describes attachment following investment. For stewardship this is diagnostic: a look at where your resources actually go will tell you what you value, regardless of what you would say if asked. The direction runs from spending to caring rather than the reverse.",
      tip: "A look at where your resources actually go tells you what you value regardless of what you would say, which is why spending is a more honest account than intentions.",
      action: "Look at last month's spending today and name what it says you value, without defending the answer."
    },
  },

  // ── Servant Leader ────────────────────────────────────────────────────────
  "Servant Leader": {
    wp_04: {
      devotional: "Whoever wants to become great among you shall be your servant; whoever wants to become first shall be servant of all. Jesus does not forbid the ambition — he redirects the route. Greatness is left standing as a legitimate aim, and the path to it is inverted. That is a harder teaching than a prohibition would have been.",
      tip: "The ambition is redirected rather than forbidden, which is a harder teaching than a prohibition because it leaves the aim in place and reverses only the route.",
      action: "Take on the least visible task in your team today rather than the one that would be noticed."
    },
    wp_22: {
      devotional: "In all things showing yourself an example of good works; in your teaching showing integrity, seriousness, incorruptibility. Paul makes example the primary instrument of leadership and teaching secondary to it. The three qualities named all concern trustworthiness rather than ability, which suggests people follow reliability more than competence.",
      tip: "The qualities Paul names all concern trustworthiness rather than ability, which is why people tend to follow reliability more readily than they follow competence.",
      action: "Demonstrate today what you have been asking others to do, rather than explaining it to them again."
    },
    wp_16: {
      devotional: "Make it your ambition to lead a quiet life, to do your own business, and to work with your own hands. Paul attaches ambition to something deliberately unremarkable. Working with your own hands keeps a leader in contact with the actual work, which is where credibility comes from and where distance from it is usually first noticed.",
      tip: "Working with your own hands keeps a leader in contact with the actual work, which is where credibility comes from and where distance is first noticed by everyone else.",
      action: "Do a piece of the frontline work yourself today rather than only directing how it should be done."
    },
    wp_02: {
      devotional: "As each has received a gift, employ it in serving one another, as good managers of the grace of God in its various forms. Peter describes distributed capability — each has received something, and in various forms. Leadership on this account is largely a matter of deploying what other people were given rather than supplying everything yourself.",
      tip: "Capability is described as distributed across everyone, which means leading is largely about deploying what others were given rather than supplying everything yourself.",
      action: "Identify what one person on your team is genuinely gifted at, and give them that work today."
    },
    ver_15: {
      devotional: "Doing nothing through rivalry or through conceit, but in humility, each counting others better than himself. Paul rules out two motives that commonly drive leadership. Rivalry and conceit both produce energy and results, which is why they persist. Counting others better is the deliberate correction, and it happens internally before it shows.",
      tip: "Rivalry and conceit both produce energy and results, which is why they persist in leadership and why the correction has to be made internally before anything shows.",
      action: "Notice one decision you are making out of rivalry today, and make it differently on purpose."
    },
    p026: {
      devotional: "Let another man praise you, and not your own mouth; a stranger, and not your own lips. Proverbs restricts self-promotion without denying that the achievement may be real. For a leader this leaves a space that other people can fill, and the verse implies that space is more valuable left open than filled by the person themselves.",
      tip: "The space left by not promoting yourself is more valuable open than filled, which is why Proverbs restricts self-praise without disputing that the achievement was real.",
      action: "Let one accomplishment of yours go unmentioned today and name someone else's contribution instead."
    },
    ver_34: {
      devotional: "Whatever you desire for men to do to you, you shall also do to them. Jesus gives a standard that is especially demanding for anyone with authority, because a leader can require treatment they do not extend. The measure is your own wanting, which for a person in charge is usually well known and rarely applied downward.",
      tip: "A leader can require treatment they do not extend, which is why measuring by your own wanting is particularly demanding for anyone who holds authority over others.",
      action: "Treat one person you have authority over today exactly as you would want to be treated by them."
    },
    p3101: {
      devotional: "Open your mouth for the mute, in the cause of all who are left desolate. Judge righteously, and serve justice to the poor and needy. Proverbs directs authority outward toward those with none. Open your mouth is a public act. The instruction assumes influence exists and treats spending it on the powerless as its proper use.",
      tip: "The instruction assumes influence exists and treats spending it on the powerless as its proper use, which is why advocacy is a duty of leadership rather than an extra.",
      action: "Use your position today to raise a concern on behalf of someone who cannot raise it themselves."
    },
  },

  // ── Resilient ─────────────────────────────────────────────────────────────
  Resilient: {
    mnd_01: {
      devotional: "We are pressed on every side, yet not crushed; perplexed, yet not to despair; pursued, yet not forsaken; struck down, yet not destroyed. Paul does not deny any of the pressure. Each pair concedes the difficulty and then names a limit to it. Resilience here is not the absence of being struck down but the presence of a floor beneath it.",
      tip: "Each pair concedes the difficulty and then names a limit, which means resilience is not the absence of being struck down but the presence of a floor underneath it.",
      action: "Name the specific pressure you are under today, then name honestly what it has not managed to do."
    },
    mnd_02: {
      devotional: "We rejoice in our sufferings, knowing that suffering produces perseverance, and perseverance proven character, and proven character hope. Paul describes a sequence in which each stage produces the next. The rejoicing is grounded in knowing where the chain leads rather than in enjoying the first link, which is an important distinction.",
      tip: "The rejoicing is grounded in knowing where the chain leads rather than in enjoying the first link, which is why this is a claim about direction and not about feeling.",
      action: "Identify what the hardest thing in your life is currently producing in you, and write it down."
    },
    mnd_03: {
      devotional: "Micah says that when he falls he will arise, and that when he sits in darkness Yahweh will be a light to him. He writes it as a statement of intent from inside the fall rather than after it. The falling is assumed and so is the darkness. What is asserted is a pattern of getting up, spoken while still down, which is the harder time to say it.",
      tip: "The statement is made from inside the fall rather than after it, which is why deciding in advance how you will respond matters more than how you feel while down.",
      action: "Decide today, before the next setback arrives, exactly what your first move afterwards will be."
    },
    mnd_04: {
      devotional: "Blessed is the man who endures temptation, for when he has been approved, he will receive the crown of life. James pronounces the blessing on the one who is enduring, in the present tense, rather than only on the one who has finished. Approved describes someone who has stood a test and been found genuine. The crown belongs to a future the verse does not date, which is why this is written to be heard in the middle of a trial.",
      tip: "James pronounces the blessing on the one who is currently enduring rather than only on the one who has finished, which means it is written to be heard in the middle of a trial.",
      action: "Hold out today in the one area where you have been close to giving in, and tell someone you are doing it."
    },
    mnd_05: {
      devotional: "If you falter in the time of trouble, your strength is small. Proverbs is blunt, and the observation is diagnostic rather than condemning. Trouble reveals capacity that comfortable conditions never test. The verse implies strength is a real quantity that can be increased, which makes faltering information rather than a verdict.",
      tip: "Trouble reveals capacity that comfortable conditions never test, which is why faltering is information about where your strength currently sits rather than a verdict on you.",
      action: "Take on one difficult thing today that will genuinely stretch you rather than one you know you can do."
    },
    p024: {
      devotional: "A righteous man falls seven times and rises up again, but the wicked are overthrown by calamity. Proverbs builds the falling into the description. Seven is a fullness number rather than a count. What distinguishes the two figures is not their record but their response, which locates resilience in what happens after rather than before.",
      tip: "The falling is built into the description rather than treated as failure, which locates resilience in what happens after a fall rather than in avoiding one.",
      action: "Restart today the good habit you abandoned, without treating the gap as a reason not to begin again."
    },
    ver_05: {
      devotional: "Let us not be weary in doing good, for we will reap in due season if we don't give up. Paul names weariness rather than failure as the risk. Due season is unspecified, which is precisely what makes persistence hard — there is no date to hold out for. The condition attached is simply continuing rather than performing well.",
      tip: "Due season is unspecified, which is exactly what makes persistence difficult, because there is no date to hold out for and the only condition attached is continuing.",
      action: "Continue today with the good thing you have been doing without any visible return for months."
    },
    ver_39: {
      devotional: "Those who wait for Yahweh will renew their strength; they will mount up with wings like eagles. Isaiah attaches renewal to waiting rather than to effort, which inverts the usual approach to exhaustion. Waiting is active in the sense of continued expectation. The strength described arrives rather than being manufactured by pushing harder.",
      tip: "Renewal is attached to waiting rather than to effort, which inverts the usual response to exhaustion because the strength described arrives rather than being manufactured.",
      action: "Stop pushing on one exhausted area today, and give it a genuine rest before you return to it."
    },
  },

  // ── Self-Aware ────────────────────────────────────────────────────────────
  "Self-Aware": {
    mnd_06: {
      devotional: "Search me, God, and know my heart. Try me, and know my thoughts. See if there is any wicked way in me. The psalmist invites examination rather than conducting it alone. That is the striking part — self-knowledge is requested from outside the self, on the assumption that a person's own search of their own heart will not be thorough.",
      tip: "Self-knowledge is requested from outside the self, which means your own search of your own heart is assumed to be insufficient for finding what is actually there.",
      action: "Pray today asking to be shown one thing about yourself that you have not been willing to see."
    },
    mnd_07: {
      devotional: "The psalmist asks who can discern his own errors, and then asks to be forgiven for the hidden ones. He is admitting a category of fault that is invisible to the person committing it. Hidden here means hidden from himself. That is a humbling premise for self-awareness: the most significant blind spots are by definition the ones you cannot locate by looking harder.",
      tip: "The most significant blind spots are by definition the ones you cannot locate by looking harder, which is why other people are not optional for self-knowledge.",
      action: "Ask someone who knows you well what you consistently do that you yourself appear not to notice."
    },
    mnd_08: {
      devotional: "Let each man examine his own work, and then he will have reason to boast in himself, and not in someone else. Paul directs examination inward and away from comparison. Boasting in someone else means measuring by how you compare rather than by what you did. Self-awareness requires an absolute standard rather than a relative one.",
      tip: "Boasting in someone else means measuring by comparison rather than by what you actually did, which is why self-awareness requires an absolute standard instead of a relative one.",
      action: "Assess one piece of your work today on its own merits, without comparing it to anyone else's."
    },
    mnd_09: {
      devotional: "Let us search and try our ways, and turn again to Yahweh. Lamentations pairs examination with turning, which keeps self-awareness from becoming an end in itself. Searching without turning is introspection; the verse treats the looking as preparation for a change of direction rather than as the point of the exercise.",
      tip: "Searching without turning is merely introspection, which is why the verse treats examination as preparation for a change of direction rather than as the point itself.",
      action: "Take one thing you already know about yourself and change one behaviour because of it today."
    },
    mnd_10: {
      devotional: "He is like a man looking at his natural face in a mirror; for he sees himself, and goes away, and immediately forgets what kind of man he was. James describes accurate self-perception followed by immediate loss of it. The failure is not in the seeing but in the retention. Self-awareness that does not survive contact with the day is not much use.",
      tip: "The failure James describes is in the retention rather than in the seeing, which is why self-awareness that does not survive contact with the day is not much use.",
      action: "Write down one thing you noticed about yourself today and read it back before you go to bed."
    },
    p040: {
      devotional: "Every way of a man is right in his own eyes, but Yahweh weighs the hearts. Proverbs states the universality of self-justification. Everyone finds their own reasoning persuasive, which means the feeling of being right carries no evidential weight. The weighing described is external, and the verse offers it as the corrective.",
      tip: "Everyone finds their own reasoning persuasive, which means the feeling of being right carries no evidential weight at all and needs a check from outside.",
      action: "Take a position you are certain about today and genuinely look for the strongest case against it."
    },
    p033: {
      devotional: "One who trusts in himself is a fool, but one who walks in wisdom is kept safe. Proverbs targets self-trust rather than self-confidence. The distinction is whether your own judgement is the final authority. Self-awareness includes knowing which of your judgements have historically been unreliable, which requires keeping some record.",
      tip: "Self-awareness includes knowing which of your judgements have historically been unreliable, which is not possible without keeping some kind of record over time.",
      action: "Write down one prediction you made recently that proved wrong, and work out what you missed."
    },
    p022: {
      devotional: "Keep your heart with all diligence, for out of it is the wellspring of life. Proverbs identifies the interior as the source of everything downstream. Keeping requires knowing what is there, so self-awareness is a prerequisite for the guarding rather than a separate discipline. Diligence indicates this is ongoing rather than occasional.",
      tip: "Keeping requires knowing what is there, which is why self-awareness is a prerequisite for guarding your heart rather than a separate discipline running alongside it.",
      action: "Spend ten minutes today noticing what you have actually been feeling rather than pushing through it."
    },
  },

  // ── Adaptable ─────────────────────────────────────────────────────────────
  Adaptable: {
    mnd_11: {
      devotional: "I have learned in whatever state I am, to be content in it. I know how to be humbled, and I know also how to abound. Paul describes contentment as learned rather than innate, and he names both directions. Adapting downward and upward are both skills. The learning language indicates this came through experience rather than temperament.",
      tip: "Paul describes contentment as learned rather than innate and names both directions, which means adapting upward is a distinct skill from adapting downward.",
      action: "Practise today in the direction you find harder, whether that is having less or having more than usual."
    },
    mnd_12: {
      devotional: "You don't know what your life will be like tomorrow. For what is your life? You are a vapour, that appears for a little time and then vanishes away. James is addressing people making confident business plans. The correction is not against planning but against certainty. Adaptability follows from holding plans with an accurate sense of what you actually know.",
      tip: "The correction is against certainty rather than against planning, which means adaptability follows from holding plans with an accurate sense of what you actually know.",
      action: "Say your plan out loud today with the words if things go as expected attached to the front of it."
    },
    mnd_13: {
      devotional: "Isaiah records a promise to do a new thing that is springing out now, and to make a way in the wilderness. It describes something beginning that has not yet been recognised. The question don't you know it implies the new thing is already underway and being missed. Adaptability includes noticing what has started before it is obvious.",
      tip: "The question implies the new thing is already underway and being missed, which means adaptability includes noticing what has started before it becomes obvious to everyone.",
      action: "Look today for one change already underway around you that you have not properly acknowledged."
    },
    wp_11: {
      devotional: "A man's heart plans his course, but Yahweh directs his steps. Proverbs affirms planning and then relativises it. Both halves are held together rather than one cancelling the other. Adaptability lives exactly in that tension: making real plans while expecting the route to be adjusted, without treating the adjustment as failure.",
      tip: "Both halves are held together rather than one cancelling the other, which is why adaptability means making real plans while expecting the route to be adjusted.",
      action: "Make a proper plan today and write beside it the two points where you expect it to change."
    },
    ver_35: {
      devotional: "For everything there is a season, and a time for every purpose under heaven. Ecclesiastes describes appropriateness that shifts with circumstances. What is right in one season is wrong in another, and neither is a failure of principle. Adaptability is largely the skill of recognising which season you are currently in.",
      tip: "What is right in one season is wrong in another without either being a failure of principle, which means recognising your current season is the actual skill involved.",
      action: "Name the season you are actually in today, and stop doing one thing that belonged to the last one."
    },
    p017: {
      devotional: "A prudent man sees danger and hides himself, but the simple pass on and suffer for it. Proverbs describes changing course on the basis of what was seen. The prudent man adapts; the simple continues unchanged. Adaptability here is the willingness to abandon a direction once information arrives that makes it a bad direction.",
      tip: "The difference is a willingness to abandon a direction once information arrives, which means adaptability costs you the plan you were already committed to.",
      action: "Abandon today one course of action that new information has already shown you to be the wrong one."
    },
    p032: {
      devotional: "It isn't good to have zeal without knowledge, nor being hasty with one's feet and missing the way. Proverbs describes committed motion in an unexamined direction. Zeal makes adapting harder, because energy already invested creates reluctance to change. The verse names missing the way as the outcome, which is discovered late.",
      tip: "Energy already invested creates reluctance to change direction, which is why zeal makes adapting harder and why missing the way tends to be discovered late.",
      action: "Check today whether the thing you are most invested in is still pointed where you meant it to go."
    },
    p029: {
      devotional: "A simple man believes everything, but the prudent man carefully considers his ways. Proverbs commends ongoing review of your own course. Considering his ways is habitual rather than triggered by crisis. Adaptability built this way is gradual and unspectacular, consisting mostly of small corrections made before anything has gone badly wrong.",
      tip: "Considering your ways is habitual rather than triggered by crisis, which means adaptability consists mostly of small corrections made before anything has gone badly wrong.",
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
 * The devotional's opening sentence, used as the summary line on the recap.
 *
 * Every devotional is written thesis-first — the first sentence states what the
 * passage says and what it means for this identity, and the rest develops it.
 * So the takeaway is already written; extracting it beats authoring 424 second
 * versions that could drift out of agreement with the devotionals themselves.
 */
export function devotionalTakeaway(devotional?: string | null): string {
  const t = devotional?.trim();
  if (!t) return "";
  const first = t.split(/(?<=[.!?])\s+/)[0]?.trim() ?? "";
  return first || t;
}
