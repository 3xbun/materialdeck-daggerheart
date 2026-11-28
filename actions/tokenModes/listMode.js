/**
 * Material Deck - Daggerheart
 * actions/tokenModes/listMode.js
 *
 * Shared implementation for the three list-based token modes:
 *  - domainCards : the character's domain card loadout (or vault)
 *  - features    : ancestry, community, class, subclass and feature items
 *  - inventory   : weapons, armor, consumables and loot
 *
 * Every mode has an item button (shows the current item, press to use) and an
 * offset button (browse the list).
 */

import { Helpers, localize } from '../../helpers.js';

/** Current list position per mode. Shared by all buttons of that mode. */
const offsets = { domainCards: 0, features: 0, inventory: 0 };

const MODES = {
    domainCards: {
        label: 'DomainCards',
        types: ['domainCard'],
        sort: (a, b) => (a.system.level ?? 0) - (b.system.level ?? 0) || a.name.localeCompare(b.name)
    },
    features: {
        label: 'Features',
        types: ['ancestry', 'community', 'class', 'subclass', 'feature', 'beastform', 'transformation'],
        sort: (a, b) => {
            const order = ['ancestry', 'community', 'class', 'subclass', 'feature', 'beastform', 'transformation'];
            return order.indexOf(a.type) - order.indexOf(b.type) || a.name.localeCompare(b.name);
        }
    },
    inventory: {
        label: 'Inventory',
        types: ['weapon', 'armor', 'consumable', 'loot'],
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

        const modeSetting = settings[mode]?.mode ?? 'any';

        if (modeSetting === 'offset') {
            actions.update.push({ run: this.onOffsetUpdate });
            actions.keyDown.push({ run: this.onOffsetKeyDown });
        } else {
            actions.update.push({
                run: this.onItemUpdate,
                on: ['updateActor', 'updateItem', 'createItem', 'deleteItem', 'controlToken']
            });
            actions.keyUp.push({ run: this.onItemKeyUp, stopOnHold: true });
            actions.hold.push({ run: this.onItemHold, delay: materialDeck.holdTime ?? 1000 });
        }

        return actions;
    },

    /****************************************************************
     * Offset button
     ****************************************************************/

    onOffsetUpdate: function (data) {
        const mode = data.settings.mode;
        const items = getItems(data.actor, mode, data.settings);
        const count = items.length;
        const index = count ? mod(offsets[mode], count) : 0;
        const settings = data.settings[mode]?.offset ?? {};

        let icon = '';
        if (settings.mode === 'increment' || settings.mode === undefined) {
            const step = toStep(settings.value);
            icon = step === 0 ? 'fas fa-arrow-right-to-bracket' : step > 0 ? 'fas fa-arrow-right' : 'fas fa-arrow-left';
        }

        return {
            icon,
            text: count ? `${index + 1}/${count}` : '0/0',
            options: { dim: true }
        };
    },

    onOffsetKeyDown: function (data) {
        const mode = data.settings.mode;
        const settings = data.settings[mode]?.offset ?? {};
        const items = getItems(data.actor, mode, data.settings);
        const count = Math.max(items.length, 1);
        const step = toStep(settings.value);

        if (settings.mode === 'set') offsets[mode] = step;
        else offsets[mode] += step || 1;

        offsets[mode] = mod(offsets[mode], count);
        updateAllButtons(mode);
    },

    /****************************************************************
     * Item button
     ****************************************************************/

    onItemUpdate: function (data) {
        const mode = data.settings.mode;
        const items = getItems(data.actor, mode, data.settings);

        if (!items.length) {
            return { text: localize('NoItems'), icon: 'fas fa-ban', options: { dim: true } };
        }

        const index = mod(offsets[mode], items.length);
        const item = items[index];
        const equippable = EQUIPPABLE.includes(item.type);

        const options = { border: equippable, dim: !isAvailable(item) };

        if (equippable) {
            options.borderColor = item.system?.equipped
                ? data.settings.colors?.on
                : data.settings.colors?.system?.off;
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
        const options = [
            { value: 'any', label: localize('All', 'MD') },
            ...config.types.map(type => ({ value: type, label: localize(`ItemTypes.${type}`) })),
            { value: 'offset', label: localize('Offset', 'MD') }
        ];

        const settings = [{
            label: localize('Filter'),
            id: `${mode}.mode`,
            type: 'select',
            default: 'any',
            options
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
            label: localize('Offset', 'MD'),
            id: `${mode}-offset-wrapper`,
            type: 'wrapper',
            visibility: { showOn: [{ [`${mode}.mode`]: 'offset' }] },
            settings: [{
                label: localize('Offset', 'MD'),
                id: `${mode}.offset.mode`,
                type: 'select',
                default: 'increment',
                options: [
                    { value: 'set', label: localize('SetToValue', 'MD') },
                    { value: 'increment', label: localize('IncreaseDecrease', 'MD') }
                ]
            }, {
                label: localize('Value', 'MD'),
                id: `${mode}.offset.value`,
                type: 'number',
                stepSize: '1',
                default: '1',
                indent: true
            }]
        });

        return settings;
    }
};

/****************************************************************
 * Helpers
 ****************************************************************/

const MODULE_ID = 'materialdeck-daggerheart';

function toStep(value) {
    const step = Number.parseInt(value ?? 1, 10);
    return Number.isNaN(step) ? 1 : step;
}

function mod(value, length) {
    return ((value % length) + length) % length;
}

function getItems(actor, mode, settings) {
    const config = MODES[mode];
    if (!actor || !config) return [];

    const modeSetting = settings[mode]?.mode ?? 'any';
    let items = actor.items.filter(item => config.types.includes(item.type));

    if (modeSetting !== 'any' && modeSetting !== 'offset')
        items = items.filter(item => item.type === modeSetting);

    if (mode === 'domainCards') {
        if (!settings[mode]?.includeVault) items = items.filter(item => !item.system.inVault);
        items = items.filter(item => !item.system.isVaultSupressed);
    }

    return items.slice().sort(config.sort);
}

function getCurrentItem(data) {
    const mode = data.settings.mode;
    const items = getItems(data.actor, mode, data.settings);
    if (!items.length) return null;
    return items[mod(offsets[mode], items.length)];
}

function isAvailable(item) {
    if (item.type === 'weapon' || item.type === 'armor') return Boolean(item.system?.equipped);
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
    if (resource?.max === null || resource?.max === undefined) {
        if (!resource?.value) return null;
        return { available: resource.value, maximum: resource.value, box: true };
    }

    return { available: resource.value ?? 0, maximum: resource.max, box: true };
}

/**
 * Force all buttons of a mode to update, so browsing the list refreshes every
 * button that shows an item of that mode.
 */
function updateAllButtons(mode) {
    const devices = materialDeck?.streamDeck?.deviceManager?.devices;
    if (!devices || !materialDeck?.Helpers?.getButtonAction) return;

    for (const device of devices) {
        for (const button of device.buttons?.buttons ?? []) {
            if (materialDeck.Helpers.getButtonAction(button) !== 'token') continue;
            const settings = materialDeck.Helpers.getButtonSettings(button);
            if (settings?.mode !== mode) continue;
            button.update(`md-daggerheart.updateAll-${mode}`);
        }
    }
}
