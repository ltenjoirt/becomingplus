import React, { useState, useMemo, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, Modal, Animated,
  ActivityIndicator, StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useSavedMeals, type MealCategory, type SavedMeal } from "../context/SavedMealsContext";
import { ThemeColors } from "../constants/Themes";

// ─── Types ────────────────────────────────────────────────────────────────────

type CuratedMeal = Omit<SavedMeal, "id" | "savedAt" | "coupleId" | "savedBy"> & {
  aiRec?: string;
};

// ─── Verified meal photo catalog ──────────────────────────────────────────────
// Only meals with manually verified, accurate photo IDs live here.
// Any meal NOT in this map shows a clean gradient + emoji placeholder instead —
// a wrong image is always worse than a styled placeholder.

const MEAL_PHOTOS: Record<string, string> = {
  "Lemon Herb Chicken & Rice":
    "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=800&q=80",
  "Baked Salmon & Veggies":
    "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80",
  "Steak & Sweet Potato":
    "https://images.unsplash.com/photo-1558030006-7b4cd4a56f33?auto=format&fit=crop&w=800&q=80",
  "Mediterranean Quinoa Bowl":
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80",
  "Ground Turkey Tacos":
    "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=800&q=80",
  "Egg White Veggie Scramble":
    "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
  "Greek Yogurt Protein Bowl":
    "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80",
  "High-Protein Pasta":
    "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80",
  "Chicken Lettuce Wraps":
    "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80",
  "Black Bean & Sweet Potato Stew":
    "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80",
  // Fixed: was photo-1508473087534-e654d12e1dd2 which shows French toast, not oats
  "Overnight Oats":
    "https://images.unsplash.com/photo-1571748978738-40f25f11e1be?auto=format&fit=crop&w=800&q=80",
  "Teriyaki Chicken Rice Bowls":
    "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80",
  "Avocado Toast & Poached Eggs":
    "https://images.unsplash.com/photo-1541519227354-08fa5d50c820?auto=format&fit=crop&w=800&q=80",
};

function getMealPhoto(name: string): string | null {
  return MEAL_PHOTOS[name] ?? null;
}

// ─── Meal data ────────────────────────────────────────────────────────────────

const CURATED: CuratedMeal[] = [
  {
    emoji: "🍗",
    name: "Lemon Herb Chicken & Rice",
    description: "Classic high-protein dinner with fluffy rice and bright lemon flavor. Light, clean, satisfying.",
    categories: ["dinner", "high-protein", "chicken", "healthy"],
    protein: 52, calories: 480, prepTime: "30 min",
    aiRec: "Perfect after a workout — 52g of protein in one bowl.",
    ingredients: ["2 chicken breasts", "1 cup jasmine rice", "1 lemon (zested + juiced)", "2 tbsp olive oil", "Garlic, rosemary, salt, pepper"],
    instructions: ["Season chicken with lemon zest, garlic, rosemary, salt and pepper.", "Cook rice per package directions.", "Heat oil in skillet over medium-high; cook chicken 6 min per side until done.", "Rest chicken 5 min, slice, and serve over rice with lemon juice drizzled on top."],
  },
  {
    emoji: "🐟",
    name: "Baked Salmon & Veggies",
    description: "Sheet-pan salmon with roasted asparagus and cherry tomatoes. Done in 25 minutes.",
    categories: ["dinner", "high-protein", "seafood", "healthy", "date-night"],
    protein: 44, calories: 420, prepTime: "25 min",
    aiRec: "Light and romantic — this is your ideal date night dinner.",
    ingredients: ["2 salmon fillets (6 oz each)", "1 bunch asparagus", "1 cup cherry tomatoes", "2 tbsp olive oil", "Garlic powder, dill, salt, lemon"],
    instructions: ["Preheat oven to 400°F.", "Toss asparagus and tomatoes with olive oil, salt, and garlic powder on a sheet pan.", "Nestle salmon on top; season with dill, salt, and lemon juice.", "Bake 18–20 min until salmon flakes easily."],
  },
  {
    emoji: "🥩",
    name: "Steak & Sweet Potato",
    description: "Lean sirloin with roasted sweet potato. The power couple of meals.",
    categories: ["dinner", "high-protein", "beef", "comfort-food", "date-night"],
    protein: 58, calories: 520, prepTime: "35 min",
    aiRec: "Treat yourselves tonight — this one is worth every bite.",
    ingredients: ["2 sirloin steaks (6 oz each)", "2 medium sweet potatoes", "1 tbsp butter", "Rosemary, garlic, salt, pepper"],
    instructions: ["Pierce sweet potatoes, microwave 8–10 min or roast at 400°F for 45 min.", "Season steaks generously with salt and pepper.", "Sear in cast iron 3–4 min per side for medium-rare.", "Rest steaks, top with herb butter, serve with sweet potato."],
  },
  {
    emoji: "🥗",
    name: "Mediterranean Quinoa Bowl",
    description: "Protein-packed quinoa with cucumber, tomato, olives, and feta. Fresh and effortless.",
    categories: ["lunch", "high-protein", "vegetarian", "healthy", "date-night", "20-min"],
    protein: 24, calories: 360, prepTime: "20 min",
    aiRec: "A healthy choice if you're working toward your nutrition goals together.",
    ingredients: ["1 cup quinoa", "1 cucumber (diced)", "1 cup cherry tomatoes", "½ cup Kalamata olives", "½ cup crumbled feta", "Lemon-olive oil dressing"],
    instructions: ["Cook quinoa in vegetable broth for extra flavor; let cool.", "Combine with cucumber, tomatoes, and olives.", "Top with feta and drizzle with lemon-olive oil dressing."],
  },
  {
    emoji: "🌮",
    name: "Ground Turkey Tacos",
    description: "Lean turkey tacos with fresh pico de gallo. A weeknight staple that never gets old.",
    categories: ["dinner", "family", "high-protein", "mexican", "chicken", "20-min"],
    protein: 38, calories: 410, prepTime: "20 min",
    aiRec: "Kid approved and family friendly — taco night never gets old.",
    ingredients: ["1 lb ground turkey", "8 corn tortillas", "1 packet taco seasoning", "Pico de gallo, avocado, lime", "Shredded cabbage"],
    instructions: ["Brown ground turkey over medium-high heat; drain fat.", "Add taco seasoning and ¼ cup water; simmer 3 min.", "Warm tortillas in a dry pan or microwave.", "Build tacos with turkey, pico, avocado, cabbage, and lime."],
  },
  {
    emoji: "🍳",
    name: "Egg White Veggie Scramble",
    description: "High-protein breakfast with spinach, peppers, and mushrooms. Ready in 10 minutes.",
    categories: ["breakfast", "high-protein", "vegetarian", "healthy", "20-min"],
    protein: 28, calories: 220, prepTime: "10 min",
    aiRec: "Start the morning strong — quick, clean, and energizing.",
    ingredients: ["6 egg whites", "1 cup baby spinach", "½ bell pepper (diced)", "½ cup sliced mushrooms", "1 tbsp olive oil", "Salt, pepper, everything bagel seasoning"],
    instructions: ["Heat olive oil in non-stick pan over medium heat.", "Sauté peppers and mushrooms 3 min until softened.", "Add spinach and cook 1 min.", "Pour in egg whites, cook low and slow, folding gently until set.", "Season and serve."],
  },
  {
    emoji: "🥣",
    name: "Greek Yogurt Protein Bowl",
    description: "Quick breakfast loaded with protein, berries, and granola crunch. 5 minutes, no cooking.",
    categories: ["breakfast", "snack", "high-protein", "vegetarian", "healthy", "20-min"],
    protein: 32, calories: 310, prepTime: "5 min",
    aiRec: "Zero cooking required — ready in 5 minutes flat.",
    ingredients: ["2 cups plain Greek yogurt (full-fat)", "½ cup mixed berries", "¼ cup granola", "1 tbsp honey", "1 tbsp almond butter"],
    instructions: ["Divide yogurt into two bowls.", "Top each with berries and granola.", "Drizzle with honey and almond butter."],
  },
  {
    emoji: "🍝",
    name: "High-Protein Pasta",
    description: "Chickpea pasta with turkey bolognese. Comfort food that actually fuels you.",
    categories: ["dinner", "high-protein", "family", "comfort-food"],
    protein: 46, calories: 540, prepTime: "30 min",
    aiRec: "Comfort food that actually fuels you — the best of both worlds.",
    ingredients: ["8 oz chickpea pasta", "1 lb ground turkey", "1 jar marinara sauce", "1 onion (diced)", "3 garlic cloves", "Parmesan, basil, olive oil"],
    instructions: ["Cook pasta per package directions.", "Brown turkey with onion and garlic in olive oil over medium heat.", "Add marinara, simmer 10 min.", "Toss with pasta; top with parmesan and fresh basil."],
  },
  {
    emoji: "🥙",
    name: "Chicken Lettuce Wraps",
    description: "Light, low-carb lunch with savory ground chicken and water chestnuts.",
    categories: ["lunch", "high-protein", "chicken", "healthy", "20-min"],
    protein: 34, calories: 280, prepTime: "15 min",
    aiRec: "Light, low-carb, and seriously satisfying — great macros.",
    ingredients: ["1 lb ground chicken", "1 can water chestnuts (chopped)", "3 tbsp hoisin sauce", "1 tbsp soy sauce", "1 tbsp sesame oil", "Butter lettuce leaves, green onions"],
    instructions: ["Cook ground chicken in sesame oil over medium-high until done.", "Stir in water chestnuts, hoisin, and soy sauce; cook 2 min.", "Serve in butter lettuce cups topped with green onions."],
  },
  {
    emoji: "🍲",
    name: "Black Bean & Sweet Potato Stew",
    description: "Hearty, budget-friendly vegan stew ready in under 30 minutes.",
    categories: ["dinner", "budget", "family", "vegetarian", "healthy", "comfort-food"],
    protein: 18, calories: 340, prepTime: "25 min",
    aiRec: "A cozy vegan dinner that's surprisingly filling — and budget-friendly.",
    ingredients: ["2 cans black beans (drained)", "2 sweet potatoes (cubed)", "1 can diced tomatoes", "1 onion", "2 tsp cumin", "Chili powder, garlic, vegetable broth"],
    instructions: ["Sauté onion and garlic in a large pot until soft.", "Add sweet potato, tomatoes, broth, and spices; bring to a boil.", "Reduce heat and simmer 15 min until sweet potato is tender.", "Stir in black beans and heat through. Serve with lime."],
  },
  {
    emoji: "🫙",
    name: "Overnight Oats",
    description: "Prep tonight, eat tomorrow. A no-fuss breakfast for two.",
    categories: ["breakfast", "budget", "vegetarian", "healthy", "20-min"],
    protein: 14, calories: 380, prepTime: "5 min",
    aiRec: "Prep it together tonight — wake up to breakfast already made.",
    ingredients: ["1 cup rolled oats", "1 cup milk (dairy or oat)", "2 tbsp chia seeds", "2 tbsp maple syrup", "½ tsp vanilla extract", "Toppings: banana, peanut butter, berries"],
    instructions: ["Mix oats, milk, chia seeds, maple syrup, and vanilla in two jars.", "Cover and refrigerate overnight.", "In the morning, stir and add toppings."],
  },
  {
    emoji: "🍱",
    name: "Teriyaki Chicken Rice Bowls",
    description: "Meal-prep friendly bowls with homemade teriyaki sauce. Makes great leftovers.",
    categories: ["dinner", "lunch", "high-protein", "family", "chicken", "comfort-food"],
    protein: 48, calories: 490, prepTime: "30 min",
    aiRec: "Great for meal prep — the leftovers taste even better the next day.",
    ingredients: ["2 chicken breasts", "1½ cups jasmine rice", "3 tbsp soy sauce", "2 tbsp honey", "1 tbsp rice vinegar", "1 tsp sesame oil", "Broccoli, sesame seeds, green onion"],
    instructions: ["Cook rice. Steam or roast broccoli.", "Whisk soy sauce, honey, vinegar, and sesame oil for teriyaki.", "Cook chicken in pan 6 min per side; brush with sauce and cook 1 more min per side.", "Slice chicken; serve over rice and broccoli; drizzle remaining sauce."],
  },
  {
    emoji: "🥑",
    name: "Avocado Toast & Poached Eggs",
    description: "Crispy sourdough with smashed avocado and perfectly poached eggs. The brunch that never gets old.",
    categories: ["breakfast", "vegetarian", "healthy", "20-min", "date-night"],
    protein: 22, calories: 420, prepTime: "15 min",
    aiRec: "Looks impressive, comes together in 15 minutes — perfect weekend brunch.",
    ingredients: ["4 eggs", "2 slices sourdough bread", "2 ripe avocados", "½ lemon (juice)", "Red pepper flakes", "Everything bagel seasoning", "Sea salt"],
    instructions: [
      "Toast sourdough until golden and crispy.",
      "Mash avocado with lemon juice, a pinch of salt, and red pepper flakes.",
      "Bring a saucepan of water to a gentle simmer; add a splash of white vinegar.",
      "Swirl the water, crack each egg into the center, poach 3–4 min for a runny yolk.",
      "Spread avocado on toast, top with poached eggs, and finish with everything bagel seasoning.",
    ],
  },
  {
    emoji: "🍳",
    name: "Shakshuka for Two",
    description: "Eggs poached in a spiced tomato and pepper sauce, served straight from the skillet. A stunning 20-minute brunch.",
    categories: ["breakfast", "vegetarian", "healthy", "date-night", "20-min"],
    protein: 20, calories: 310, prepTime: "20 min",
    aiRec: "Impress each other with this one — it looks far harder than it is.",
    ingredients: ["4 eggs", "1 can (14 oz) diced tomatoes", "1 red bell pepper (diced)", "1 small onion (diced)", "3 garlic cloves (minced)", "2 tsp cumin", "1 tsp smoked paprika", "½ tsp chili flakes", "Fresh parsley or cilantro", "Crusty bread to serve"],
    instructions: [
      "Heat olive oil in an oven-safe skillet; sauté onion and pepper 5 min until soft.",
      "Add garlic, cumin, paprika, and chili flakes; cook 1 min until fragrant.",
      "Pour in tomatoes, simmer 8 min until sauce thickens. Season well.",
      "Make 4 small wells; crack an egg into each. Cover and cook 6–8 min until whites are set but yolks remain runny.",
      "Top with fresh herbs and serve directly from the pan with crusty bread.",
    ],
  },
  {
    emoji: "🍳",
    name: "Banana Protein Pancakes",
    description: "Two-ingredient pancakes — naturally sweet, high protein, ready in 10 minutes. No flour needed.",
    categories: ["breakfast", "high-protein", "healthy", "20-min"],
    protein: 24, calories: 340, prepTime: "10 min",
    aiRec: "Sweet, simple, and surprisingly filling — the perfect lazy Sunday breakfast.",
    ingredients: ["2 ripe bananas", "4 eggs", "1 scoop vanilla protein powder (optional)", "Berries, maple syrup, nut butter to serve", "Cooking spray or coconut oil"],
    instructions: [
      "Mash bananas thoroughly in a bowl until smooth with no large chunks.",
      "Whisk in eggs (and protein powder if using) until well combined.",
      "Heat a non-stick pan over medium; spray lightly with cooking spray.",
      "Pour silver-dollar-size rounds of batter. Cook 2–3 min until edges look set and bubbles form; flip and cook 1 min more.",
      "Serve stacked with berries and a drizzle of maple syrup or peanut butter.",
    ],
  },
  {
    emoji: "🍤",
    name: "Garlic Butter Shrimp Pasta",
    description: "Quick, buttery, garlicky shrimp over angel hair pasta. Restaurant quality in 20 minutes.",
    categories: ["dinner", "seafood", "high-protein", "date-night", "20-min"],
    protein: 38, calories: 460, prepTime: "20 min",
    aiRec: "This is the dish that makes anyone look like a chef.",
    ingredients: ["1 lb large shrimp (peeled, deveined)", "6 oz angel hair pasta", "4 tbsp butter", "5 garlic cloves (minced)", "½ cup dry white wine or chicken broth", "Fresh parsley, red pepper flakes, 1 lemon"],
    instructions: [
      "Cook pasta per package directions; reserve ¼ cup pasta water before draining.",
      "In a large skillet, melt 2 tbsp butter over medium-high. Add shrimp, cook 1–2 min per side until pink. Remove shrimp.",
      "Add remaining butter and garlic to the pan; cook 30 sec until fragrant.",
      "Pour in wine or broth; simmer 2 min. Season with red pepper flakes.",
      "Return shrimp and toss with drained pasta, adding a splash of pasta water to loosen.",
      "Finish with parsley and a squeeze of lemon.",
    ],
  },
  {
    emoji: "🥘",
    name: "Butter Chicken",
    description: "Creamy, warming tomato-based curry with tender chicken. Better than takeout and made from scratch.",
    categories: ["dinner", "high-protein", "comfort-food", "family", "chicken"],
    protein: 44, calories: 510, prepTime: "40 min",
    aiRec: "The curry you both actually like — rich, not too spicy, and incredible over rice.",
    ingredients: ["2 chicken breasts (cubed)", "1 can (14 oz) diced tomatoes", "1 cup heavy cream", "1 onion (diced)", "4 garlic cloves (minced)", "2 tbsp butter", "1 tbsp garam masala", "1 tsp each: cumin, turmeric, paprika", "Salt to taste", "Steamed rice to serve"],
    instructions: [
      "Season chicken with salt. Brown in butter over medium-high 4–5 min; set aside.",
      "In the same pan, sauté onion and garlic until golden.",
      "Add all spices; cook 1 min, stirring constantly, until fragrant.",
      "Stir in tomatoes; simmer 10 min. Use an immersion blender to blend sauce smooth.",
      "Return chicken to pan, pour in cream, and simmer 8 min until thickened.",
      "Serve over steamed rice with naan if desired.",
    ],
  },
  {
    emoji: "🥦",
    name: "Chicken Stir-Fry",
    description: "Crisp vegetables and chicken in a savory ginger-soy sauce. Ready in 20 minutes — faster than delivery.",
    categories: ["dinner", "high-protein", "chicken", "healthy", "20-min", "family"],
    protein: 42, calories: 440, prepTime: "20 min",
    aiRec: "Faster than delivery, healthier than anything you'd order.",
    ingredients: ["2 chicken breasts (sliced thin)", "2 cups broccoli florets", "1 red bell pepper (sliced)", "2 carrots (sliced thin)", "3 tbsp soy sauce", "1 tbsp honey", "1 tbsp sesame oil", "2 garlic cloves (minced)", "1 tsp fresh ginger (grated)", "Rice or noodles to serve"],
    instructions: [
      "Whisk soy sauce, honey, and sesame oil in a small bowl; set aside.",
      "Heat a wok or large skillet over high with oil. Cook chicken in a single layer, 2–3 min per side. Remove.",
      "Stir-fry broccoli, peppers, and carrots 3–4 min until crisp-tender.",
      "Add garlic and ginger; cook 30 sec until fragrant.",
      "Return chicken, pour sauce over everything, and toss to coat.",
      "Serve immediately over rice or noodles.",
    ],
  },
  {
    emoji: "🫕",
    name: "One-Pan Lemon Garlic Cod",
    description: "Flaky cod with roasted cherry tomatoes and capers in a lemon-butter sauce. Light, elegant, 25 minutes.",
    categories: ["dinner", "seafood", "healthy", "date-night", "20-min"],
    protein: 38, calories: 360, prepTime: "25 min",
    aiRec: "Feels like a restaurant dish — takes less than 25 minutes.",
    ingredients: ["2 cod fillets (6 oz each)", "1 cup cherry tomatoes", "2 tbsp capers", "4 garlic cloves (sliced)", "3 tbsp butter", "½ lemon (juice + zest)", "Fresh thyme or parsley", "Salt and pepper"],
    instructions: [
      "Preheat oven to 375°F. Season cod with salt, pepper, and lemon zest.",
      "Melt butter in an oven-safe skillet over medium-high. Sear cod 2 min per side until golden; remove from pan.",
      "Add garlic; cook 30 sec. Add cherry tomatoes and capers; cook 3 min until tomatoes start to burst.",
      "Return cod on top of tomatoes. Squeeze lemon over everything.",
      "Transfer skillet to oven; bake 8–10 min until cod flakes easily with a fork.",
      "Top with fresh herbs and serve with crusty bread.",
    ],
  },
  {
    emoji: "🍜",
    name: "Thai Peanut Noodles",
    description: "Creamy peanut sauce over rice noodles with shredded chicken and crunchy veggies. Better cold the next day.",
    categories: ["dinner", "lunch", "high-protein", "chicken", "family"],
    protein: 36, calories: 520, prepTime: "25 min",
    aiRec: "The noodle dish you'll add to your permanent rotation.",
    ingredients: ["8 oz rice noodles", "2 chicken breasts (poached and shredded)", "¼ cup peanut butter", "3 tbsp soy sauce", "2 tbsp rice vinegar", "1 tbsp sesame oil", "1 tbsp honey", "1 tsp sriracha", "Toppings: cucumber, shredded cabbage, cilantro, lime, crushed peanuts"],
    instructions: [
      "Cook rice noodles per package directions; drain and rinse under cold water.",
      "Poach chicken in gently simmering water 15 min; shred with two forks.",
      "Whisk peanut butter, soy sauce, vinegar, sesame oil, honey, and sriracha until smooth. Thin with 2–3 tbsp warm water.",
      "Toss noodles with peanut sauce until evenly coated.",
      "Divide into bowls; top with shredded chicken, cucumber, cabbage, and cilantro.",
      "Squeeze lime juice over everything and top with crushed peanuts.",
    ],
  },
  {
    emoji: "🥗",
    name: "Chicken Caesar Salad",
    description: "Classic Caesar with grilled chicken, real homemade dressing, and golden croutons. The salad that converts salad skeptics.",
    categories: ["lunch", "dinner", "high-protein", "chicken", "healthy"],
    protein: 46, calories: 480, prepTime: "25 min",
    aiRec: "This is the salad that converts salad skeptics.",
    ingredients: ["2 chicken breasts", "2 romaine hearts (chopped)", "½ cup parmesan (freshly grated)", "1 cup croutons", "Dressing: ¼ cup mayo, 2 tbsp parmesan, 1 tbsp lemon juice, 1 tsp Worcestershire sauce, 1 garlic clove (minced), salt and pepper"],
    instructions: [
      "Season chicken with salt and pepper. Grill or pan-sear 6 min per side until cooked through. Rest 5 min, then slice.",
      "Whisk together all dressing ingredients. Thin with 1–2 tbsp water until pourable.",
      "Toss romaine in a large bowl with dressing until every leaf is coated.",
      "Transfer to plates; top with sliced chicken, parmesan, and croutons.",
    ],
  },
];

// ─── Filter config ────────────────────────────────────────────────────────────

const CATEGORY_FILTERS: { key: MealCategory | "all"; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { key: "all",          label: "All",            icon: "restaurant-outline" },
  { key: "dinner",       label: "Dinner",         icon: "moon-outline"       },
  { key: "breakfast",    label: "Breakfast",      icon: "cafe-outline"       },
  { key: "lunch",        label: "Lunch",          icon: "sunny-outline"      },
  { key: "20-min",       label: "20 Min",         icon: "flash-outline"      },
  { key: "high-protein", label: "High Protein",   icon: "barbell-outline"    },
  { key: "date-night",   label: "Date Night",     icon: "heart-outline"      },
  { key: "healthy",      label: "Healthy",        icon: "leaf-outline"       },
  { key: "family",       label: "Family",         icon: "people-outline"     },
  { key: "comfort-food", label: "Comfort Food",   icon: "home-outline"       },
  { key: "chicken",      label: "Chicken",        icon: "nutrition-outline"  },
  { key: "seafood",      label: "Seafood",        icon: "water-outline"      },
  { key: "vegetarian",   label: "Vegetarian",     icon: "leaf-outline"       },
  { key: "beef",         label: "Beef",           icon: "flame-outline"      },
  { key: "mexican",      label: "Mexican",        icon: "globe-outline"      },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getMealGradient(name: string, emoji?: string): [string, string] {
  const n = name.toLowerCase();
  const e = emoji ?? "";
  if (e === "🍗" || n.includes("chicken") || n.includes("lemon herb")) return ["#F97316", "#C2410C"];
  if (e === "🐟" || n.includes("salmon") || n.includes("cod"))         return ["#EC4899", "#BE185D"];
  if (e === "🍤" || n.includes("shrimp") || n.includes("scampi"))      return ["#F97316", "#9A3412"];
  if (e === "🥩" || n.includes("steak") || n.includes("beef"))         return ["#DC2626", "#7F1D1D"];
  if (e === "🥗" || n.includes("quinoa") || n.includes("caesar") || n.includes("salad")) return ["#16A34A", "#14532D"];
  if (e === "🌮" || n.includes("taco") || n.includes("mexican"))       return ["#D97706", "#92400E"];
  if (e === "🍳" || n.includes("egg") || n.includes("shakshuka"))      return ["#CA8A04", "#713F12"];
  if (e === "🥣" || n.includes("yogurt") || n.includes("smoothie"))    return ["#7C3AED", "#4C1D95"];
  if (e === "🫐" || n.includes("acai"))                                 return ["#6D28D9", "#2E1065"];
  if (e === "🍝" || n.includes("pasta") || n.includes("noodle"))       return ["#DC2626", "#7C2D12"];
  if (e === "🥙" || n.includes("wrap"))                                 return ["#0284C7", "#0C4A6E"];
  if (e === "🍲" || n.includes("stew") || n.includes("chili"))         return ["#B45309", "#451A03"];
  if (e === "🫙" || n.includes("oat"))                                  return ["#A16207", "#451A03"];
  if (e === "🍱" || n.includes("teriyaki"))                             return ["#0891B2", "#164E63"];
  if (e === "🥑" || n.includes("avocado"))                              return ["#16A34A", "#064E3B"];
  if (e === "🥘" || n.includes("curry") || n.includes("butter chicken")) return ["#D97706", "#7C2D12"];
  if (e === "🥦" || n.includes("stir-fry") || n.includes("stir fry"))  return ["#16A34A", "#052E16"];
  if (e === "🫕" || n.includes("one-pan"))                              return ["#0284C7", "#0C4A6E"];
  if (n.includes("pancake") || n.includes("banana protein"))            return ["#F59E0B", "#78350F"];
  return ["#F97316", "#C2410C"];
}

function getDifficulty(prepTime?: string): { label: string; color: string } {
  if (!prepTime) return { label: "Easy",       color: "#22C55E" };
  const mins = parseInt(prepTime, 10);
  if (mins <= 15) return { label: "Easy",       color: "#22C55E" };
  if (mins <= 30) return { label: "Moderate",   color: "#F59E0B" };
  return             { label: "Satisfying",  color: "#EC4899" };
}

// ─── Semantic meal tags ────────────────────────────────────────────────────────

type MealTagDef = {
  label: string;
  icon:  React.ComponentProps<typeof Ionicons>["name"];
  tint:  string;
};

function getMealTags(
  meal: CuratedMeal | SavedMeal,
  isBothSaved = false,
  max = 3,
): MealTagDef[] {
  const tags: MealTagDef[] = [];
  const cats = meal.categories ?? [];
  const mins = meal.prepTime ? parseInt(meal.prepTime, 10) : null;

  if (isBothSaved)                           tags.push({ label: "COUPLE FAVORITE", icon: "heart",           tint: "#F0427A" });
  if (cats.includes("date-night"))           tags.push({ label: "DATE NIGHT",       icon: "wine-outline",    tint: "#F0427A" });
  if (mins !== null && mins <= 20)           tags.push({ label: "UNDER 20 MIN",     icon: "flash-outline",   tint: "#F97316" });
  else if (cats.includes("20-min"))          tags.push({ label: "QUICK & EASY",     icon: "flash-outline",   tint: "#F97316" });
  if ((meal.protein ?? 0) >= 40 ||
      cats.includes("high-protein"))         tags.push({ label: "HIGH PROTEIN",     icon: "barbell-outline", tint: "#22C55E" });
  if (cats.includes("vegetarian"))           tags.push({ label: "VEGETARIAN",       icon: "leaf-outline",    tint: "#22C55E" });
  else if (cats.includes("healthy"))         tags.push({ label: "CLEAN EATING",     icon: "leaf-outline",    tint: "#16A34A" });
  if (cats.includes("budget"))               tags.push({ label: "BUDGET FRIENDLY",  icon: "wallet-outline",  tint: "#0284C7" });
  if (cats.includes("family"))               tags.push({ label: "FAMILY FRIENDLY",  icon: "people-outline",  tint: "#7C3AED" });
  if (cats.includes("comfort-food"))         tags.push({ label: "COMFORT FOOD",     icon: "home-outline",    tint: "#B45309" });
  if (cats.includes("seafood"))              tags.push({ label: "SEAFOOD",           icon: "water-outline",   tint: "#0891B2" });
  if (cats.includes("breakfast"))            tags.push({ label: "BREAKFAST",         icon: "cafe-outline",    tint: "#CA8A04" });

  return tags.slice(0, max);
}

function MealTagChip({ label, icon, tint, size = "sm" }: MealTagDef & { size?: "sm" | "md" }) {
  const sm = size === "sm";
  return (
    <View style={{
      flexDirection: "row", alignItems: "center",
      gap: sm ? 4 : 5,
      paddingHorizontal: sm ? 9 : 11,
      paddingVertical: sm ? 4 : 6,
      borderRadius: 20,
      backgroundColor: tint + "14",
      borderWidth: 1, borderColor: tint + "2A",
    }}>
      <Ionicons name={icon} size={sm ? 10 : 12} color={tint} />
      <Text style={{ fontSize: sm ? 10 : 11, fontWeight: "800", color: tint, letterSpacing: 0.6 }}>
        {label}
      </Text>
    </View>
  );
}

// ─── MealPhoto ────────────────────────────────────────────────────────────────
// Gradient (driven by meal name/emoji) always renders behind the photo.
// When no verified photo exists: frosted icon + uppercase name over the gradient.
// This is always better than showing an incorrect image.

function MealPhoto({
  name, emoji, height, roundedTop = false,
}: {
  name: string; emoji?: string; height: number; roundedTop?: boolean;
}) {
  const uri = useMemo(() => getMealPhoto(name), [name]);
  const [imageError, setImageError] = useState(false);
  const [loaded,     setLoaded]     = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const [g1, g2] = getMealGradient(name, emoji);

  const showImage = !!uri && !imageError;

  const onLoad = () => {
    setLoaded(true);
    Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }).start();
  };

  const radius = roundedTop ? 24 : 0;

  return (
    <View style={{ height, overflow: "hidden", borderTopLeftRadius: radius, borderTopRightRadius: radius }}>
      <LinearGradient
        colors={[g1, g2]}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      />

      {/* Placeholder when no verified photo exists — gradient is already behind this */}
      {!showImage && (
        <View style={[StyleSheet.absoluteFillObject, { alignItems: "center", justifyContent: "center", gap: 10 }]}>
          <View style={{
            width: height > 160 ? 56 : 44, height: height > 160 ? 56 : 44,
            borderRadius: height > 160 ? 18 : 14,
            backgroundColor: "rgba(255,255,255,0.12)",
            alignItems: "center", justifyContent: "center",
          }}>
            <Ionicons name="restaurant-outline" size={height > 160 ? 24 : 18} color="rgba(255,255,255,0.7)" />
          </View>
          <Text style={{
            fontSize: 10, fontWeight: "800", letterSpacing: 0.8,
            color: "rgba(255,255,255,0.4)", textAlign: "center", paddingHorizontal: 28,
            textTransform: "uppercase",
          }} numberOfLines={2}>
            {name}
          </Text>
        </View>
      )}

      {/* Loading spinner while photo fetches */}
      {showImage && !loaded && (
        <View style={[StyleSheet.absoluteFillObject, { alignItems: "center", justifyContent: "center" }]}>
          <ActivityIndicator size="small" color="rgba(255,255,255,0.55)" />
        </View>
      )}

      {showImage && (
        <Animated.Image
          source={{ uri }}
          style={[StyleSheet.absoluteFillObject, { opacity }]}
          resizeMode="cover"
          onLoad={onLoad}
          onError={() => setImageError(true)}
        />
      )}
    </View>
  );
}

// ─── AnimatedButton ───────────────────────────────────────────────────────────

function AnimatedButton({
  onPress, style, children,
}: {
  onPress: () => void;
  style?: any;
  children: React.ReactNode;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () =>
    Animated.spring(scale, { toValue: 0.93, useNativeDriver: true, speed: 50, bounciness: 0 }).start();

  const pressOut = () =>
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }).start();

  return (
    <Pressable onPress={onPress} onPressIn={pressIn} onPressOut={pressOut}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

// ─── FeaturedCard ─────────────────────────────────────────────────────────────

function FeaturedCard({
  meal, onPress, isSaved,
}: {
  meal: CuratedMeal; onPress: () => void; isSaved: boolean;
}) {
  const keyTag = getMealTags(meal, false, 1)[0];

  return (
    <Pressable
      onPress={onPress}
      style={{
        width: 200, height: 260, borderRadius: 20, overflow: "hidden",
        marginRight: 14,
        shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 }, elevation: 8,
      }}
    >
      <MealPhoto name={meal.name} emoji={meal.emoji} height={260} />

      {/* Top row — tag + saved badge */}
      <View style={{ position: "absolute", top: 12, left: 12, right: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        {keyTag ? (
          <View style={{
            flexDirection: "row", alignItems: "center", gap: 4,
            paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20,
            backgroundColor: "rgba(0,0,0,0.45)",
          }}>
            <Ionicons name={keyTag.icon} size={10} color="#fff" />
            <Text style={{ fontSize: 9, fontWeight: "800", color: "#fff", letterSpacing: 0.6 }}>{keyTag.label}</Text>
          </View>
        ) : <View />}
        {isSaved && (
          <View style={{ backgroundColor: "#22C55E", borderRadius: 12, width: 26, height: 26, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="heart" size={13} color="#fff" />
          </View>
        )}
      </View>

      {/* Bottom gradient + info overlay */}
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.35)", "rgba(0,0,0,0.82)"]}
        style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 130, justifyContent: "flex-end", padding: 14 }}
      >
        <Text style={{ fontSize: 15, fontWeight: "800", color: "#fff", letterSpacing: -0.3, lineHeight: 20 }} numberOfLines={2}>
          {meal.name}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 5 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <Ionicons name="time-outline" size={11} color="rgba(255,255,255,0.75)" />
            <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.75)", fontWeight: "600" }}>{meal.prepTime}</Text>
          </View>
          {meal.protein != null && (
            <>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>·</Text>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.75)", fontWeight: "600" }}>{meal.protein}g protein</Text>
            </>
          )}
        </View>
      </LinearGradient>
    </Pressable>
  );
}

// ─── SavedThumb ───────────────────────────────────────────────────────────────

function SavedThumb({
  meal, onPress, bothSaved,
}: {
  meal: SavedMeal; onPress: () => void; bothSaved: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        width: 140, height: 165, borderRadius: 18, overflow: "hidden",
        marginRight: 12,
        shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 }, elevation: 5,
      }}
    >
      <MealPhoto name={meal.name} emoji={meal.emoji} height={165} />

      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.8)"]}
        style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 90, justifyContent: "flex-end", padding: 10 }}
      >
        <Text style={{ fontSize: 12, fontWeight: "800", color: "#fff", lineHeight: 17 }} numberOfLines={2}>
          {meal.name}
        </Text>
        {bothSaved && (
          <View style={{
            flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5,
            paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
            backgroundColor: "#F0427A14", borderWidth: 1, borderColor: "#F0427A2A",
            alignSelf: "flex-start",
          }}>
            <Ionicons name="heart" size={9} color="#F0427A" />
            <Text style={{ fontSize: 9, fontWeight: "800", color: "#F0427A", letterSpacing: 0.5 }}>COUPLE FAVORITE</Text>
          </View>
        )}
      </LinearGradient>

      <View style={{
        position: "absolute", top: 10, right: 10,
        backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 10,
        width: 22, height: 22, alignItems: "center", justifyContent: "center",
      }}>
        <Ionicons name="heart" size={11} color="#fff" />
      </View>
    </Pressable>
  );
}

// ─── LargeMealCard ────────────────────────────────────────────────────────────

function LargeMealCard({
  meal, onPress, onSave, onUnsave, onCook, savedId, bothSaved, colors,
}: {
  meal: CuratedMeal;
  onPress: () => void;
  onSave: () => void;
  onUnsave: () => void;
  onCook: () => void;
  savedId?: string;
  bothSaved: boolean;
  colors: ThemeColors;
}) {
  const saved = !!savedId;

  return (
    <View style={{
      borderRadius: 24, overflow: "hidden", marginBottom: 20,
      shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 18,
      shadowOffset: { width: 0, height: 5 }, elevation: 6,
      backgroundColor: colors.card,
    }}>
      {/* Photo — top 45–50% of card */}
      <Pressable onPress={onPress}>
        <MealPhoto name={meal.name} emoji={meal.emoji} height={220} roundedTop />

        {/* Saved badge */}
        {saved && (
          <View style={{
            position: "absolute", top: 14, right: 14,
            backgroundColor: "#22C55E", borderRadius: 14,
            paddingHorizontal: 10, paddingVertical: 5,
            flexDirection: "row", alignItems: "center", gap: 4,
          }}>
            <Ionicons name="heart" size={11} color="#fff" />
            <Text style={{ fontSize: 10, fontWeight: "800", color: "#fff" }}>SAVED</Text>
          </View>
        )}

        {/* Time badge on photo */}
        <View style={{
          position: "absolute", bottom: 12, left: 14,
          backgroundColor: "rgba(0,0,0,0.52)", borderRadius: 10,
          paddingHorizontal: 9, paddingVertical: 5,
          flexDirection: "row", alignItems: "center", gap: 4,
          backdropFilter: "blur(4px)",
        }}>
          <Ionicons name="time-outline" size={11} color="#fff" />
          <Text style={{ fontSize: 11, fontWeight: "700", color: "#fff" }}>{meal.prepTime}</Text>
        </View>
      </Pressable>

      {/* Card body */}
      <View style={{ padding: 18, paddingTop: 16 }}>
        {/* Name */}
        <Text style={{ fontSize: 19, fontWeight: "900", color: colors.foreground, letterSpacing: -0.4, lineHeight: 25, marginBottom: 5 }}>
          {meal.name}
        </Text>

        {/* Inline stat row */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 14 }}>
          {meal.protein != null && (
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#22C55E" }}>{meal.protein}g protein</Text>
          )}
          {meal.protein != null && meal.calories != null && (
            <Text style={{ fontSize: 11, color: colors.mutedForeground + "60" }}>·</Text>
          )}
          {meal.calories != null && (
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedForeground }}>{meal.calories} cal</Text>
          )}
          {meal.prepTime && (
            <>
              <Text style={{ fontSize: 11, color: colors.mutedForeground + "60" }}>·</Text>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedForeground }}>{meal.prepTime}</Text>
            </>
          )}
        </View>

        {/* Semantic tag chips */}
        {(() => {
          const tags = getMealTags(meal, bothSaved, 3);
          return tags.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
              {tags.map(tag => <MealTagChip key={tag.label} {...tag} />)}
            </View>
          ) : <View style={{ marginBottom: 16 }} />;
        })()}

        {/* Both saved banner */}
        {bothSaved && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F0427A0A", borderRadius: 12, padding: 11, marginBottom: 14, borderWidth: 1, borderColor: "#F0427A25" }}>
            <Ionicons name="heart" size={14} color="#F0427A" />
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#F0427A" }}>Both of you want to cook this.</Text>
          </View>
        )}

        {/* Action buttons */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <AnimatedButton
            onPress={() => (saved ? onUnsave() : onSave())}
            style={{
              flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
              gap: 6, paddingVertical: 13, borderRadius: 14,
              backgroundColor: saved ? "#22C55E18" : "#F0427A",
              borderWidth: saved ? 1 : 0,
              borderColor: saved ? "#22C55E40" : "transparent",
            }}
          >
            <Ionicons name={saved ? "heart" : "heart-outline"} size={15} color={saved ? "#22C55E" : "#fff"} />
            <Text style={{ fontSize: 13, fontWeight: "700", color: saved ? "#22C55E" : "#fff" }}>
              {saved ? "Saved" : "Save to Our Meals"}
            </Text>
          </AnimatedButton>

          <AnimatedButton
            onPress={onCook}
            style={{
              flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
              gap: 6, paddingVertical: 13, borderRadius: 14,
              backgroundColor: colors.surface,
              borderWidth: 1, borderColor: colors.border + "70",
            }}
          >
            <Ionicons name="restaurant-outline" size={15} color={colors.foreground} />
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.foreground }}>Cook Together</Text>
          </AnimatedButton>
        </View>
      </View>
    </View>
  );
}

// ─── Meal Detail Modal ────────────────────────────────────────────────────────

type ModalMeal = CuratedMeal & { id?: string; isSaved?: boolean };

function MealDetailModal({
  meal, visible, onClose, onSave, onUnsave, onCook, savedId, colors,
}: {
  meal: ModalMeal | null;
  visible: boolean;
  onClose: () => void;
  onSave: (m: CuratedMeal) => void;
  onUnsave: (id: string) => void;
  onCook: () => void;
  savedId?: string;
  colors: ThemeColors;
}) {
  const insets = useSafeAreaInsets();
  if (!meal) return null;
  const saved = !!savedId;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {/* Photo header */}
        <View style={{ height: 290, position: "relative" }}>
          <MealPhoto name={meal.name} emoji={meal.emoji} height={290} />
          <LinearGradient
            colors={["rgba(0,0,0,0.0)", "rgba(0,0,0,0.0)", "rgba(0,0,0,0.55)"]}
            style={StyleSheet.absoluteFillObject}
          />
          {/* Top bar */}
          <View style={{ position: "absolute", top: insets.top + 10, left: 0, right: 0, paddingHorizontal: 18, flexDirection: "row", justifyContent: "flex-end" }}>
            <Pressable
              onPress={onClose}
              style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(0,0,0,0.42)", alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="close" size={18} color="#fff" />
            </Pressable>
          </View>
          {/* Bottom text overlay */}
          <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: 20 }}>
            <Text style={{ fontSize: 26, fontWeight: "900", color: "#fff", letterSpacing: -0.5, lineHeight: 32 }}>
              {meal.name}
            </Text>
            {meal.aiRec && (
              <Text style={{ fontSize: 13, color: "rgba(255,255,255,0.68)", marginTop: 6, lineHeight: 19, fontWeight: "500" }}>
                {meal.aiRec}
              </Text>
            )}
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 130 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Semantic tag chips */}
          {(() => {
            const tags = getMealTags(meal, false, 4);
            return tags.length > 0 ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
                {tags.map(tag => <MealTagChip key={tag.label} {...tag} size="md" />)}
              </View>
            ) : null;
          })()}

          {/* 3-column stat grid */}
          <View style={{
            flexDirection: "row",
            backgroundColor: colors.surface,
            borderRadius: 16, borderWidth: 1, borderColor: colors.border + "50",
            marginBottom: 28, overflow: "hidden",
          }}>
            {[
              meal.protein != null  ? { value: `${meal.protein}g`,  label: "PROTEIN",  accent: "#22C55E" } : null,
              meal.calories != null ? { value: `${meal.calories}`,  label: "CALORIES", accent: colors.foreground } : null,
              meal.prepTime         ? { value: meal.prepTime,        label: "PREP TIME", accent: "#F97316" } : null,
            ].filter(Boolean).map((stat, i, arr) => (
              <View key={stat!.label} style={{
                flex: 1, alignItems: "center", paddingVertical: 14,
                borderRightWidth: i < arr.length - 1 ? 1 : 0,
                borderRightColor: colors.border + "50",
              }}>
                <Text style={{ fontSize: 18, fontWeight: "900", color: stat!.accent, letterSpacing: -0.3 }}>
                  {stat!.value}
                </Text>
                <Text style={{ fontSize: 9, fontWeight: "800", color: colors.mutedForeground, letterSpacing: 0.9, marginTop: 3 }}>
                  {stat!.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Ingredients */}
          <Text style={{ fontSize: 11, fontWeight: "800", letterSpacing: 1.2, color: colors.mutedForeground, marginBottom: 14, textTransform: "uppercase" }}>
            Ingredients
          </Text>
          {meal.ingredients.map((ing, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 10 }}>
              <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: "#F97316", marginTop: 7 }} />
              <Text style={{ flex: 1, fontSize: 15, color: colors.foreground, lineHeight: 22 }}>{ing}</Text>
            </View>
          ))}

          {/* Instructions */}
          <Text style={{ fontSize: 11, fontWeight: "800", letterSpacing: 1.2, color: colors.mutedForeground, marginBottom: 14, marginTop: 28, textTransform: "uppercase" }}>
            Instructions
          </Text>
          {meal.instructions.map((step, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 14, marginBottom: 16 }}>
              <LinearGradient colors={["#F97316", "#EA580C"]} style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "900", color: "#fff" }}>{i + 1}</Text>
              </LinearGradient>
              <Text style={{ flex: 1, fontSize: 15, color: colors.foreground, lineHeight: 23 }}>{step}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Bottom action bar */}
        <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: insets.bottom + 14, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border + "50", gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <AnimatedButton
              onPress={() => { saved && savedId ? onUnsave(savedId) : onSave(meal); onClose(); }}
              style={{
                flex: 1, borderRadius: 16, paddingVertical: 15, alignItems: "center", justifyContent: "center",
                flexDirection: "row", gap: 8,
                backgroundColor: saved ? colors.surface : "#F0427A",
                borderWidth: saved ? 1 : 0, borderColor: saved ? colors.border : "transparent",
              }}
            >
              <Ionicons name={saved ? "trash-outline" : "heart"} size={17} color={saved ? colors.mutedForeground : "#fff"} />
              <Text style={{ fontSize: 15, fontWeight: "700", color: saved ? colors.foreground : "#fff" }}>
                {saved ? "Remove" : "Save to Our Meals"}
              </Text>
            </AnimatedButton>

            <AnimatedButton
              onPress={() => { onCook(); onClose(); }}
              style={{
                flex: 1, borderRadius: 16, paddingVertical: 15, alignItems: "center", justifyContent: "center",
                flexDirection: "row", gap: 7,
                backgroundColor: colors.surface,
                borderWidth: 1, borderColor: colors.border + "80",
              }}
            >
              <Ionicons name="restaurant-outline" size={17} color={colors.foreground} />
              <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>Cook Together</Text>
            </AnimatedButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function MealsScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useUser();
  const { savedMeals, loading, saveMeal, unsaveMeal } = useSavedMeals();

  const [activeFilter, setActiveFilter] = useState<MealCategory | "all">("all");
  const [modalMeal,    setModalMeal]    = useState<ModalMeal | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const openMeal  = (meal: ModalMeal) => { setModalMeal(meal); setModalVisible(true); };
  const closeMeal = () => { setModalVisible(false); setModalMeal(null); };

  const myCode = user?.inviteCode ?? "";

  const savedByMap = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const s of savedMeals) {
      if (!m[s.name]) m[s.name] = [];
      if (!m[s.name].includes(s.savedBy)) m[s.name].push(s.savedBy);
    }
    return m;
  }, [savedMeals]);

  const mySavedNames = useMemo(() =>
    new Set(savedMeals.filter(m => m.savedBy === myCode).map(m => m.name)),
  [savedMeals, myCode]);

  const bothSavedNames = useMemo(() =>
    new Set(Object.entries(savedByMap).filter(([, codes]) => codes.length >= 2).map(([name]) => name)),
  [savedByMap]);

  const getSavedId = (name: string) =>
    savedMeals.find(m => m.name === name && m.savedBy === myCode)?.id;

  const mySavedMeals = useMemo(() =>
    savedMeals.filter(m => m.savedBy === myCode),
  [savedMeals, myCode]);

  const filteredMySaved = useMemo(() =>
    activeFilter === "all" ? mySavedMeals : mySavedMeals.filter(m => m.categories.includes(activeFilter as MealCategory)),
  [mySavedMeals, activeFilter]);

  const filteredCurated = useMemo(() =>
    activeFilter === "all" ? CURATED : CURATED.filter(m => m.categories.includes(activeFilter as MealCategory)),
  [activeFilter]);

  const featured = useMemo(() =>
    filteredCurated.filter(m => !mySavedNames.has(m.name)).slice(0, 6),
  [filteredCurated, mySavedNames]);

  const allRecipes = filteredCurated;

  const handleCookTogether = (meal: ModalMeal) => {
    // Opens detail modal focused on instructions — full cook mode is a future screen
    openMeal(meal);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}>

        {/* Hero */}
        <LinearGradient
          colors={["#4A1510", "#7C2D12", "#C2410C"]}
          style={{ paddingTop: insets.top + 10, paddingBottom: 26, paddingHorizontal: 22 }}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 18 }}>
            <Pressable onPress={() => router.back()} style={{ marginRight: 12, padding: 4 }} hitSlop={12}>
              <Ionicons name="arrow-back" size={22} color="rgba(255,255,255,0.85)" />
            </Pressable>
            <Text style={{ fontSize: 11, fontWeight: "900", color: "rgba(255,255,255,0.5)", letterSpacing: 2.5, textTransform: "uppercase" }}>
              Meals Together
            </Text>
          </View>
          <Text style={{ fontSize: 30, fontWeight: "900", color: "#fff", letterSpacing: -0.8, lineHeight: 36, marginBottom: 6 }}>
            What's for dinner{"\n"}tonight?
          </Text>
          <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.6)", lineHeight: 21 }}>
            Cook together. Eat well. Build memories.
          </Text>
        </LinearGradient>

        {/* Filter pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingVertical: 14, gap: 8 }}
          style={{ backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border + "50" }}
        >
          {CATEGORY_FILTERS.map(f => {
            const active = activeFilter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setActiveFilter(f.key)}
                style={{
                  flexDirection: "row", alignItems: "center", gap: 5,
                  paddingHorizontal: 13, paddingVertical: 8, borderRadius: 22,
                  backgroundColor: active ? "#F97316" : colors.background,
                  borderWidth: 1, borderColor: active ? "#F97316" : colors.border + "60",
                }}
              >
                <Ionicons name={f.icon} size={12} color={active ? "#fff" : colors.mutedForeground} />
                <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#fff" : colors.mutedForeground }}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ paddingTop: 22 }}>

          {/* Our Saved Meals shelf */}
          {!loading && filteredMySaved.length > 0 && (
            <View style={{ marginBottom: 30 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 20, marginBottom: 14 }}>
                <Text style={{ fontSize: 18, fontWeight: "900", color: colors.foreground, letterSpacing: -0.3 }}>Our Saved Meals</Text>
                <Ionicons name="heart" size={14} color="#F0427A" />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
                {filteredMySaved.map(meal => (
                  <SavedThumb
                    key={meal.id}
                    meal={meal}
                    onPress={() => openMeal({ ...meal, isSaved: true })}
                    bothSaved={bothSavedNames.has(meal.name)}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {loading && <ActivityIndicator color={colors.mutedForeground} style={{ marginTop: 20 }} />}

          {/* Featured Tonight */}
          {featured.length > 0 && (
            <View style={{ marginBottom: 30 }}>
              <View style={{ paddingHorizontal: 20, marginBottom: 14 }}>
                <Text style={{ fontSize: 18, fontWeight: "900", color: colors.foreground, letterSpacing: -0.3 }}>Featured Tonight</Text>
                <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: 2 }}>
                  Curated for two. Designed to impress.
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
                {featured.map((meal, i) => (
                  <FeaturedCard
                    key={i}
                    meal={meal}
                    onPress={() => openMeal(meal)}
                    isSaved={mySavedNames.has(meal.name)}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {/* All Recipes */}
          <View style={{ paddingHorizontal: 18 }}>
            <View style={{ marginBottom: 18 }}>
              <Text style={{ fontSize: 18, fontWeight: "900", color: colors.foreground, letterSpacing: -0.3 }}>
                {activeFilter === "all"
                  ? "All Recipes"
                  : (CATEGORY_FILTERS.find(f => f.key === activeFilter)?.label ?? "Recipes")}
              </Text>
              <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: 2 }}>
                {allRecipes.length} recipe{allRecipes.length !== 1 ? "s" : ""} · Tap to view & save
              </Text>
            </View>

            {allRecipes.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 52 }}>
                <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", marginBottom: 14, borderWidth: 1, borderColor: colors.border + "60" }}>
                  <Ionicons name="restaurant-outline" size={28} color={colors.mutedForeground} />
                </View>
                <Text style={{ fontSize: 17, fontWeight: "700", color: colors.foreground, marginBottom: 6 }}>Nothing here yet</Text>
                <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: "center" }}>
                  Try a different filter above.
                </Text>
              </View>
            ) : (
              allRecipes.map((meal, i) => (
                <LargeMealCard
                  key={i}
                  meal={meal}
                  onPress={() => openMeal(meal)}
                  onSave={() => saveMeal(meal)}
                  onUnsave={() => { const id = getSavedId(meal.name); if (id) unsaveMeal(id); }}
                  onCook={() => handleCookTogether(meal)}
                  savedId={getSavedId(meal.name)}
                  bothSaved={bothSavedNames.has(meal.name)}
                  colors={colors}
                />
              ))
            )}
          </View>
        </View>
      </ScrollView>

      <MealDetailModal
        meal={modalMeal}
        visible={modalVisible}
        onClose={closeMeal}
        onSave={m => saveMeal(m)}
        onUnsave={id => unsaveMeal(id)}
        onCook={() => {}}
        savedId={modalMeal ? getSavedId(modalMeal.name) : undefined}
        colors={colors}
      />
    </View>
  );
}
