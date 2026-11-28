/**
 * Material Deck - Daggerheart
 * Entry point: registers the Daggerheart system with Material Deck.
 *
 * System dev documentation:
 * https://materialfoundry.github.io/MaterialDeck/systemDevelopment/gettingStarted/
 */

import { Helpers, MODULE_ID } from './helpers.js';
import { tokenAction } from './actions/token.js';
import { otherAction } from './actions/other.js';

export const documentation = 'https://github.com/3xbun/materialdeck-daggerheart';

/**
 * Permissions added by this module. The fear tracker is a world resource that
 * only the GM should be able to change from the deck.
 */
const permissions = [
    {
        id: 'Daggerheart',
        label: 'Daggerheart',
        permissions: [
            {
                id: 'Fear',
                label: 'Fear Tracker',
                hint: 'Allows the user to increase or decrease the world fear tracker.',
                default: [false, false, false, true]
            }
        ]
    }
];

Hooks.once('MaterialDeck_Ready', () => {
    Helpers.rollMode = new materialDeck.Helpers.ModeSwitcher('normal', 'mdDaggerheartUpdateRollMode');

    const moduleData = game.modules.get(MODULE_ID);

    materialDeck.registerSystem({
        systemId: 'daggerheart',
        moduleId: MODULE_ID,
        systemName: 'Daggerheart',
        version: moduleData.version,
        manifest: moduleData.manifest,
        documentation,
        actions: [tokenAction, otherAction],
        permissions
    });
});
