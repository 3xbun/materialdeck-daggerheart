# Material Deck - Daggerheart

Adds [Daggerheart](https://foundryvtt.com/packages/daggerheart) support to
[Material Deck](https://foundryvtt.com/packages/materialdeck-premium).

This module is a Material Deck **system module**: it extends Material Deck's
Stream Deck actions with Daggerheart specific stats, domain cards, features,
inventory handling and the world fear tracker.

> Requires Foundry VTT v13+ (Daggerheart 2.x requires v14), Daggerheart 2.x and
> Material Deck Premium 2.2+.

## Installation

Install the module with this manifest URL:

```
https://github.com/3xbun/materialdeck-daggerheart/releases/latest/download/module.json
```

Or drop the `materialdeck-daggerheart` folder into your Foundry
`Data/modules/` directory. Enable both **Material Deck** and
**Material Deck - Daggerheart** in your world.

## Token action

The token action gains four modes. Pick the mode in the Stream Deck property
inspector; the Daggerheart settings appear below it.

### Mode: Token

Shows one Daggerheart stat on the button:

| Stat | Source |
| --- | --- |
| Hit Points | `system.resources.hitPoints` |
| Stress | `system.resources.stress` |
| Hope | `system.resources.hope` |
| Armor | `system.armorScore` (armor marks used / max) |
| Evasion | `system.evasion` |
| Proficiency | `system.proficiency` |
| Trait | one of the six traits (select below) |
| Damage Thresholds | major / severe (both, or one) |
| Gold | coins / handfuls / bags / chests |
| Level | `system.levelData.level.current` |
| Scars | `system.scars` |
| Fear | the world fear tracker (GM managed) |

Settings:

* **Mode** – `Number` (plain `5/6` text), `Box` or `Bar` for the pooled
  resources (hit points, stress, hope, armor, fear). No `uses` overlay is sent
  in number mode, so the button stays clean.
* **Colours follow Daggerheart's counted-up resources** – hit points, stress,
  armor marks and fear are all *used up*, so `0/8` is untouched and the
  box/bar is green at 0 used, red when fully used. The label always shows the
  sheet's `used/max` reading. **Hope** is the exception: it is spent and more is
  better, so it has no gradient — it fills the button in golden yellow
  (#FFD700) instead of drawing a box or bar.
* **Trait / Thresholds / Currency** – which trait, which threshold and which
  coin type to show.
* **On press / On hold** – `Toggle Condition` or `Trait Roll`.
  * *Toggle Condition* toggles a Daggerheart condition (or removes all
    conditions) and colours the button border while the condition is active.
  * *Trait Roll* performs a duality roll with the selected trait. The roll
    modifier can be `Default` (following the page-wide modifier button), or a
    fixed `Normal` / `Advantage` / `Disadvantage`. Enable **Show Roll Dialog**
    to open the system's roll dialog; when it is off the roll is made
    immediately, which is the usual choice for a physical button.

### Mode: Domain Cards

Shows one domain card of the character, selected by **Item Index**.

* **Item Index** – which card this button shows, `0` = the first card in the
  list. Give each button of this mode its own index (0, 1, 2, …) to get one
  button per loadout slot. Cards are sorted by level, then name.
* **Include Vault Cards** – also list cards in the vault. Pressing a vault card
  recalls it, paying its recall cost through the system's dialog.
* **Filter** – all cards, or only one item type, or **Pager (Browse)**.
* **Pager (Browse)** – turns this button into a pager for every button of the
  mode. **Press** = next page, **hold** or **dial left** = previous page; the
  button shows `page/pages`. Set **Items Per Page** to the number of item
  buttons in the row (e.g. 5) and **Page Step** to how many pages one press
  moves. Item buttons then show `index + page × itemsPerPage`.

**Press** uses the card, **hold** moves it to/from the vault. A button whose
index is past the end of the list shows `n/total` and does nothing, so an empty
slot is easy to spot.

### Mode: Features

Lists the character's **feature items** — the actual abilities granted by an
ancestry, community, class or subclass ("High Stamina", "Adaptability", …), not
the ancestry/community/class containers themselves.

* **Filter** – all features, or only ancestry / community / class / subclass
  features, or features with no source (`Other`).
* **Item Index** – which feature this button shows (0-based). Features are
  sorted by source (ancestry, community, class, subclass, other), then name, so
  index 0–1 of a human character are that ancestry's two features.

**Press** uses the feature, **hold** posts it to chat.

### Mode: Inventory

Lists weapons, armor, consumables and loot.

* **Filter** – all items, or only one item type.
* **Item Index** – which item this button shows (0-based), sorted by item type
  (weapon, armor, consumable, loot), then name.
* **Press** – weapons, consumables and loot are used; armor is equipped or
  unequipped.
* **Hold** – weapons and armor are equipped or unequipped.
* Armor buttons show remaining armor marks as a box; weapons and consumables
  show their charges/uses when the system tracks them.

## Other action

| Function | Behaviour |
| --- | --- |
| **Set Roll Modifier** | Sets the modifier of the next duality roll (`Normal` / `Advantage` / `Disadvantage`) and can reset to a value after use. Trait roll buttons set to `Default` follow this. |
| **Fear Tracker** | Shows the world fear tracker; press (and optionally hold) increases or decreases fear. Requires the *Daggerheart → Fear Tracker* permission. |
| **Rest** | Opens the Daggerheart downtime dialog: press for a short rest, hold for a long rest. |

## Permissions

The module registers one permission category:

* `Daggerheart → Fear Tracker` (default: GM only) – allows changing the world
  fear tracker from the deck.

## Development

```bash
npm test          # offline harness: stubs Foundry + Material Deck, exercises every action
```

`test/harness.mjs` builds a Daggerheart character, walks every setting, and
runs every button action (stats, conditions, trait rolls, card/inventory
browsing, fear, rests) against the stubs. It also fails when a localization key
used by the module is missing from `lang/en.json`.

### Layout

```
materialdeck-daggerheart.js      entry point + registerSystem
helpers.js                       localization, items, fear, roll modifiers
actions/token.js                 token action: modes + settings
actions/tokenModes/tokenMode.js  stat + press/hold behaviour
actions/tokenModes/listMode.js   domain cards / features / inventory
actions/other.js                 roll modifier, fear, rests
```

### API notes (Daggerheart 2.x)

* Stats live under `actor.system.resources`, `actor.system.armorScore`,
  `actor.system.traits.<trait>.value`, `actor.system.damageThresholds`.
* Rolls: `actor.rollTrait(trait, { roll: { type: 'trait', trait, advantage } })`
  where `advantage` is `1` / `0` / `-1`. Passing `event: { shiftKey: true }`
  skips the system's roll dialog.
* Items: `item.use({ shiftKey: true })` runs the first action without the action
  selection dialog; `item.system.toggleVault(null, toVault, isRecall)` moves
  domain cards and pays the recall cost.
* Fear is a world setting (`game.settings.get('daggerheart', 'ResourcesFear')`)
  changed through `ui.resources.updateFear(value)`.
* Rests: `new game.system.api.applications.dialogs.Downtime(actor, shortRest)`
  and render it.

## Status and limitations

* v0.1.4 counts armor marks as used (green at 0 used, red at full), matching the
  sheet and the system's `updateArmorValue`.
* v0.1.3 inverts the colour scale for counted-up resources (hit points, stress,
  fear) and gives hope a golden fill.
* v0.1.2 adds working paging (press/hold/dial), shows the stat icon only when
  `Display → Icon` is set to `Stat`, and renames the other-action functions to
  `dhRollMode` / `dhFear` / `dhRest` so they no longer collide with Material
  Deck's own `SetMessageMode` option (`That` collision made the button do two
  things at once).
* v0.1.1 fixed the three issues reported from the first live test: card
  browsing (index per button), the stray box on hit points/hope and the
  features list showing ancestry/community instead of the real feature items.
* v0.1.0 has been verified with an offline harness that stubs Foundry and the
  Material Deck API (`npm test`); it has not yet been smoke-tested in a live
  Foundry v14 world.
* Daggerheart 2.x is the tested target. The Daggerheart 1.x line (Foundry v13)
  is untested; the module declares Foundry 13+ so it can be installed there,
  but bugs specific to 1.x will be treated as best-effort.
* No wound/defeated token overlays yet (Daggerheart uses thresholds rather than
  a hit point percentage).
* Paging state is kept in memory, so a page resets to 1 after a browser reload.
* The module only touches the `token` and `other` actions; audio, combat
  tracker and scene actions keep Material Deck's core behaviour.

## License

MIT. See [LICENSE](LICENSE). Daggerheart and Material Deck are the property of
their respective owners.
