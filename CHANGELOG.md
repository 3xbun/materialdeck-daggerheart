# Changelog

## 0.1.4

* Armor marks are counted up like hit points and stress: `armor.current` is the
  number of marks *used* (the system's `updateArmorValue` increases it when you
  spend armor and resets it to 0 on a rest), so the armor box is now green at
  0 used and red when fully used, labelled `used/max`. This applies to the armor
  stat and to armor items in the inventory mode.

## 0.1.3

* Hit points, stress and fear are counted up (0 marks = healthy), so the box/bar
  colour scale is inverted: green at 0 marked, red when fully marked. The label
  keeps the sheet's `marked/max` reading (for example `0/8`).
* Armor is *not* inverted: it counts the marks you have left, so full armor is
  still green.
* Hope ignores the gradient and fills the button in golden yellow (`#FFD700`).

## 0.1.2

Built against the Material Deck 2.3.0 source.

* Paging works: a button with the **Pager (Browse)** filter advances the page
  for every item button of that mode (press = next, hold / dial left =
  previous). The v0.1.0 refresh walked `deviceManager.devices`, which is a Map
  — the array Material Deck actually iterates is `deviceManager.deviceArray`.
* Stat icons are only shown when `Display → Icon` is set to `Stat`; the core
  default is the token portrait.
* `Bar` display keeps the numeric `current/max` text next to the bar.
* Border colours now use Material Deck's own `colors.on` / `colors.off`.
* Other action: functions renamed to `dhRollMode` / `dhFear` / `dhRest`. The
  old `rollMode` value collided with Material Deck's built-in *Set Message
  Mode* function, so selecting it ran both behaviours.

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
