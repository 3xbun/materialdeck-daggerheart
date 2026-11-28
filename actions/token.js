/**
 * Material Deck - Daggerheart
 * actions/token.js
 *
 * The 'token' action. Daggerheart uses four modes:
 *  - token       : show a stat (hit points, stress, hope, ...) and roll/conditions
 *  - domainCards : browse and use the character's domain cards
 *  - features    : use ancestry/community/class features
 *  - inventory   : use or equip weapons, armor, consumables and loot
 */

import { tokenMode } from './tokenModes/tokenMode.js';
import { listMode } from './tokenModes/listMode.js';
import { localize } from '../helpers.js';

const LIST_MODES = {
    domainCards: 'DomainCards',
    features: 'Features',
    inventory: 'Inventory'
};

export const tokenAction = {

    id: 'token',

    buttonActions: function (settings) {
        let actions = { update: [], keyDown: [], keyUp: [], hold: [], dial: [] };

        if (settings.mode === 'token') actions = tokenMode.getActions(settings);
        else if (Object.keys(LIST_MODES).includes(settings.mode)) actions = listMode.getActions(settings, settings.mode);

        return actions;
    },

    settingsConfig: function () {
        return [
            ...tokenMode.getSettings(),
            {
                id: 'mode',
                appendOptions: Object.keys(LIST_MODES).map(mode => ({ value: mode, label: localize(LIST_MODES[mode]) }))
            },
            ...Object.keys(LIST_MODES).map(mode => ({
                id: `daggerheart-${mode}-wrapper`,
                type: 'wrapper',
                after: 'mode',
                visibility: { showOn: [{ mode }] },
                indent: 1,
                settings: listMode.getSelectionSettings(mode)
            }))
        ];
    }
};
