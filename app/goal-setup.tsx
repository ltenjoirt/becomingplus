import React, { useState } from "react";
import {
  View, Text, ScrollView, Pressable, TextInput,
  StyleSheet, KeyboardAvoidingView, Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useGoals, GoalType } from "../context/GoalsContext";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";

// ── Goal setup content ─────────────────────────────────────────────────────────

type GoalContent = {
  subtitle:    string;
  why:         string;
  coachNote:   string;
  steps:       string[];
  frequency:   string;
  reminder:    string;
  tracking:    string;
  partnerNote: string;
};

const GOAL_CONTENT: Record<string, GoalContent> = {
  // ── Connection ─────────────────────────────────────────────────────────────
  "Weekly Date Night": {
    subtitle:    "A dedicated evening to reconnect, just the two of you.",
    why:         "Couples who invest in intentional time together report stronger connection and communication. Even one protected evening a week can transform how connected you feel.",
    coachNote:   "Start simple. Pick one night, put it in both calendars, and protect it like a meeting. Consistency beats elaborate plans every time.",
    steps: [
      "Choose a recurring night (Friday or Saturday work best)",
      "Alternate who plans each week — takes pressure off one person",
      "Put your phones away for at least 2 hours",
      "Try something new every other week to keep it fresh",
      "End the night sharing one thing you appreciate about each other",
    ],
    frequency:   "Weekly",
    reminder:    "Friday at 5:00 PM",
    tracking:    "1 date night per week",
    partnerNote: "Both partners must protect this time — no work, no phones, no rescheduling for non-emergencies.",
  },
  "Phone-Free Dinner Time": {
    subtitle:    "Reclaim the dinner table as a space for real connection.",
    why:         "Phone use during meals measurably reduces feelings of connection. This simple daily habit creates space for real conversation that gets crowded out everywhere else.",
    coachNote:   "Start with just dinner — phones in another room or face-down in a basket. Even 20 distraction-free minutes every day adds up to something real.",
    steps: [
      "Set a phone basket or charging spot away from the table",
      "Open with one question: 'What was the best part of your day?'",
      "Take turns sharing one thing that's on your mind",
      "Try a weekly theme: gratitude, dreams, or what you're learning",
      "Celebrate 7-day streaks with something small",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 6:30 PM",
    tracking:    "Phone-free dinner every evening",
    partnerNote: "This works best when both partners commit equally — no exceptions for 'quick checks.'",
  },
  "Daily Appreciation Notes": {
    subtitle:    "One small message that makes your partner feel seen every day.",
    why:         "Expressing daily appreciation is one of the most powerful predictors of relationship satisfaction. It doesn't have to be long — two specific sentences create a lasting impact.",
    coachNote:   "Set a 9 AM reminder. Before your day starts, send one specific thing you appreciate. Specific beats generic every time — 'I noticed how patient you were this morning' lands differently than 'thanks for everything.'",
    steps: [
      "Set a morning reminder at a consistent time",
      "Be specific — name one thing you noticed or felt",
      "Alternate between text, voice message, and handwritten notes",
      "Reference something recent or meaningful to them",
      "Receive their messages fully — take a moment to let it in",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 9:00 AM",
    tracking:    "1 appreciation message per day",
    partnerNote: "Receive these graciously. Acknowledge what your partner shares — it encourages them to keep going.",
  },
  "Monthly Adventure Together": {
    subtitle:    "One shared experience each month that becomes a memory.",
    why:         "Novelty activates the same reward pathways as early dating. Couples who seek out new experiences together report higher relationship satisfaction and a stronger sense of excitement.",
    coachNote:   "Plan one adventure per month. It doesn't need to be expensive — a new trail, a cooking class, or a road trip to a town you've never visited all count.",
    steps: [
      "Take turns choosing the monthly adventure",
      "Block the date 2 weeks in advance so nothing conflicts",
      "Set a shared budget beforehand",
      "Take one photo to mark the memory",
      "Debrief afterward: what was your favorite moment?",
    ],
    frequency:   "Monthly",
    reminder:    "1st of every month",
    tracking:    "1 new adventure per month",
    partnerNote: "The partner who didn't plan the adventure should fully embrace the choice — even if it's outside your comfort zone.",
  },
  "Weekly Relationship Check-In": {
    subtitle:    "A simple weekly habit to help you stay connected.",
    why:         "Couples who check in regularly catch small tensions before they become big problems. A 15-minute weekly conversation can prevent weeks of disconnection.",
    coachNote:   "Start with one 15-minute check-in every Sunday evening. Sit down together, no distractions. Three honest questions is all you need to get started.",
    steps: [
      "Pick a consistent day and time (Sunday evenings work well)",
      "Ask each other 3 honest questions about the week",
      "Each share one win from the past 7 days",
      "Each share one thing you need support with",
      "End with appreciation, affirmation, or prayer",
    ],
    frequency:   "Weekly",
    reminder:    "Sunday at 7:00 PM",
    tracking:    "1 check-in per week",
    partnerNote: "This is a safe space — no judgment, no defensiveness. Listen to understand, not to respond.",
  },
  // ── Faith ──────────────────────────────────────────────────────────────────
  "Pray Together Daily": {
    subtitle:    "A daily moment of shared faith that anchors your relationship.",
    why:         "Couples who pray together report deeper intimacy, greater resilience through hardship, and a stronger sense of shared purpose. Prayer aligns your hearts in a way few other habits can.",
    coachNote:   "Start with just 2 minutes. Hold hands, take turns, keep it simple. Consistency over length — showing up daily matters far more than praying perfectly.",
    steps: [
      "Choose a consistent time — morning or before bed works best",
      "One person leads, the other closes with 'Amen'",
      "Pray for each other specifically by name",
      "Include one thing you're both grateful for",
      "Pray for your relationship and what you're believing for together",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 9:00 PM",
    tracking:    "Daily prayer together",
    partnerNote: "If faith comes more naturally to one partner, the other should still show up. Presence matters even when words feel hard.",
  },
  "Read Scripture Together": {
    subtitle:    "Ground your relationship in shared truth and reflection.",
    why:         "Reading scripture together creates a shared spiritual language and opens conversations about meaning, values, and what you believe about life and each other.",
    coachNote:   "Start with 3-5 verses per day. Read the passage, then ask: 'What stood out to you?' That one question carries the whole practice.",
    steps: [
      "Pick a reading plan or book of the Bible to go through together",
      "One person reads aloud while the other listens",
      "Share one thing that stood out or challenged you",
      "Pray briefly over what you read together",
      "Keep a shared journal of key verses and reflections",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 8:00 AM",
    tracking:    "Scripture reading every day",
    partnerNote: "Leave space for questions and honest doubts. This isn't a Bible study — it's time to seek together.",
  },
  "Couples Devotional": {
    subtitle:    "A structured daily practice built for two.",
    why:         "A devotional gives structure to your shared spiritual life. It provides a consistent entry point for conversations about faith, values, and your relationship with God.",
    coachNote:   "Choose a devotional designed for couples — one with questions for both of you. Spend 10-15 minutes, no more. Protect the habit over the length.",
    steps: [
      "Choose a couples devotional book or app together",
      "Set a consistent time — morning coffee or evening wind-down",
      "Read the devotional together (take turns reading aloud)",
      "Answer the reflection questions honestly",
      "Close with a one-sentence prayer from each of you",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 7:00 AM",
    tracking:    "Devotional every day",
    partnerNote: "Be honest in your answers — the vulnerability is the point. This isn't a performance.",
  },
  "Attend Church Weekly": {
    subtitle:    "A consistent place to worship, grow, and connect together.",
    why:         "Shared community and worship provides spiritual accountability, meaningful friendships, and a weekly rhythm that anchors everything else. Church attendance strengthens both individual faith and your relationship.",
    coachNote:   "Commit to the same service time every week. Arrive together. Sit together. If one partner finds it harder right now — show up anyway. Community grows over time, not overnight.",
    steps: [
      "Choose one service time that works consistently every week",
      "Arrive together — make it a ritual, not a chore",
      "Sit in the same general area each week",
      "Debrief over coffee or a meal afterward",
      "Find one thing to apply from the message each week",
    ],
    frequency:   "Weekly",
    reminder:    "Sunday at 8:30 AM",
    tracking:    "Church attendance every week",
    partnerNote: "If you're at different places in faith, focus on attending together — not on agreeing with everything you hear.",
  },
  "Gratitude Journal Together": {
    subtitle:    "End each day by naming what's good.",
    why:         "Shared gratitude rewires both partners toward appreciation and away from negativity. Research shows couples who express gratitude consistently experience higher satisfaction and resilience through hard seasons.",
    coachNote:   "Keep a shared notebook. Each evening, write three things you're grateful for — one must be about your partner specifically. Read them to each other before bed.",
    steps: [
      "Get a shared notebook or set up a shared note on your phones",
      "Each write 3 things you're grateful for",
      "One of the three must be something about your partner",
      "Read your entries to each other out loud",
      "Acknowledge what your partner shared — let it land",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 9:30 PM",
    tracking:    "Journal entry every evening",
    partnerNote: "Receive your partner's gratitude with full presence — not a quick 'thanks.' Let it actually land.",
  },
  // ── Fitness ────────────────────────────────────────────────────────────────
  "Daily Walk Together": {
    subtitle:    "Move your bodies and clear your minds — together.",
    why:         "Walking side-by-side naturally lowers defensiveness and makes difficult conversations easier. It's exercise and connection at the same time — a rare combination.",
    coachNote:   "Aim for 20-30 minutes. Leave your phones in your pockets or at home. Walk at a pace where you can talk comfortably.",
    steps: [
      "Set a consistent walk time — morning or after dinner",
      "Pick a route that takes about 25 minutes",
      "No phones while walking (or phones in pockets, silent)",
      "Use the walk to talk, or just enjoy the quiet together",
      "Celebrate 7-day and 30-day streaks with something meaningful",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 7:00 PM",
    tracking:    "1 walk per day together",
    partnerNote: "This counts even if it's just 15 minutes around the block. Showing up is what builds the habit.",
  },
  "Morning Stretch Routine": {
    subtitle:    "Start each day grounded and present — in your bodies together.",
    why:         "A shared morning routine creates a positive tone for the entire day. Stretching together reduces cortisol and creates a moment of presence before the demands of the day pull you apart.",
    coachNote:   "Start with 10 minutes. Find a YouTube routine you both like and do it 3x per week before going daily. Consistency comes before perfection.",
    steps: [
      "Choose a time: right after waking up, before checking phones",
      "Find a 10-minute stretch routine on YouTube together",
      "Set a shared alarm 15 minutes before your normal wake-up",
      "Do it in a common space — bedroom floor or living room",
      "Gradually increase to 15-20 minutes as the habit forms",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 6:30 AM",
    tracking:    "Morning stretch every day",
    partnerNote: "Give each other grace on tough mornings — missing once isn't failure. The goal is getting back to it, not perfection.",
  },
  "Run a 5K Together": {
    subtitle:    "Train for the same finish line — side by side.",
    why:         "Working toward a shared physical goal creates accountability, shared struggle (the good kind), and a real celebration when you cross the finish line together. It's a metaphor for the whole relationship.",
    coachNote:   "Find a 5K 8-10 weeks away and register today. Having a real race date makes the training feel real. Use the Couch to 5K method — it's designed for beginners.",
    steps: [
      "Find a local 5K and register together today",
      "Start a Couch to 5K training plan this week",
      "Schedule 3 training runs per week in your calendars",
      "Run at the slower partner's pace — you finish together",
      "Celebrate each week of training with something small",
    ],
    frequency:   "3x per week",
    reminder:    "Mon, Wed, Sat at 7:00 AM",
    tracking:    "3 training runs per week",
    partnerNote: "The faster runner supports the slower runner. You finish together, or not at all.",
  },
  "Weekend Bike Rides": {
    subtitle:    "Explore your world on two wheels together.",
    why:         "Bike rides combine exercise, adventure, and easy conversation. Exploring new places together creates shared memories and keeps the relationship fresh in a way that routine can't.",
    coachNote:   "Start with a flat, easy route under 10 miles. Pick a destination — a coffee shop, a park, a scenic viewpoint — so the ride has a purpose beyond the exercise.",
    steps: [
      "Get both bikes tuned up and ready this week",
      "Plan a route with a destination (coffee, views, or a trail)",
      "Ride at a pace where you can comfortably talk",
      "Set a Saturday morning time so it doesn't get bumped",
      "Try one new route or destination each month",
    ],
    frequency:   "Weekly",
    reminder:    "Saturday at 9:00 AM",
    tracking:    "1 bike ride per weekend",
    partnerNote: "The stronger cyclist sets the slower pace. This is a ride together — not a workout where one person is waiting.",
  },
  "Drink More Water Daily": {
    subtitle:    "A small habit that improves everything — hydrate together.",
    why:         "Dehydration affects mood, focus, and energy — all of which impact how we show up in our relationships. Making this a shared goal creates accountability that makes a boring habit stick.",
    coachNote:   "Get matching water bottles. Set an alarm to check in with each other at lunch: 'How much have you had?' The social accountability is what makes it work.",
    steps: [
      "Get dedicated water bottles for each of you",
      "Set a target: 8 glasses (64 oz) per day each",
      "Check in with each other at lunch on progress",
      "Track on a shared app, whiteboard, or tally system",
      "Celebrate a full week of hitting the target together",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 12:00 PM",
    tracking:    "64 oz of water per day",
    partnerNote: "Hold each other accountable gently — a quick reminder, not a lecture.",
  },
  // ── Finances ───────────────────────────────────────────────────────────────
  "Build an Emergency Fund": {
    subtitle:    "Build financial peace together — one week at a time.",
    why:         "Financial stress is one of the top causes of relationship strain. An emergency fund removes the constant anxiety of 'what if something goes wrong' and gives both partners genuine security.",
    coachNote:   "Start with a target of $1,000 — your starter emergency fund. Then build to 3-6 months of expenses. Automate the transfer on payday so you never have to decide — it just happens.",
    steps: [
      "Open a separate savings account labeled 'Emergency Fund'",
      "Calculate your monthly expenses to set your full target",
      "Set up automatic transfers on each payday",
      "Celebrate each $500 milestone together — make it real",
      "Agree on what counts as a real emergency before you need it",
    ],
    frequency:   "Ongoing (review monthly)",
    reminder:    "1st of every month",
    tracking:    "Monthly savings deposits",
    partnerNote: "Agree upfront on what qualifies as an emergency. This prevents disagreements when the fund actually needs to be used.",
  },
  "Vacation Savings Fund": {
    subtitle:    "Save toward a trip you'll both remember forever.",
    why:         "Saving for something specific — especially an experience you're both excited about — is one of the most motivating financial goals couples can share. It turns sacrifice into anticipation.",
    coachNote:   "Pick the destination first, then work backwards. 'We want $3,000 in 10 months — we need to save $300/month.' Make it concrete and the saving becomes automatic.",
    steps: [
      "Decide on the destination and rough budget together",
      "Open a dedicated vacation savings account",
      "Calculate the monthly savings amount needed",
      "Set up automatic transfers on payday",
      "Track progress with a visual goal tracker",
    ],
    frequency:   "Monthly deposits",
    reminder:    "1st of every month",
    tracking:    "Monthly savings toward goal",
    partnerNote: "Both partners should be equally excited about the destination — compromise before committing to save.",
  },
  "Monthly Budget Reviews": {
    subtitle:    "A monthly money date to stay financially aligned.",
    why:         "Couples who review finances together report fewer money arguments and greater financial progress. Monthly check-ins catch problems early and keep both partners fully informed and involved.",
    coachNote:   "Set a recurring 'money date' — same day, same time, every month. Keep it under 30 minutes. Cover three things: what came in, what went out, and next month's priority.",
    steps: [
      "Choose a consistent day (1st Saturday of the month works well)",
      "Pull up all accounts and spending data together",
      "Review last month's spending vs. your plan",
      "Identify one area to improve next month",
      "Set one shared financial priority for the coming month",
    ],
    frequency:   "Monthly",
    reminder:    "1st Saturday of every month",
    tracking:    "1 budget review per month",
    partnerNote: "No blame, no judgment. This is a team meeting — you're on the same side trying to solve the same problem.",
  },
  "House Down Payment Fund": {
    subtitle:    "Build toward the home you'll share together.",
    why:         "Saving for a home is one of the most significant goals a couple can work toward together. It requires alignment, sacrifice, and shared vision — and the result changes your life.",
    coachNote:   "Start by calculating your target: 10-20% of the home price you're aiming for. Then reverse-engineer your monthly savings. Use a high-yield savings account to let the money grow while you save.",
    steps: [
      "Research home prices in your target area and set a price range",
      "Calculate your down payment target (10-20% of target price)",
      "Open a high-yield savings account labeled 'House Fund'",
      "Set up automatic monthly transfers",
      "Review progress quarterly and adjust as incomes change",
    ],
    frequency:   "Monthly deposits",
    reminder:    "1st of every month",
    tracking:    "Monthly savings toward down payment",
    partnerNote: "Align on neighborhood, timeline, and home size before committing to save. Misalignment here creates conflict later.",
  },
  "Pay Off Debt Together": {
    subtitle:    "Attack your debt as a team — faster and stronger.",
    why:         "Debt creates stress that bleeds into the relationship. Paying it off as a team removes a hidden weight from your partnership and frees up money for the things you actually want to do.",
    coachNote:   "Use the avalanche method (highest interest first) or the snowball method (smallest balance first for momentum). Pick one and start. Celebrate every payoff together — make it a real moment.",
    steps: [
      "List every debt: balance, interest rate, minimum payment",
      "Pick a strategy together: avalanche or snowball",
      "Set a monthly extra payment amount above your minimums",
      "Celebrate each debt paid off — make it a real celebration",
      "Redirect paid-off minimums to the next debt automatically",
    ],
    frequency:   "Monthly review",
    reminder:    "1st of every month",
    tracking:    "Monthly debt payments + review",
    partnerNote: "Both partners must have full visibility into all debts — no financial secrets. This is about trust as much as it is about math.",
  },
  // ── Household ──────────────────────────────────────────────────────────────
  "Cook Dinner Together 3x/Week": {
    subtitle:    "Turn a daily chore into quality time.",
    why:         "Cooking together reduces the 'who's doing what?' tension, makes meals healthier and cheaper, and transforms an ordinary task into connection time. Three nights a week is the sweet spot.",
    coachNote:   "Assign roles: one person preps, the other cooks. Put on music. Pour a drink. Make the kitchen a place you actually want to be rather than a task to get through.",
    steps: [
      "Agree on which 3 nights per week you'll cook together",
      "Plan the week's meals on Sunday so groceries are ready",
      "Assign kitchen roles: prep, cook, or clean",
      "Put on music and treat it as time together, not a chore",
      "Try one new recipe every other week to keep it interesting",
    ],
    frequency:   "3x per week",
    reminder:    "Mon, Wed, Fri at 5:30 PM",
    tracking:    "3 home-cooked dinners per week together",
    partnerNote: "The partner who didn't plan the meal should still show up in the kitchen — even just to keep company.",
  },
  "Sunday Cleaning Routine": {
    subtitle:    "Start every week in a clean space you both created together.",
    why:         "A clean home reduces ambient stress and prevents the resentment that builds when one person carries the cleaning load alone. Sharing the work changes the dynamic.",
    coachNote:   "Set a 90-minute Sunday cleaning block. Divide zones: one takes bathrooms and floors, the other takes kitchen and living areas. Put on a playlist you both like.",
    steps: [
      "Set Sunday afternoon as your cleaning time (2-4 PM works well)",
      "Divide the home into zones and assign each partner their zones",
      "Make a shared checklist so nothing gets forgotten",
      "Put on music or a podcast you both enjoy",
      "Finish with something you both enjoy — coffee, a show, a walk",
    ],
    frequency:   "Weekly",
    reminder:    "Sunday at 2:00 PM",
    tracking:    "1 full clean per week",
    partnerNote: "Agree in advance on what 'clean enough' means. The goal is a shared standard, not a perfect result.",
  },
  "Start a Home Garden": {
    subtitle:    "Grow something together — from seed to table.",
    why:         "Gardening builds patience, shared responsibility, and the deep satisfaction of creating something living. Eating what you grew together is one of the most grounding experiences a couple can share.",
    coachNote:   "Start small — a 4x4 raised bed or a few containers on the patio. Pick 3-4 plants you both love to eat. Don't overthink it; the learning is part of the fun.",
    steps: [
      "Decide on the space: raised bed, containers, or in-ground",
      "Choose 3-4 plants to grow together (start with easy ones)",
      "Prepare the soil and plant together in the right season",
      "Split responsibilities: one waters, one weeds",
      "Cook and eat your first harvest together — make it a celebration",
    ],
    frequency:   "Weekly care",
    reminder:    "Every Saturday morning",
    tracking:    "Weekly garden maintenance",
    partnerNote: "This is a living thing that requires both of you to show up. Plan for travel and busy seasons in advance.",
  },
  "Declutter One Room/Month": {
    subtitle:    "Create a home you both love — one room at a time.",
    why:         "Clutter creates low-grade stress and conflict about space. Tackling it together one room per month is manageable, motivating, and builds a shared standard for your home.",
    coachNote:   "Start with the easiest room — not the garage. Spend 2-3 hours together. Three piles: keep, donate, trash. Each partner has final say over their own things.",
    steps: [
      "Choose which room you'll tackle each month",
      "Set a 3-hour block on a weekend morning",
      "Three piles: keep, donate, trash — no maybe pile",
      "Each partner has final say over their own belongings",
      "Drop donations off the same day — don't let the pile sit",
    ],
    frequency:   "Monthly",
    reminder:    "1st Saturday of every month",
    tracking:    "1 room decluttered per month",
    partnerNote: "Give each other grace over things that are hard to let go. Don't use this as a chance to pressure your partner.",
  },
  "Weekly Meal Planning": {
    subtitle:    "Less stress, healthier meals, fewer wasted groceries.",
    why:         "Meal planning together saves money, eliminates the 'what's for dinner?' stress, and ensures both partners are actually eating well. It's a logistics habit with a real relationship payoff.",
    coachNote:   "Keep it simple: Sunday, 20 minutes, plan the dinners for the week. Write it on a whiteboard or shared note. Make the grocery list together while you're at it.",
    steps: [
      "Set Sunday as meal planning day (20 minutes only)",
      "Each partner suggests 2-3 meals for the upcoming week",
      "Create a grocery list together from the plan",
      "Assign who cooks which nights",
      "Review what worked and what to change each Sunday",
    ],
    frequency:   "Weekly",
    reminder:    "Sunday at 10:00 AM",
    tracking:    "1 meal plan per week",
    partnerNote: "Both partners should have input on the meals — it's harder to stay on plan when you didn't choose the food.",
  },
  // ── Family ─────────────────────────────────────────────────────────────────
  "Weekly Family Game Night": {
    subtitle:    "Laughter, competition, and memory-making every week.",
    why:         "Family game nights build bonds that last. Children who play games regularly with their parents develop stronger communication skills and feel more connected. And playfulness keeps the couple healthy too.",
    coachNote:   "Pick a night, rotate who chooses the game, and protect it. Let the kids make popcorn or set up the table — give them a role in the ritual.",
    steps: [
      "Choose a consistent night (Friday works well for most families)",
      "Rotate who picks the game each week",
      "Set a start time and stick to it",
      "Everyone puts phones away for the full game",
      "Let the winner pick next week's game or the evening snack",
    ],
    frequency:   "Weekly",
    reminder:    "Friday at 7:00 PM",
    tracking:    "1 family game night per week",
    partnerNote: "Be fully present — no half-watching a show or answering texts. Your kids notice when you're actually there.",
  },
  "Monthly Family Photos": {
    subtitle:    "Document your family story — one frame at a time.",
    why:         "Photos are how families remember who they were. Monthly family photos create a visual timeline of your life together that your children will treasure for decades.",
    coachNote:   "Don't wait for special occasions. A candid selfie on the couch, a moment during a walk, or a silly face at the kitchen table captures real life better than any studio photo.",
    steps: [
      "Set the 1st of every month as family photo day",
      "Take at least one photo with everyone in it",
      "Take candid shots throughout the month too",
      "Create a shared photo album or folder for easy access",
      "Print and frame one favorite photo at the end of each year",
    ],
    frequency:   "Monthly",
    reminder:    "1st of every month",
    tracking:    "1 family photo per month",
    partnerNote: "Both partners should be in some of the photos — the person behind the camera gets erased from the family record.",
  },
  "Read to Kids Every Night": {
    subtitle:    "15 minutes of reading that shapes a child's whole life.",
    why:         "Reading together is one of the highest-impact things parents can do for their children's development — and it creates a family ritual children associate with safety, warmth, and love.",
    coachNote:   "Alternate nights between partners. Let the child choose the book (with gentle guidance). Stay after the story — the 5 minutes of talking about it are often the most valuable part.",
    steps: [
      "Set bedtime 15 minutes earlier to protect reading time",
      "Let the child choose the book each night",
      "Alternate who reads between partners",
      "Ask one question about the story after you finish",
      "Keep a running list of every book you've read together",
    ],
    frequency:   "Daily",
    reminder:    "Every day at 8:00 PM",
    tracking:    "Bedtime reading every night",
    partnerNote: "If one parent travels, video call for read-aloud. Maintain the ritual across distance — it matters that much.",
  },
  "Weekend Outdoor Adventures": {
    subtitle:    "Explore the outdoors together — every single weekend.",
    why:         "Time in nature reduces cortisol, increases connection, and creates shared memories. For families with children, consistent outdoor time builds confidence, curiosity, and a love of the world.",
    coachNote:   "Keep it simple. A neighborhood park, a short trail, or a creek nearby counts. The goal is consistent time outside together — not epic destinations.",
    steps: [
      "Schedule 2 hours of outdoor time every weekend",
      "Rotate who picks the destination each week",
      "Pack snacks (this matters more than the activity)",
      "Leave screens at home or in the car for the duration",
      "Try one new outdoor location each month",
    ],
    frequency:   "Weekly",
    reminder:    "Saturday at 10:00 AM",
    tracking:    "1 outdoor adventure per weekend",
    partnerNote: "Embrace imperfection — mud, meltdowns, and wrong turns are part of the story. Stay present anyway.",
  },
  "Call Parents Every Week": {
    subtitle:    "Stay connected to the people who shaped you.",
    why:         "Maintaining relationships with parents and extended family models healthy relationships for children and keeps important bonds strong. Regular contact prevents drift that's very hard to reverse.",
    coachNote:   "Dedicate 30 minutes on Sundays to family calls. Alternate between your family and your partner's. Video calls are better than texts — faces matter for connection.",
    steps: [
      "Set a recurring Sunday time for family calls",
      "Alternate between your family and your partner's family",
      "Use video call whenever possible",
      "Prepare one thing to share about your week before the call",
      "Ask about their week genuinely — not just answering their questions",
    ],
    frequency:   "Weekly",
    reminder:    "Sunday at 3:00 PM",
    tracking:    "1 family call per week",
    partnerNote: "Honor both families equally — avoid the pattern of staying connected only with one side.",
  },
};

const DEFAULT_CONTENT: GoalContent = {
  subtitle:    "Build this habit together, one step at a time.",
  why:         "Shared goals strengthen relationships. When couples work toward something together, they build trust, accountability, and a deeper sense of partnership that carries into every area of life.",
  coachNote:   "Start small and be consistent. The first two weeks are the hardest — after that, the habit starts to carry itself. Show up for each other even when it's inconvenient.",
  steps: [
    "Agree on what success looks like for both of you",
    "Set a consistent time or trigger for this habit",
    "Check in with each other at the end of each week",
    "Celebrate your progress, not just the outcome",
    "Adjust the plan if something isn't working — that's not failure",
  ],
  frequency:   "Weekly",
  reminder:    "Sunday evening",
  tracking:    "Track weekly progress together",
  partnerNote: "Both partners should agree on the standard before starting. Clarity upfront prevents conflict later.",
};

// ── Component ──────────────────────────────────────────────────────────────────

export default function GoalSetupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { addGoal } = useGoals();

  const params = useLocalSearchParams<{
    title:    string;
    emoji:    string;
    goalType: string;
    gradient: string;
  }>();

  const title    = params.title    ?? "New Goal";
  const emoji    = params.emoji    ?? "🎯";
  const goalType = (params.goalType ?? "standard") as GoalType;
  const gradient = ((): [string, string] => {
    try { return JSON.parse(params.gradient ?? "[]") as [string, string]; }
    catch { return ["#6366F1", "#8B5CF6"]; }
  })();

  const content = GOAL_CONTENT[title] ?? DEFAULT_CONTENT;

  // ── Customize state ────────────────────────────────────────────────────────
  const [customizing,  setCustomizing]  = useState(false);
  const [customTitle,  setCustomTitle]  = useState(title);
  const [customFreq,   setCustomFreq]   = useState<"daily" | "3x" | "weekly" | "monthly">("weekly");
  const [customNotes,  setCustomNotes]  = useState("");

  const FREQ_OPTS: { label: string; value: typeof customFreq }[] = [
    { label: "Daily",    value: "daily"   },
    { label: "3× / week", value: "3x"    },
    { label: "Weekly",   value: "weekly"  },
    { label: "Monthly",  value: "monthly" },
  ];

  const startGoal = () => {
    const finalTitle = customizing ? (customTitle.trim() || title) : title;
    const type = goalType;

    const extras: Partial<any> = {};
    if (type === "date-night") {
      extras.dateFrequency  = "weekly";
      extras.datesCompleted = 0;
      extras.dateStreak     = 0;
    } else if (type === "walk") {
      extras.weeklyWalkTarget = 3;
      extras.p1Walks  = 0;
      extras.p2Walks  = 0;
      extras.walkStreak = 0;
      extras.totalWalks = 0;
    } else if (type === "prayer" || type === "meditation") {
      extras.frequency      = "daily";
      extras.targetPerWeek  = 7;
      extras.currentStreak  = 0;
      extras.longestStreak  = 0;
      extras.totalSessions  = 0;
    }

    addGoal({
      type,
      emoji,
      title: finalTitle,
      progress: 0,
      gradientColors: gradient,
      ...extras,
    });

    router.back();
  };

  const S = makeStyles(colors);

  return (
    <View style={[S.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 120 }}
        >
          {/* ── Gradient hero ── */}
          <LinearGradient
            colors={gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[S.hero, { paddingTop: insets.top + 12 }]}
          >
            <Pressable onPress={() => router.back()} style={S.backBtn} hitSlop={12}>
              <Ionicons name="chevron-back" size={22} color="rgba(255,255,255,0.9)" />
              <Text style={S.backLabel}>Back</Text>
            </Pressable>
            <View style={S.heroIcon}>
              <Text style={{ fontSize: 48 }}>{emoji}</Text>
            </View>
            <Text style={S.heroTitle}>{title}</Text>
            <Text style={S.heroSub}>{content.subtitle}</Text>
            <View style={S.heroBadge}>
              <Text style={S.heroBadgeText}>SHARED GOAL</Text>
            </View>
          </LinearGradient>

          <View style={S.body}>
            {/* ── Coach Suggestion ── */}
            <View style={[S.coachCard, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "28" }]}>
              <View style={S.coachHeader}>
                <Text style={{ fontSize: 20 }}>✨</Text>
                <Text style={[S.coachLabel, { color: colors.primary }]}>Us+ Coach Suggests</Text>
              </View>
              <Text style={[S.coachText, { color: colors.foreground }]}>{content.coachNote}</Text>
            </View>

            {/* ── Why This Matters ── */}
            <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={S.cardHeader}>
                <View style={[S.cardIconWrap, { backgroundColor: colors.accent + "18" }]}>
                  <Ionicons name="bulb-outline" size={17} color={colors.accent} />
                </View>
                <Text style={[S.cardTitle, { color: colors.foreground }]}>Why This Matters</Text>
              </View>
              <Text style={[S.cardBody, { color: colors.mutedForeground }]}>{content.why}</Text>
            </View>

            {/* ── Your Plan ── */}
            <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={S.cardHeader}>
                <View style={[S.cardIconWrap, { backgroundColor: colors.primary + "18" }]}>
                  <Ionicons name="list-outline" size={17} color={colors.primary} />
                </View>
                <Text style={[S.cardTitle, { color: colors.foreground }]}>Your Plan</Text>
              </View>
              <View style={{ gap: 12 }}>
                {content.steps.map((step, i) => (
                  <View key={i} style={S.stepRow}>
                    <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.stepNum}>
                      <Text style={S.stepNumText}>{i + 1}</Text>
                    </LinearGradient>
                    <Text style={[S.stepText, { color: colors.foreground }]}>{step}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* ── Quick Details ── */}
            <View style={[S.detailsCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              {[
                { icon: "repeat-outline"            as const, label: "Frequency", value: content.frequency },
                { icon: "notifications-outline"     as const, label: "Reminder",  value: content.reminder  },
                { icon: "checkmark-circle-outline"  as const, label: "Track",     value: content.tracking  },
              ].map((d, i) => (
                <View key={d.label}>
                  {i > 0 && <View style={[S.detailDivider, { backgroundColor: colors.border + "50" }]} />}
                  <View style={S.detailRow}>
                    <View style={[S.detailIconWrap, { backgroundColor: colors.primary + "12" }]}>
                      <Ionicons name={d.icon} size={15} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[S.detailLabel, { color: colors.mutedForeground }]}>{d.label}</Text>
                      <Text style={[S.detailValue, { color: colors.foreground }]}>{d.value}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>

            {/* ── Partner Expectations ── */}
            <View style={S.partnerCard}>
              <View style={S.cardHeader}>
                <Text style={{ fontSize: 18 }}>👥</Text>
                <Text style={[S.cardTitle, { color: "#F4724A" }]}>Partner Expectations</Text>
              </View>
              <Text style={[S.cardBody, { color: colors.mutedForeground }]}>{content.partnerNote}</Text>
            </View>

            {/* ── Customize (expandable) ── */}
            {customizing && (
              <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.primary + "40", gap: 16 }]}>
                <View style={S.cardHeader}>
                  <View style={[S.cardIconWrap, { backgroundColor: colors.primary + "18" }]}>
                    <Ionicons name="create-outline" size={17} color={colors.primary} />
                  </View>
                  <Text style={[S.cardTitle, { color: colors.foreground }]}>Customize Your Goal</Text>
                </View>

                {/* Title */}
                <View style={{ gap: 6 }}>
                  <Text style={[S.formLabel, { color: colors.mutedForeground }]}>GOAL TITLE</Text>
                  <TextInput
                    style={[S.formInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border + "60" }]}
                    value={customTitle}
                    onChangeText={setCustomTitle}
                    placeholder="Goal title"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>

                {/* Frequency */}
                <View style={{ gap: 8 }}>
                  <Text style={[S.formLabel, { color: colors.mutedForeground }]}>FREQUENCY</Text>
                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                    {FREQ_OPTS.map(opt => (
                      <Pressable
                        key={opt.value}
                        onPress={() => setCustomFreq(opt.value)}
                        style={[S.freqChip,
                          customFreq === opt.value
                            ? { backgroundColor: colors.primary, borderColor: colors.primary }
                            : { backgroundColor: colors.background, borderColor: colors.border + "60" }
                        ]}
                      >
                        <Text style={[S.freqChipText, { color: customFreq === opt.value ? "#fff" : colors.mutedForeground }]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {/* Notes */}
                <View style={{ gap: 6 }}>
                  <Text style={[S.formLabel, { color: colors.mutedForeground }]}>NOTES (OPTIONAL)</Text>
                  <TextInput
                    style={[S.formInput, S.formTextarea, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border + "60" }]}
                    value={customNotes}
                    onChangeText={setCustomNotes}
                    placeholder="Add a note for you and your partner…"
                    placeholderTextColor={colors.mutedForeground}
                    multiline
                    textAlignVertical="top"
                  />
                </View>
              </View>
            )}
          </View>
        </ScrollView>

        {/* ── Fixed bottom CTA ── */}
        <View style={[S.bottomBar, { paddingBottom: Math.max(insets.bottom, 16), borderTopColor: colors.border + "40", backgroundColor: colors.background }]}>
          <Pressable style={S.startBtn} onPress={startGoal}>
            <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.startBtnGrad}>
              <Ionicons name="checkmark-circle" size={18} color="#fff" />
              <Text style={S.startBtnText}>
                {customizing ? "Start Customized Goal" : "Start This Goal"}
              </Text>
            </LinearGradient>
          </Pressable>
          {!customizing && (
            <Pressable
              style={[S.customizeBtn, { borderColor: colors.border + "60", backgroundColor: colors.card }]}
              onPress={() => setCustomizing(true)}
            >
              <Ionicons name="create-outline" size={15} color={colors.mutedForeground} />
              <Text style={[S.customizeBtnText, { color: colors.mutedForeground }]}>Customize Goal</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container:     { flex: 1 },
    hero:          { paddingHorizontal: 24, paddingBottom: 32, alignItems: "center", gap: 8 },
    backBtn:       { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", marginBottom: 16 },
    backLabel:     { fontSize: 15, fontWeight: "600", color: "rgba(255,255,255,0.9)" },
    heroIcon:      { width: 88, height: 88, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
    heroTitle:     { fontSize: 26, fontWeight: "800", color: "#fff", textAlign: "center", letterSpacing: -0.5 },
    heroSub:       { fontSize: 15, color: "rgba(255,255,255,0.82)", textAlign: "center", lineHeight: 22, fontWeight: "500" },
    heroBadge:     { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.2)", marginTop: 4 },
    heroBadgeText: { fontSize: 11, fontWeight: "800", color: "rgba(255,255,255,0.9)", letterSpacing: 1 },
    body:          { padding: 20, gap: 14 },
    // Coach card
    coachCard:     { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
    coachHeader:   { flexDirection: "row", alignItems: "center", gap: 8 },
    coachLabel:    { fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
    coachText:     { fontSize: 14, fontWeight: "500", lineHeight: 22 },
    // Generic card
    card:          { borderRadius: 18, borderWidth: 1, padding: 16, gap: 14 },
    cardHeader:    { flexDirection: "row", alignItems: "center", gap: 10 },
    cardIconWrap:  { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    cardTitle:     { fontSize: 15, fontWeight: "700" },
    cardBody:      { fontSize: 14, lineHeight: 22, fontWeight: "500" },
    // Steps
    stepRow:       { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    stepNum:       { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 },
    stepNumText:   { fontSize: 12, fontWeight: "800", color: "#fff" },
    stepText:      { flex: 1, fontSize: 14, lineHeight: 21, fontWeight: "500" },
    // Details card
    detailsCard:   { borderRadius: 18, borderWidth: 1, paddingVertical: 4 },
    detailRow:     { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    detailDivider: { height: 1, marginHorizontal: 16 },
    detailIconWrap:{ width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    detailLabel:   { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 1 },
    detailValue:   { fontSize: 14, fontWeight: "600" },
    // Partner card
    partnerCard:   { borderRadius: 18, borderWidth: 1, borderColor: "#F4724A30", backgroundColor: "#F4724A08", padding: 16, gap: 10 },
    // Customize form
    formLabel:     { fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
    formInput:     { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontWeight: "500" },
    formTextarea:  { height: 80, paddingTop: 12 },
    freqChip:      { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
    freqChipText:  { fontSize: 13, fontWeight: "700" },
    // Bottom bar
    bottomBar:     { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, gap: 10 },
    startBtn:      { borderRadius: 16, overflow: "hidden" },
    startBtnGrad:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
    startBtnText:  { fontSize: 16, fontWeight: "800", color: "#fff" },
    customizeBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 13, borderRadius: 14, borderWidth: 1 },
    customizeBtnText: { fontSize: 14, fontWeight: "700" },
  });
}
