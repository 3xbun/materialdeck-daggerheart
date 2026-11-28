/**
 * Material Deck - Daggerheart
 * actions/tokenModes/listMode.js
 *
 * Shared implementation for the three list-based token modes:
 *  - domainCards : the character's domain cards (loadout and/or vault)
 *  - features    : feature items (ancestry/community/class/subclass features)
 *  - inventory   : weapons, armor, consumables and loot
 *
 * Two ways to pick the item of a button:
 *  - Item Index: each button points at a fixed position (0, 1, 2, ...).
 *  - Paging: one button with the 'offset' filter is a pager. It moves a shared
 *    page offset for every button of that mode and refreshes them, so a row of
 *    buttons can flip through longer lists.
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

/** Page state per mode, shared by the pager and the item buttons of that mode. */
const paging = {
    domainCards: { page: 0, offset: 0 },
    features: { page: 0, offset: 0 },
    inventory: { page: 0, offset: 0 }
};

export const listMode = {

    getActions: function (settings, mode) {
        const actions = { update: [], keyDown: [], keyUp: [], hold: [], dial: [] };
        if (!MODES[mode]) return actions;

        if ((settings?.[mode]?.mode ?? 'any') === 'offset') {
            actions.update.push({ run: this.onPagerUpdate });
            actions.keyDown.push({ run: this.onPagerKeyDown });
            actions.hold.push({ run: this.onPagerHold, delay: materialDeck.holdTime ?? 1000 });
            actions.dial.push({ run: this.onPagerDial });
            return actions;
        }

        actions.update.push({
            run: this.onItemUpdate,
            on: ['updateActor', 'updateItem', 'createItem', 'deleteItem', 'controlToken']
        });
        actions.keyUp.push({ run: this.onItemKeyUp, stopOnHold: true });
        actions.hold.push({ run: this.onItemHold, delay: materialDeck.holdTime ?? 1000 });

        return actions;
    },

    /****************************************************************
     * Pager
     ****************************************************************/

    onPagerUpdate: function (data) {
        const mode = data.settings.mode;
        const { items, size } = getList(data.actor, mode, data.settings);
        const pages = pageCount(items.length, size);
        const page = mod(paging[mode].page, pages);
        const step = getStep(data.settings, mode);

        const icon = step > 1 ? 'fas fa-forward' : 'fas fa-chevron-right';

        return {
            text: items.length ? `${page + 1}/${pages}` : '0/0',
            icon,
            options: { dim: true }
        };
    },

    onPagerKeyDown: function (data) {
        movePage(data, 1);
    },

    onPagerHold: function (data) {
        movePage(data, -1);
    },

    onPagerDial: function (data) {
        const ticks = Number(data.ticks) || 0;
        if (!ticks) return;
        movePage(data, ticks > 0 ? 1 : -1);
    },

    /****************************************************************
     * Item button
     ****************************************************************/

    onItemUpdate: function (data) {
        const mode = data.settings.mode;
        const items = getItems(data.actor, mode, data.settings);
        const index = getIndex(data.settings, mode) + (paging[mode]?.offset ?? 0);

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
            options: [...withAll(config), { value: 'offset', label: localize('Pager') }]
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

        settings.push({
            id: `${mode}-pager-wrapper`,
            type: 'wrapper',
            label: localize('Pager'),
            indent: true,
            visibility: { showOn: [{ [`${mode}.mode`]: 'offset' }] },
            settings: [{
                label: localize('ItemsPerPage'),
                id: `${mode}.pageSize`,
                type: 'number',
                min: '1',
                max: '20',
                stepSize: '1',
                default: '5',
                hint: localize('ItemsPerPageHint')
            }, {
                label: localize('PageStep'),
                id: `${mode}.pageStep`,
                type: 'number',
                min: '1',
                max: '10',
                stepSize: '1',
                default: '1',
                indent: true,
                hint: localize('PageStepHint')
            }]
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

function mod(value, length) {
    return ((value % length) + length) % length;
}

function pageCount(items, size) {
    return Math.max(1, Math.ceil(items / Math.max(size, 1)));
}

function getInt(settings, mode, key, fallback) {
    const raw = Number.parseInt(settings?.[mode]?.[key] ?? fallback, 10);
    return Number.isNaN(raw) ? fallback : raw;
}

function getIndex(settings, mode) {
    const raw = getInt(settings, mode, 'index', 0);
    return raw < 0 ? 0 : raw;
}

function getPageSize(settings, mode) {
    const size = getInt(settings, mode, 'pageSize', 5);
    return size < 1 ? 5 : size;
}

function getStep(settings, mode) {
    const step = getInt(settings, mode, 'pageStep', 1);
    return step < 1 ? 1 : step;
}

function getList(actor, mode, settings) {
    return { items: getItems(actor, mode, settings), size: getPageSize(settings, mode) };
}

function getItems(actor, mode, settings) {
    const config = MODES[mode];
    if (!actor || !config) return [];

    const modeSetting = settings?.[mode]?.mode ?? 'any';
    let items = actor.items.filter(item => config.types.includes(item.type));

    if (modeSetting !== 'any' && modeSetting !== 'offset') {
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
    const index = getIndex(data.settings, mode) + (paging[mode]?.offset ?? 0);
    return items[index] ?? null;
}

function movePage(data, direction) {
    const mode = data.settings.mode;
    const { items, size } = getList(data.actor, mode, data.settings);
    const pages = pageCount(items.length, size);
    const step = getStep(data.settings, mode);

    paging[mode].page = mod(paging[mode].page + direction * step, pages);
    paging[mode].offset = paging[mode].page * size;

    refreshMode(mode);
}

/**
 * Re-run the update of every button of a mode. Material Deck keeps devices in
 * a Map (the array is `deviceArray`), and `button.update` is the action's own
 * update handler.
 */
function refreshMode(mode) {
    const devices = materialDeck?.streamDeck?.deviceManager?.deviceArray;
    if (!devices || !materialDeck?.Helpers?.getButtonAction) return;

    for (const device of devices) {
        for (const button of device?.buttons?.buttons ?? []) {
            if (materialDeck.Helpers.getButtonAction(button) !== 'token') continue;
            const settings = materialDeck.Helpers.getButtonSettings(button);
            if (settings?.mode !== mode) continue;
            button.update?.(`md-daggerheart.page-${mode}`);
        }
    }
}

function isAvailable(item) {
    if (EQUIPPABLE.includes(item.type)) return Boolean(item.system?.equipped);
    if (item.type === 'domainCard') return !item.system?.inVault;
    return true;
}

function getUses(item) {
    if (item.type === 'armor') {
        // Armor marks are used up, like hit points: invert for the colour and
        // keep the sheet's used/max label.
        const armor = item.system?.armor;
        if (!armor?.max) return null;
        const used = armor.current ?? 0;
        return {
            available: Math.max(armor.max - used, 0),
            maximum: armor.max,
            text: `${used}/${armor.max}`,
            box: true
        };
    }

    const resource = item.system?.resource;
    if (!resource?.value && !resource?.max) return null;
    const maximum = Number.isFinite(Number(resource.max)) ? Number(resource.max) : (resource.value ?? 0);
    return { available: resource.value ?? 0, maximum, box: true };
}

function onColor(data) {
    return data.settings.colors?.on ?? '#FF6400';
}

function offColor(data) {
    return data.settings.colors?.off ?? '#000000';
}
