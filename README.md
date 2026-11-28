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
| Armor | `system.armorScore` (equipped armor marks) |
| Evasion | `system.evasion` |
| Proficiency | `system.proficiency` |
| Trait | one of the six traits (select below) |
| Damage Thresholds | major / severe (both, or one) |
| Gold | coins / handfuls / bags / chests |
| Level | `system.levelData.level.current` |
| Scars | `system.scars` |
| Fear | the world fear tracker (GM managed) |

Settings:

* **Display mode** – `Number`, `Box` or `Bar` for the pooled resources
  (hit points, stress, hope, armor, fear).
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

Browses the character's domain card loadout.

* **Filter** – all loadout cards, or only one item type (not very useful here).
* **Include Vault Cards** – also browse cards in the vault. Pressing a vault
  card recalls it, paying its recall cost through the system's dialog.
* **Offset** – set this button as the browsing button (`Offset` filter) to move
  through the list. `Set` jumps to a position, `Increase/Decrease` moves by the
  configured value; the button shows the current position (`2/5`).

On the item button: **press** uses the card, **hold** moves it to/from the
vault.

### Mode: Features

Same list behaviour for ancestry, community, class, subclass and feature items
(including beastforms and transformations). **Press** uses the feature,
**hold** posts it to chat.

### Mode: Inventory

Same list behaviour for weapons, armor, consumables and loot.

* **Press** – weapons, consumables and loot are used; armor is equipped or
  unequipped.
* **Hold** – weapons and armor are equipped or unequipped.
* Armor buttons show remaining armor marks as a box; weapons and consumables
  show their charges/uses when the system tracks them.

The list is sorted by item type, then name, so browsing order stays stable when
you equip things.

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

* v0.1.0 has been verified with an offline harness that stubs Foundry and the
  Material Deck API (`npm test`); it has not yet been smoke-tested in a live
  Foundry v14 world.
* Daggerheart 2.x is the tested target. The Daggerheart 1.x line (Foundry v13)
  is untested; the module declares Foundry 13+ so it can be installed there,
  but bugs specific to 1.x will be treated as best-effort.
* No wound/defeated token overlays yet (Daggerheart uses thresholds rather than
  a hit point percentage).
* The module only touches the `token` and `other` actions; audio, combat
  tracker and scene actions keep Material Deck's core behaviour.

## License

MIT. See [LICENSE](LICENSE). Daggerheart and Material Deck are the property of
their respective owners.
