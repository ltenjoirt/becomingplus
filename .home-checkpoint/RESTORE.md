# Home screen checkpoint

Exact snapshot of the Home screen taken before the "Today's Priorities" grid
redesign experiment.

- **File saved:** `.home-checkpoint/index.tsx.bak`
- **Original:** `app/(tabs)/index.tsx`
- Saved as `.bak` so it is NOT compiled by TypeScript or picked up as an
  expo-router route. Nothing was deleted.

## Restore with one prompt

Say: **"Restore the Home checkpoint."**

That runs:

```
cp .home-checkpoint/index.tsx.bak "app/(tabs)/index.tsx"
```

…which reverts the Home screen (and the Today's Priorities carousel) to this
exact version — all components, layout, spacing, animations, and logic.

Only `app/(tabs)/index.tsx` is changed by the redesign, so restoring this one
file fully reverts the experiment.
