/**
 * Offline harness for the Material Deck - Daggerheart module.
 *
 * Foundry/Material Deck can't run in Node, so this file stubs the parts of the
 * Foundry and Material Deck API that the module touches, then exercises every
 * setting and every button action against a realistic Daggerheart character.
 *
 * Run with: node test/harness.mjs
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------------ */
/* Minimal assertions                                                  */
/* ------------------------------------------------------------------ */

let passed = 0;
const failures = [];

let queue = Promise.resolve();

function check(name, fn) {
    queue = queue.then(async () => {
        try {
            await fn();
            passed++;
        } catch (err) {
            failures.push(`${name}: ${err.message}`);
        }
    });
    return queue;
}

function assert(cond, message) {
    if (!cond) throw new Error(message);
}

function assertEqual(actual, expected, message) {
    if (actual !== expected) throw new Error(`${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
}

async function checkAsync(name, fn) {
    return check(name, fn);
}

/* ------------------------------------------------------------------ */
/* Localization                                                        */
/* ------------------------------------------------------------------ */

const lang = JSON.parse(await readFile(path.join(ROOT, 'lang/en.json'), 'utf8'));
const missingKeys = new Set();

function lookup(key) {
    const parts = key.split('.');
    let node = lang;
    for (const part of parts) {
        if (node === undefined || node === null) break;
        node = node[part];
    }
    return typeof node === 'string' ? node : undefined;
}

const i18n = {
    localize(key) {
        if (!String(key).startsWith('MATERIALDECK_DAGGERHEART.')) return key;
        const value = lookup(key);
        if (value === undefined) {
            missingKeys.add(key);
            return key;
        }
        return value;
    },
    format(key, data) {
        if (!String(key).startsWith('MATERIALDECK_DAGGERHEART.')) return data ? key : key;
        const value = lookup(key);
        if (value === undefined) {
            missingKeys.add(key);
            return key;
        }
        return data ? value.replace(/\{(\w+)\}/g, (m, k) => data[k] ?? m) : value;
    }
};

/* ------------------------------------------------------------------ */
/* Foundry / Material Deck stubs                                       */
/* ------------------------------------------------------------------ */

const hooks = {};
const calls = {
    rollTrait: [],
    statusToggles: [],
    deletedEffects: [],
    itemUse: [],
    itemUpdate: [],
    itemChat: [],
    vault: [],
    updateFear: [],
    downtime: [],
    buttonUpdates: []
};

globalThis.Hooks = {
    once(name, cb) {
        hooks[name] = cb;
    },
    on() {}
};

globalThis.CONFIG = {
    DH: {
        ACTOR: {
            abilities: {
                agility: { label: 'Trait agility' },
                strength: { label: 'Trait strength' },
                finesse: { label: 'Trait finesse' },
                instinct: { label: 'Trait instinct' },
                presence: { label: 'Trait presence' },
                knowledge: { label: 'Trait knowledge' }
            }
        }
    },
    statusEffects: [
        { id: 'vulnerable', name: 'Vulnerable', img: 'icons/svg/vulnerable.svg' },
        { id: 'hidden', name: 'Hidden', img: 'icons/svg/hidden.svg' },
        { id: 'restrained', name: 'Restrained', img: 'icons/svg/restrained.svg' }
    ]
};

class Downtime {
    constructor(actor, shortRest) {
        calls.downtime.push({ actor, shortRest });
    }
    render() {
        return this;
    }
}

const game = {
    i18n,
    user: { isGM: true, character: null },
    modules: new Map([['materialdeck-daggerheart', { version: '0.1.0', manifest: 'https://example.com/module.json' }]]),
    settings: {
        get(scope, key) {
            if (key === 'ResourcesFear') return 4;
            return undefined;
        }
    },
    system: {
        settings: { homebrew: { maxFear: 12 } },
        api: { applications: { dialogs: { Downtime } } }
    }
};
globalThis.game = game;

globalThis.ui = {
    notifications: { info() {}, warn() {}, error() {} },
    resources: {
        updateFear(value) {
            calls.updateFear.push(value);
        }
    }
};

class ModeSwitcher {
    constructor(defaultValue, hook) {
        this.defaultValue = defaultValue;
        this.hook = hook;
        this.value = defaultValue;
    }
    get() {
        return this.value;
    }
    set(value, reset) {
        this.value = !value || value === 'default' ? this.defaultValue : value;
        if (reset && reset !== 'none') this.value = reset;
    }
}

let registeredSystem = null;

globalThis.materialDeck = {
    holdTime: 1000,
    Helpers: {
        ModeSwitcher,
        getButtonAction: data => (data?.action ?? 'token').split('.').pop(),
        getButtonSettings: data => data?.payload?.settings ?? {}
    },
    streamDeck: {
        deviceManager: {
            deviceArray: []
        }
    },
    permissions: {
        getPermission: () => true,
        getPermissions: () => true,
        permissions: []
    },
    registerSystem(payload) {
        registeredSystem = payload;
    }
};

/* ------------------------------------------------------------------ */
/* Fake Daggerheart documents                                          */
/* ------------------------------------------------------------------ */

function makeItem(data) {
    const item = {
        id: data.id ?? data.name,
        uuid: `Actor.actor1.Item.${data.id ?? data.name}`,
        name: data.name,
        type: data.type,
        img: `icons/${data.type}.svg`,
        system: { actionsList: [{ id: 'action' }], ...(data.system ?? {}) },
        use: async options => calls.itemUse.push({ item: item.name, options }),
        update: async changes => calls.itemUpdate.push({ item: item.name, changes }),
        toChat: async () => calls.itemChat.push(item.name)
    };
    if (data.system?.toggleVault !== false && item.type === 'domainCard') {
        item.system.toggleVault = async (event, toVault, isRecall) => calls.vault.push({ item: item.name, toVault, isRecall });
    }
    return item;
}

function makeActor() {
    const items = [
        makeItem({ name: 'Shortsword', type: 'weapon', system: { equipped: true, burden: 'oneHanded', resource: { value: null, max: null } } }),
        makeItem({ name: 'Longbow', type: 'weapon', system: { equipped: false, burden: 'twoHanded', resource: { value: null, max: null } } }),
        makeItem({ name: 'Leather Armor', type: 'armor', system: { equipped: true, armor: { current: 2, max: 3 } } }),
        makeItem({ name: 'Chainmail', type: 'armor', system: { equipped: false, armor: { current: 4, max: 4 } } }),
        makeItem({ name: 'Potion of Healing', type: 'consumable', system: { resource: { value: 1, max: 3 } } }),
        makeItem({ name: 'Rope', type: 'loot', system: { actionsList: [] } }),
        makeItem({ name: 'Rune Ward', type: 'domainCard', system: { level: 1, inVault: false, recallCost: 1, isVaultSupressed: false } }),
        makeItem({ name: 'Arcane Reflection', type: 'domainCard', system: { level: 3, inVault: false, recallCost: 0, isVaultSupressed: false } }),
        makeItem({ name: 'Vaulted Sigil', type: 'domainCard', system: { level: 2, inVault: true, recallCost: 2, isVaultSupressed: false } }),
        makeItem({ name: 'Clank', type: 'ancestry', system: {} }),
        makeItem({ name: 'Ridgeborne', type: 'community', system: {} }),
        makeItem({ name: 'Bard', type: 'class', system: {} }),
        makeItem({ name: 'Troubadour', type: 'subclass', system: {} }),
        makeItem({ name: 'High Stamina', type: 'feature', system: { granter: { type: 'ancestry' } } }),
        makeItem({ name: 'Adaptability', type: 'feature', system: { granter: { type: 'ancestry' } } }),
        makeItem({ name: 'Rally', type: 'feature', system: { granter: { type: 'class' } } }),
        makeItem({ name: 'Battle Cry', type: 'feature', system: { actionsList: [], granter: { type: 'subclass' } } })
    ];

    return {
        id: 'actor1',
        name: 'Kestrel',
        type: 'character',
        items,
        effects: [{ id: 'eff1' }],
        statuses: new Set(['hidden']),
        system: {
            resources: {
                hitPoints: { value: 5, max: 6 },
                stress: { value: 2, max: 6 },
                hope: { value: 3, max: 6 }
            },
            armorScore: { value: 2, max: 3 },
            evasion: 12,
            proficiency: 2,
            scars: 1,
            traits: {
                agility: { value: 2 },
                strength: { value: 0 },
                finesse: { value: 1 },
                instinct: { value: -1 },
                presence: { value: 1 },
                knowledge: { value: 0 }
            },
            damageThresholds: { major: 7, severe: 14 },
            gold: { coins: 3, handfuls: 2, bags: 0, chests: 0 },
            levelData: { level: { current: 2 } },
            unequipBeforeEquip: async () => {}
        },
        rollTrait: async (trait, options) => calls.rollTrait.push({ trait, options }),
        toggleStatusEffect: async id => calls.statusToggles.push(id),
        deleteEmbeddedDocuments: async (type, ids) => calls.deletedEffects.push({ type, ids })
    };
}

/* ------------------------------------------------------------------ */
/* Settings helpers                                                    */
/* ------------------------------------------------------------------ */

const CORE_SETTING_IDS = ['mode', 'function', 'tokenMode.stats.mode', 'tokenMode.keyUp.mode',
    'tokenMode.hold.mode', 'colors-table', 'pause.mode', 'color-wrapper'];

function flattenSettings(settings, out = []) {
    for (const setting of settings) {
        if (setting.id) out.push(setting);
        if (setting.settings) flattenSettings(setting.settings, out);
        if (setting.prependRows) {
            for (const row of setting.prependRows)
                for (const cell of row) if (cell.id) out.push(cell);
        }
        if (setting.rows) {
            for (const row of setting.rows)
                for (const cell of row) if (cell.id) out.push(cell);
        }
    }
    return out;
}

/* ------------------------------------------------------------------ */
/* Module under test                                                   */
/* ------------------------------------------------------------------ */

const { tokenAction } = await import(path.join(ROOT, 'actions/token.js'));
const { otherAction } = await import(path.join(ROOT, 'actions/other.js'));
const { Helpers } = await import(path.join(ROOT, 'helpers.js'));
await import(path.join(ROOT, 'materialdeck-daggerheart.js'));

/* ------------------------------------------------------------------ */
/* Tests                                                               */
/* ------------------------------------------------------------------ */

// 1. Registration
check('MaterialDeck_Ready hook is registered', () => assert(typeof hooks.MaterialDeck_Ready === 'function', 'hook missing'));
hooks.MaterialDeck_Ready();

check('registerSystem payload', () => {
    assert(registeredSystem, 'registerSystem was not called');
    assertEqual(registeredSystem.systemId, 'daggerheart', 'systemId');
    assertEqual(registeredSystem.moduleId, 'materialdeck-daggerheart', 'moduleId');
    assertEqual(registeredSystem.version, '0.1.0', 'version');
    assertEqual(registeredSystem.actions.length, 2, 'action count');
    assert(registeredSystem.actions.some(a => a.id === 'token'), 'token action missing');
    assert(registeredSystem.actions.some(a => a.id === 'other'), 'other action missing');
    assert(Array.isArray(registeredSystem.permissions), 'permissions missing');
    assertEqual(registeredSystem.permissions[0].permissions[0].id, 'Fear', 'fear permission id');
});

check('roll mode switcher initialized', () => {
    assert(Helpers.rollMode instanceof ModeSwitcher, 'rollMode not initialized');
    assertEqual(Helpers.rollMode.get(), 'normal', 'default roll mode');
});

// 2. Settings integrity
const tokenSettings = flattenSettings(tokenAction.settingsConfig());
const otherSettings = flattenSettings(otherAction.settingsConfig());
const allIds = new Set([...CORE_SETTING_IDS, ...tokenSettings.map(s => s.id), ...otherSettings.map(s => s.id)]);

check('token settings have unique ids', () => {
    const seen = new Set();
    for (const setting of tokenSettings) {
        assert(!seen.has(setting.id), `duplicate setting id ${setting.id}`);
        seen.add(setting.id);
    }
});

check('other settings have unique ids', () => {
    const seen = new Set();
    for (const setting of otherSettings) {
        assert(!seen.has(setting.id), `duplicate setting id ${setting.id}`);
        seen.add(setting.id);
    }
});

check('wrappers end with -wrapper', () => {
    for (const setting of [...tokenSettings, ...otherSettings])
        if (setting.type === 'wrapper') assert(setting.id.endsWith('-wrapper'), `${setting.id} must end with -wrapper`);
});

check('visibility references existing settings', () => {
    for (const setting of [...tokenSettings, ...otherSettings]) {
        const rules = setting.visibility;
        if (!rules) continue;
        for (const rule of rules.showOn ?? []) {
            for (const key of Object.keys(rule))
                assert(allIds.has(key), `${setting.id} references unknown setting ${key}`);
        }
    }
});

check('select settings have options', () => {
    for (const setting of [...tokenSettings, ...otherSettings]) {
        if (setting.type !== 'select') continue;
        assert(Array.isArray(setting.options) && setting.options.length > 0, `${setting.id} has no options`);
        for (const option of setting.options)
            assert(option.value !== undefined && option.label !== undefined, `${setting.id} has an incomplete option`);
    }
});

check('mode append options', () => {
    const mode = tokenSettings.find(s => s.id === 'mode');
    assertEqual(mode.appendOptions.length, 3, 'mode append options');
    const fn = otherSettings.find(s => s.id === 'function');
    assertEqual(fn.appendOptions.length, 3, 'function append options');
});

// 3. Token stats
const actor = makeActor();
const baseSettings = {
    mode: 'token',
    display: { icon: 'stats' },
    colors: { on: '#00FF00', system: { on: '#00FF00', off: '#FF0000' } },
    tokenMode: {
        stats: { mode: 'HP', modeDisplay: 'nr', trait: 'agility', thresholds: { mode: 'both' }, currency: 'all' },
        keyUp: { mode: 'none' },
        hold: { mode: 'none' }
    }
};

function settingsFor(patch = {}) {
    const settings = structuredClone(baseSettings);
    Object.assign(settings.tokenMode.stats, patch.stats ?? {});
    if (patch.keyUp) settings.tokenMode.keyUp = patch.keyUp;
    if (patch.hold) settings.tokenMode.hold = patch.hold;
    return settings;
}

const expectedStats = {
    HP: '5/6',
    Stress: '2/6',
    Hope: '3/6',
    Armor: '2/3',
    Evasion: '12',
    Proficiency: '2',
    Trait: '+2',
    Thresholds: '7 / 14',
    Gold: '3c 2h',
    Level: '2',
    Scars: '1',
    Fear: '4/12'
};

for (const [mode, expected] of Object.entries(expectedStats)) {
    check(`stat ${mode}`, () => {
        const settings = settingsFor({ stats: { mode } });
        const actions = tokenAction.buttonActions(settings);
        assertEqual(actions.update.length, 1, `${mode} update action`);
        assertEqual(actions.update[0].source, 'stats', `${mode} update source`);
        const result = actions.update[0].run({ actor, settings, actionType: 'update', colors: settings.colors, display: settings.display });
        assertEqual(result.text, expected, `${mode} text`);
    });
}

check('stat Thresholds major/severe', () => {
    const settings = settingsFor({ stats: { mode: 'Thresholds', thresholds: { mode: 'severe' } } });
    const result = tokenModeUpdate(settings);
    assertEqual(result.text, 'Severe: 14', 'severe text');
});

check('stat Gold single currency', () => {
    const settings = settingsFor({ stats: { mode: 'Gold', currency: 'handfuls' } });
    assertEqual(tokenModeUpdate(settings).text, '2', 'handfuls text');
});

check('stat number mode sends no uses (no stray box)', () => {
    for (const mode of ['HP', 'Stress', 'Hope', 'Armor']) {
        const result = tokenModeUpdate(settingsFor({ stats: { mode } }));
        assertEqual(result.options.uses, undefined, `${mode} must not send uses in number mode`);
    }
});

check('stat HP box mode has uses', () => {
    const settings = settingsFor({ stats: { mode: 'HP', modeDisplay: 'box' } });
    const result = tokenModeUpdate(settings);
    assertEqual(result.options.uses.available, 1, 'remaining (6 - 5 marked) drives the colour');
    assertEqual(result.options.uses.maximum, 6, 'maximum');
    assertEqual(result.options.uses.text, '5/6', 'label shows marked/max like the sheet');
    assertEqual(result.options.uses.box, true, 'box');
});

function actorWith(patch) {
    return {
        ...actor,
        system: { ...actor.system, resources: { ...actor.system.resources, ...patch } }
    };
}

check('hit points are green when nothing is marked', () => {
    const settings = settingsFor({ stats: { mode: 'HP', modeDisplay: 'box' } });
    const fresh = actorWith({ hitPoints: { value: 0, max: 6 } });
    const result = tokenModeUpdate(settings, fresh);
    assertEqual(result.options.uses.available, 6, 'full health = maximum available for the colour');
    assertEqual(result.options.uses.text, '0/6', 'label stays count-up');
});

check('hit points are red when fully marked', () => {
    const settings = settingsFor({ stats: { mode: 'HP', modeDisplay: 'box' } });
    const dying = actorWith({ hitPoints: { value: 6, max: 6 } });
    assertEqual(tokenModeUpdate(settings, dying).options.uses.available, 0, 'no health left');
});

check('stress is counted up too', () => {
    const settings = settingsFor({ stats: { mode: 'Stress', modeDisplay: 'box' } });
    const result = tokenModeUpdate(settings);
    assertEqual(result.options.uses.available, 4, '6 - 2 marked');
    assertEqual(result.options.uses.text, '2/6', 'label');
});

check('armor marks are counted up too', () => {
    const settings = settingsFor({ stats: { mode: 'Armor', modeDisplay: 'box' } });
    const result = tokenModeUpdate(settings);
    assertEqual(result.options.uses.available, 1, '3 - 2 used marks');
    assertEqual(result.options.uses.maximum, 3, 'armor max');
    assertEqual(result.options.uses.text, '2/3', 'label shows used/max');
});

check('hope uses a gold fill instead of a colour scale', () => {
    const settings = settingsFor({ stats: { mode: 'Hope', modeDisplay: 'box' } });
    const result = tokenModeUpdate(settings);
    assertEqual(result.options.uses.heart, '#FFD700', 'gold');
    assertEqual(result.options.uses.available, 3, 'hope not inverted');
    assertEqual(result.options.uses.box, undefined, 'no box for hope');
    assertEqual(result.options.uses.bar, undefined, 'no bar for hope');
});

check('fear is inverted (high fear is dangerous)', () => {
    const settings = settingsFor({ stats: { mode: 'Fear', modeDisplay: 'box' } });
    const result = tokenModeUpdate(settings);
    assertEqual(result.options.uses.available, 8, '12 - 4');
    assertEqual(result.options.uses.text, '4/12', 'label');
});

check('stat bar mode keeps the numbers as text', () => {
    const settings = settingsFor({ stats: { mode: 'HP', modeDisplay: 'bar' } });
    const result = tokenModeUpdate(settings);
    assertEqual(result.text, '5/6', 'bar text');
    assertEqual(result.options.uses.bar, true, 'bar flag');
    assertEqual(result.options.uses.available, 1, 'bar fills with the remainder');
});

check('stat without actor does not throw', () => {
    const settings = settingsFor({ stats: { mode: 'Stress' } });
    const result = tokenModeUpdate(settings, null);
    assertEqual(result.text, '', 'empty text');
});

check('unknown stat mode registers no action', () => {
    const settings = settingsFor({ stats: { mode: 'somethingElse' } });
    assertEqual(tokenAction.buttonActions(settings).update.length, 0, 'update actions');
});

function tokenModeUpdate(settings, target = actor) {
    const actions = tokenAction.buttonActions(settings);
    return actions.update[0].run({ actor: target, settings, actionType: 'update', colors: settings.colors, display: settings.display });
}

// 4. Token press actions
check('condition press toggles status', async () => {
    const settings = settingsFor({ keyUp: { mode: 'condition', condition: { condition: 'vulnerable' } } });
    const actions = tokenAction.buttonActions(settings);
    assertEqual(actions.keyUp.length, 1, 'keyUp action');
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    assertEqual(calls.statusToggles.at(-1), 'vulnerable', 'toggled condition');
});

check('condition press removeAll deletes effects', async () => {
    const settings = settingsFor({ keyUp: { mode: 'condition', condition: { condition: 'removeAll' } } });
    const actions = tokenAction.buttonActions(settings);
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    assertEqual(calls.deletedEffects.at(-1).ids.length, 1, 'deleted effects');
});

check('condition update shows border color', () => {
    const settings = settingsFor({ keyUp: { mode: 'condition', condition: { condition: 'hidden' } } });
    settings.display = { icon: 'onPress' };
    const result = tokenAction.buttonActions(settings).update[1].run({
        actor, settings, actionType: 'update', colors: settings.colors, display: settings.display
    });
    assertEqual(result.options.borderColor, '#00FF00', 'active condition border');
    assert(result.icon.length > 0, 'condition icon');
});

check('trait roll press', async () => {
    const settings = settingsFor({ keyUp: { mode: 'roll', roll: { mode: 'advantage', trait: 'presence', dialog: false } } });
    const actions = tokenAction.buttonActions(settings);
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    const call = calls.rollTrait.at(-1);
    assertEqual(call.trait, 'presence', 'trait');
    assertEqual(call.options.roll.advantage, 1, 'advantage');
    assertEqual(call.options.event.shiftKey, true, 'dialog skipped');
});

check('trait roll uses page setting by default', async () => {
    Helpers.rollMode.set('disadvantage');
    const settings = settingsFor({ keyUp: { mode: 'roll', roll: { mode: 'default', trait: 'agility', dialog: true } } });
    const actions = tokenAction.buttonActions(settings);
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    const call = calls.rollTrait.at(-1);
    assertEqual(call.options.roll.advantage, -1, 'disadvantage');
    assertEqual(call.options.event, undefined, 'dialog shown');
    Helpers.rollMode.set('normal');
});

check('hold action uses hold settings', () => {
    const settings = settingsFor({ hold: { mode: 'roll', roll: { mode: 'normal', trait: 'strength' } } });
    const actions = tokenAction.buttonActions(settings);
    assertEqual(actions.hold.length, 1, 'hold action');
    assertEqual(actions.hold[0].delay, 1000, 'hold delay');
});

// 5. List modes
function listSettings(mode, extra = {}) {
    return {
        mode,
        display: { icon: 'stats' },
        colors: { on: '#00FF00', off: '#FF0000' },
        [mode]: { mode: 'any', index: '0', includeVault: false, ...extra }
    };
}

function listUpdate(mode, extra = {}, target = actor) {
    const settings = listSettings(mode, extra);
    return tokenAction.buttonActions(settings).update[0].run({
        actor: target, settings, actionType: 'update', colors: settings.colors
    });
}

function listActions(mode, extra = {}) {
    const settings = listSettings(mode, extra);
    return { settings, actions: tokenAction.buttonActions(settings) };
}

check('domain card index selects a card', () => {
    assertEqual(listUpdate('domainCards', { index: '0' }).text, 'Rune Ward', 'first card');
    assertEqual(listUpdate('domainCards', { index: '1' }).text, 'Arcane Reflection', 'second card');
});

check('domain card list excludes vault by default', () => {
    for (let i = 0; i < 4; i++)
        assert(listUpdate('domainCards', { index: String(i) }).text !== 'Vaulted Sigil', 'vault card shown');
});

check('domain card index includes vault when enabled', () => {
    assertEqual(listUpdate('domainCards', { index: '1', includeVault: true }).text, 'Vaulted Sigil', 'vaulted card at its sorted position');
});

check('index beyond the list shows an empty slot', () => {
    const result = listUpdate('domainCards', { index: '7' });
    assertEqual(result.text, '8/2', 'empty slot marker');
    assertEqual(result.icon, '', 'empty slot icon');
    assertEqual(result.options.dim, true, 'empty slot dimmed');
});

check('domain card press uses the card', async () => {
    const { settings, actions } = listActions('domainCards', { index: '0' });
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    assertEqual(calls.itemUse.at(-1).item, 'Rune Ward', 'used card');
    assertEqual(calls.itemUse.at(-1).options.shiftKey, true, 'action dialog skipped');
});

check('vaulted card press recalls it', async () => {
    const { settings, actions } = listActions('domainCards', { index: '1', includeVault: true });
    const shown = listUpdate('domainCards', { index: '1', includeVault: true });
    assertEqual(shown.text, 'Vaulted Sigil', 'second card is the vaulted one');
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    const call = calls.vault.at(-1);
    assertEqual(call.item, 'Vaulted Sigil', 'recalled card');
    assertEqual(call.isRecall, true, 'pays recall cost');
});

check('domain card hold moves it to the vault', async () => {
    const { settings, actions } = listActions('domainCards', { index: '0' });
    await actions.hold[0].run({ actor, settings, actionType: 'hold', colors: settings.colors });
    assertEqual(calls.vault.at(-1).toVault, true, 'sent to vault');
});

check('inventory item button shows first item', () => {
    assertEqual(listUpdate('inventory').text, 'Longbow', 'first inventory item by type then name');
});

check('inventory equip on hold', async () => {
    const { settings, actions } = listActions('inventory', { mode: 'armor' });
    assertEqual(listUpdate('inventory', { mode: 'armor' }).text, 'Chainmail', 'first armor by name');
    await actions.hold[0].run({ actor, settings, actionType: 'hold', colors: settings.colors });
    assertEqual(calls.itemUpdate.at(-1).changes['system.equipped'], true, 'equipped armor');
});

check('armor item box shows used marks, colour inverted', () => {
    const settings = listSettings('inventory', { mode: 'armor' });
    const result = tokenAction.buttonActions(settings).update[0].run({ actor, settings, actionType: 'update', colors: settings.colors });
    assertEqual(result.text, 'Chainmail', 'first armor');
    assertEqual(result.options.uses.text, '4/4', 'used/max like the sheet');
    assertEqual(result.options.uses.available, 0, 'fully used = red');
});

check('inventory armor press equips', async () => {
    const { settings, actions } = listActions('inventory', { mode: 'armor' });
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    assert(calls.itemUpdate.length > 0, 'armor press updates item');
});

check('inventory weapon press uses', async () => {
    const { settings, actions } = listActions('inventory', { mode: 'weapon' });
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    assertEqual(calls.itemUse.at(-1).item, 'Longbow', 'used weapon');
});

check('features list shows real features, not ancestry/community items', () => {
    const names = [0, 1, 2, 3, 4].map(i => listUpdate('features', { index: String(i) }).text);
    assert(!names.includes('Clank'), 'ancestry container must not be listed');
    assert(!names.includes('Ridgeborne'), 'community container must not be listed');
    assertEqual(names[0], 'Adaptability', 'ancestry features first, alphabetical');
    assertEqual(names[1], 'High Stamina', 'ancestry features first, alphabetical');
    assertEqual(names[2], 'Rally', 'then class features');
    assertEqual(names[3], 'Battle Cry', 'then subclass features');
});

check('feature filter by granter type', () => {
    assertEqual(listUpdate('features', { mode: 'ancestry', index: '0' }).text, 'Adaptability', 'ancestry filter');
    assertEqual(listUpdate('features', { mode: 'class', index: '0' }).text, 'Rally', 'class filter');
    assertEqual(listUpdate('features', { mode: 'other', index: '0' }).text, lookup('MATERIALDECK_DAGGERHEART.NoItems'), 'no other features');
});

check('feature press uses feature', async () => {
    const { settings, actions } = listActions('features', { index: '1' });
    await actions.keyUp[0].run({ actor, settings, actionType: 'keyUp', colors: settings.colors });
    assertEqual(calls.itemUse.at(-1).item, 'High Stamina', 'used ancestry feature');
});

check('feature hold posts to chat when there are no actions', async () => {
    const { settings, actions } = listActions('features', { index: '3' });
    await actions.hold[0].run({ actor, settings, actionType: 'hold', colors: settings.colors });
    assertEqual(calls.itemChat.at(-1), 'Battle Cry', 'posted feature to chat');
});

check('list mode with no actor returns empty state', () => {
    const settings = listSettings('inventory');
    const result = tokenAction.buttonActions(settings).update[0].run({ actor: null, settings, actionType: 'update', colors: settings.colors });
    assertEqual(result.text, lookup('MATERIALDECK_DAGGERHEART.NoItems'), 'empty list text');
});

// 5b. Pager (shared page offset, refreshes sibling buttons)
function installDevice(settings) {
    const button = {
        action: 'com.materialfoundry.materialdeck.token',
        payload: { settings },
        lastText: null,
        lastIcon: null,
        update(tag) {
            calls.buttonUpdates.push(tag);
            const result = tokenAction.buttonActions(this.payload.settings).update[0]
                .run({ actor, settings: this.payload.settings, actionType: 'update', colors: this.payload.settings.colors });
            this.lastText = result.text;
            this.lastIcon = result.icon;
        }
    };
    materialDeck.streamDeck.deviceManager.deviceArray = [{ buttons: { buttons: [button] } }];
    return button;
}

function pagerSettings(mode, extra = {}) {
    return {
        mode,
        colors: { on: '#00FF00', off: '#FF0000' },
        [mode]: { mode: 'offset', pageSize: '1', pageStep: '1', ...extra }
    };
}

check('pager shows page position', () => {
    const settings = pagerSettings('domainCards');
    const button = installDevice(listSettings('domainCards'));
    const result = tokenAction.buttonActions(settings).update[0].run({ actor, settings, actionType: 'update', colors: settings.colors });
    assertEqual(result.text, '1/2', 'page position');
    assertEqual(result.icon, 'fas fa-chevron-right', 'pager icon');
    button.update();
});

check('pager press advances the page and refreshes sibling buttons', () => {
    const settings = pagerSettings('domainCards');
    const button = installDevice(listSettings('domainCards'));
    tokenAction.buttonActions(settings).keyDown[0].run({ actor, settings, actionType: 'keyDown', colors: settings.colors });
    assertEqual(button.lastText, 'Arcane Reflection', 'item button shows page 2');
    assert(calls.buttonUpdates.some(t => t && t.includes('domainCards')), 'button.update called with a tag');
});

check('pager hold goes back and wraps', () => {
    const settings = pagerSettings('domainCards');
    const button = installDevice(listSettings('domainCards'));
    tokenAction.buttonActions(settings).hold[0].run({ actor, settings, actionType: 'hold', colors: settings.colors });
    assertEqual(button.lastText, 'Rune Ward', 'back to page 1');
});

check('pager dial moves a page per tick', () => {
    const settings = pagerSettings('domainCards');
    const button = installDevice(listSettings('domainCards'));
    const dial = tokenAction.buttonActions(settings).dial[0];
    dial.run({ actor, settings, actionType: 'dial', ticks: 1, colors: settings.colors });
    assertEqual(button.lastText, 'Arcane Reflection', 'dial forward');
    dial.run({ actor, settings, actionType: 'dial', ticks: -1, colors: settings.colors });
    assertEqual(button.lastText, 'Rune Ward', 'dial back');
});

check('pager with no token does not throw', () => {
    const settings = pagerSettings('domainCards');
    const result = tokenAction.buttonActions(settings).update[0].run({ actor: null, settings, actionType: 'update', colors: settings.colors });
    assertEqual(result.text, '0/0', 'empty pager');
});

check('page size groups items and index offsets within the page', () => {
    const settings = pagerSettings('inventory', { pageSize: '2' });
    const itemSettings = listSettings('inventory', { index: '1' });
    const button = installDevice(itemSettings);
    tokenAction.buttonActions(settings).keyDown[0].run({ actor, settings, actionType: 'keyDown', colors: settings.colors });
    // inventory sorted: Longbow, Shortsword, Chainmail, Leather Armor, Potion, Rope
    assertEqual(button.lastText, 'Leather Armor', 'page 2 (offset 2) + index 1');
    tokenAction.buttonActions(settings).hold[0].run({ actor, settings, actionType: 'hold', colors: settings.colors });
    assertEqual(button.lastText, 'Shortsword', 'back to page 1 + index 1');
});

// 6. Other action
const otherBase = {
    function: 'dhRollMode',
    display: { icon: true },
    colors: { rollModeOn: '#FFFF00', rollModeOff: '#000000', system: { on: '#00FF00', off: '#FF0000' } },
    rollMode: { mode: 'advantage', reset: 'normal', showName: true, showIcon: true },
    fear: { press: 'increase', hold: 'decrease', amount: '2', display: 'nr', showName: true, showIcon: true },
    rest: { press: 'short', hold: 'long' }
};

check('roll mode button shows modifier', () => {
    const result = otherAction.buttonActions(otherBase).update[0].run({ settings: otherBase, actionType: 'update', colors: otherBase.colors });
    assertEqual(result.text, 'Advantage', 'label');
    assertEqual(result.icon, 'fas fa-angles-up', 'icon');
    assertEqual(result.options.borderColor, '#000000', 'off border before use');
});

check('roll mode press sets switcher', () => {
    const actions = otherAction.buttonActions(otherBase);
    actions.keyDown[0].run({ settings: otherBase, actionType: 'keyDown' });
    assertEqual(Helpers.rollMode.get(), 'normal', 'reset after use');
});

check('fear button shows value', () => {
    const settings = { ...otherBase, function: 'dhFear' };
    const result = otherAction.buttonActions(settings).update[0].run({ settings, actionType: 'update' });
    assertEqual(result.text, '4/12', 'fear text');
    assertEqual(result.options.uses.available, 4, 'fear available');
    assertEqual(result.options.uses.maximum, 12, 'fear maximum');
});

check('fear press increases', async () => {
    const settings = { ...otherBase, function: 'dhFear' };
    const actions = otherAction.buttonActions(settings);
    await actions.keyDown[0].run({ settings, actionType: 'keyDown' });
    assertEqual(calls.updateFear.at(-1), 6, 'fear increased by 2');
});

check('fear hold decreases and clamps', async () => {
    const settings = { ...otherBase, function: 'dhFear' };
    const actions = otherAction.buttonActions(settings);
    await actions.hold[0].run({ settings, actionType: 'hold' });
    assertEqual(calls.updateFear.at(-1), 2, 'fear decreased by 2');
});

check('rest press opens short rest', () => {
    const settings = { ...otherBase, function: 'dhRest' };
    otherAction.buttonActions(settings).keyDown[0].run({ actor, settings, actionType: 'keyDown' });
    assertEqual(calls.downtime.at(-1).shortRest, true, 'short rest');
});

check('rest hold opens long rest', () => {
    const settings = { ...otherBase, function: 'dhRest' };
    otherAction.buttonActions(settings).hold[0].run({ actor, settings, actionType: 'hold' });
    assertEqual(calls.downtime.at(-1).shortRest, false, 'long rest');
});

check('rest without actor warns', () => {
    const settings = { ...otherBase, function: 'dhRest' };
    assertEqual(otherAction.buttonActions(settings).keyDown[0].run({ settings, actionType: 'keyDown' }), undefined, 'no throw');
});

// 7. Every setting combination builds a valid action set
check('all token settings produce valid button actions', () => {
    const handler = tokenAction.buttonActions;

    for (const mode of Object.keys(expectedStats)) {
        for (const pressMode of ['none', 'condition', 'roll']) {
            for (const holdMode of ['none', 'condition', 'roll']) {
                const settings = settingsFor({
                    stats: { mode },
                    keyUp: { mode: pressMode, condition: { condition: 'hidden' }, roll: { mode: 'normal', trait: 'agility' } },
                    hold: { mode: holdMode, condition: { condition: 'hidden' }, roll: { mode: 'normal', trait: 'agility' } }
                });
                const actions = handler(settings);
                for (const key of ['update', 'keyDown', 'keyUp', 'hold'])
                    assert(Array.isArray(actions[key]), `${mode}/${pressMode}/${holdMode}: ${key} is not an array`);
                for (const key of ['update', 'keyDown', 'keyUp', 'hold'])
                    for (const action of actions[key]) assert(typeof action.run === 'function', `${mode}: action without run`);
            }
        }
    }

    for (const mode of ['domainCards', 'features', 'inventory']) {
        for (const filter of ['any', 'weapon', 'domainCard', 'ancestry', 'other']) {
            const settings = listSettings(mode, { mode: filter });
            const actions = handler(settings);
            for (const key of ['update', 'keyDown', 'keyUp', 'hold'])
                for (const action of actions[key]) assert(typeof action.run === 'function', `${mode}/${filter}: action without run`);
        }
    }
});

// 8. Localization completeness
check('no missing localization keys', () => {
    assert(missingKeys.size === 0, `missing keys: ${[...missingKeys].join(', ')}`);
});

/* ------------------------------------------------------------------ */
/* Report                                                             */
/* ------------------------------------------------------------------ */

await queue;

for (const failure of failures) console.error(`FAIL ${failure}`);
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
