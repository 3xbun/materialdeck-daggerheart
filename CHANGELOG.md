# Changelog

## 0.1.1

Fixes from the first live test.

* Domain cards / features / inventory: replace the shared offset browser with a
  per-button **Item Index**, so every button can point at its own card, feature
  or item. Indexes past the end of the list show `n/total`.
* Hit points, stress, hope, armor and fear no longer draw a stray box in
  `Number` mode — the `uses` overlay is only sent for `Box` / `Bar`.
* Features mode now lists feature items (the abilities granted by an ancestry,
  community, class or subclass) instead of the granting container items, and
  filters by source: ancestry / community / class / subclass / other.

## 0.1.0

Initial release.

* Token action: hit points, stress, hope, armor, evasion, proficiency, traits,
  damage thresholds, gold, level, scars and the world fear tracker.
* Token action press/hold: condition toggling and duality trait rolls.
* Domain cards mode: browse the loadout (optionally the vault) and use cards,
  hold to move a card to/from the vault (recall cost is paid by the system).
* Features mode: ancestry, community, class, subclass and feature items.
* Inventory mode: weapons, armor, consumables and loot; equip on hold.
* Other action: page-wide roll modifier, fear tracker (permission controlled)
  and short/long rest dialogs.
