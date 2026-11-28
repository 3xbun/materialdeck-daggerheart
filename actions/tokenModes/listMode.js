/**
 * Material Deck - Daggerheart
 * actions/tokenModes/listMode.js
 *
 * Shared implementation for the three list-based token modes:
 *  - domainCards : the character's domain cards (loadout and/or vault)
 *  - features    : feature items (ancestry/community/class/subclass features)
 *  - inventory   : weapons, armor, consumables and loot
 *
 * Each button selects one item by index (0-based), so a deck can have one
 * button per card slot. The index is a normal setting, nothing is shared
 * between buttons, so there is no cross-button state that can go stale.
 */

import { Helpers, localize } from '../../helpers.js';

const MODULE_ID = 'materialdeck-daggerheart';

/** Item type order for features granted by different sources. */
const GRANTER_ORDER = ['ancestry', 'community', 'class', 'subclass'];

const MODES = {
    domainCards: {
        label: 'DomainCards',
        types: ['domainCard'],
        sort: (a, b) => (a.system.level ?? 0) - (b.system.level ?? 0) || a.name.localeCompare(b.name)
    },
    features: {
        label: 'Features',
        types: ['feature'],
        filters: ['ancestry', 'community', 'class', 'subclass', 'other'],
        filterNamespace: 'Filters',
        sort: (a, b) => granterRank(a) - granterRank(b) || a.name.localeCompare(b.name)
    },
    inventory: {
        label: 'Inventory',
        types: ['weapon', 'armor', 'consumable', 'loot'],
        filterNamespace: 'ItemTypes',
        sort: (a, b) => {
            const order = ['weapon', 'armor', 'consumable', 'loot'];
            return order.indexOf(a.type) - order.indexOf(b.type) || a.name.localeCompare(b.name);
        }
    }
};

export const EQUIPPABLE = ['weapon', 'armor'];

export const listMode = {

    getActions: function (settings, mode) {
        const actions = { update: [], keyDown: [], keyUp: [], hold: [] };
        if (!MODES[mode]) return actions;

        actions.update.push({
            run: this.onItemUpdate,
            on: ['updateActor', 'updateItem', 'createItem', 'deleteItem', 'controlToken']
        });
        actions.keyUp.push({ run: this.onItemKeyUp, stopOnHold: true });
        actions.hold.push({ run: this.onItemHold, delay: materialDeck.holdTime ?? 1000 });

        return actions;
    },

    /****************************************************************
     * Item button
     ****************************************************************/

    onItemUpdate: function (data) {
        const mode = data.settings.mode;
        const items = getItems(data.actor, mode, data.settings);
        const index = getIndex(data.settings, mode);

        if (!items.length) {
            return { text: localize('NoItems'), icon: 'fas fa-ban', options: { dim: true } };
        }

        if (index >= items.length) {
            // Empty slot: keep the button quiet but show which slot it is.
            return { text: `${index + 1}/${items.length}`, icon: '', options: { dim: true } };
        }

        const item = items[index];
        const equippable = EQUIPPABLE.includes(item.type);
        const options = { border: equippable, dim: !isAvailable(item) };

        if (equippable) {
            options.borderColor = item.system?.equipped ? onColor(data) : offColor(data);
        }

        const uses = getUses(item);
        if (uses) options.uses = uses;

        return { text: item.name, icon: item.img, options };
    },

    onItemKeyUp: async function (data) {
        const item = getCurrentItem(data);
        if (!item) return;

        try {
            if (item.type === 'armor') return await Helpers.toggleEquip(item);
            if (item.type === 'weapon') return await Helpers.useItem(item);
            if (item.type === 'domainCard' && item.system.inVault)
                return await item.system.toggleVault(null, false, true);
            return await Helpers.useItem(item);
        } catch (err) {
            console.error(`${MODULE_ID} | Failed to use ${item.name}`, err);
            ui.notifications?.error(err.message);
        }
    },

    onItemHold: async function (data) {
        const item = getCurrentItem(data);
        if (!item) return;

        try {
            if (EQUIPPABLE.includes(item.type)) return await Helpers.toggleEquip(item);
            if (item.type === 'domainCard' && item.system?.toggleVault)
                return await item.system.toggleVault(null, !item.system.inVault);
            if (item.toChat) return await item.toChat(item.uuid);
        } catch (err) {
            console.error(`${MODULE_ID} | Failed to update ${item.name}`, err);
            ui.notifications?.error(err.message);
        }
    },

    /****************************************************************
     * Settings
     ****************************************************************/

    getSelectionSettings: function (mode) {
        const config = MODES[mode];
        const settings = [{
            label: localize('Filter'),
            id: `${mode}.mode`,
            type: 'select',
            default: 'any',
            options: withAll(config)
        }];

        if (mode === 'domainCards') {
            settings.push({
                label: localize('IncludeVault'),
                id: `${mode}.includeVault`,
                type: 'checkbox',
                default: false,
                hint: localize('IncludeVaultHint')
            });
        }

        settings.push({
            label: localize('Index'),
            id: `${mode}.index`,
            type: 'number',
            min: '0',
            max: '99',
            stepSize: '1',
            default: '0',
            hint: localize('IndexHint')
        });

        return settings;
    }
};

/****************************************************************
 * Helpers
 ****************************************************************/

function withAll(config) {
    const options = [{ value: 'any', label: localize('All', 'MD') }];

    const namespace = config.filterNamespace ?? 'ItemTypes';
    for (const value of config.filters ?? config.types)
        options.push({ value, label: localize(`${namespace}.${value}`) });

    return options;
}

function granterRank(item) {
    const type = item.system?.granter?.type;
    const rank = GRANTER_ORDER.indexOf(type);
    return rank === -1 ? GRANTER_ORDER.length : rank;
}

function getIndex(settings, mode) {
    const raw = Number.parseInt(settings?.[mode]?.index ?? 0, 10);
    return Number.isNaN(raw) || raw < 0 ? 0 : raw;
}

function getItems(actor, mode, settings) {
    const config = MODES[mode];
    if (!actor || !config) return [];

    const modeSetting = settings?.[mode]?.mode ?? 'any';
    let items = actor.items.filter(item => config.types.includes(item.type));

    if (modeSetting !== 'any') {
        if (mode === 'features') {
            items = items.filter(item => {
                const granter = item.system?.granter?.type ?? 'other';
                return modeSetting === 'other' ? !GRANTER_ORDER.includes(granter) : granter === modeSetting;
            });
        } else {
            items = items.filter(item => item.type === modeSetting);
        }
    }

    if (mode === 'domainCards') {
        if (!settings?.[mode]?.includeVault) items = items.filter(item => !item.system.inVault);
        items = items.filter(item => !item.system.isVaultSupressed);
    }

    return items.slice().sort(config.sort);
}

function getCurrentItem(data) {
    const mode = data.settings.mode;
    const items = getItems(data.actor, mode, data.settings);
    return items[getIndex(data.settings, mode)] ?? null;
}

function isAvailable(item) {
    if (EQUIPPABLE.includes(item.type)) return Boolean(item.system?.equipped);
    if (item.type === 'domainCard') return !item.system?.inVault;
    return true;
}

function getUses(item) {
    if (item.type === 'armor') {
        const armor = item.system?.armor;
        if (!armor?.max) return null;
        return { available: armor.current ?? 0, maximum: armor.max, box: true };
    }

    const resource = item.system?.resource;
    if (!resource?.value && !resource?.max) return null;
    const maximum = Number.isFinite(Number(resource.max)) ? Number(resource.max) : (resource.value ?? 0);
    return { available: resource.value ?? 0, maximum, box: true };
}

function onColor(data) {
    return data.settings.colors?.daggerheartOn ?? data.settings.colors?.on ?? '#FFFF00';
}

function offColor(data) {
    return data.settings.colors?.daggerheartOff ?? data.settings.colors?.off ?? '#000000';
}
