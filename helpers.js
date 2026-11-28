/**
 * Material Deck - Daggerheart
 * helpers.js
 *
 * Shared helper functions for the Daggerheart system module.
 * Documentation: https://github.com/3xbun/materialdeck-daggerheart
 */

import { documentation } from './materialdeck-daggerheart.js';

export const MODULE_ID = 'materialdeck-daggerheart';

/**
 * Font Awesome icons used for the stats display. Using icons instead of images
 * keeps the module free of binary assets that would need to be maintained.
 */
export const STAT_ICONS = {
    HP: 'fas fa-heart',
    Stress: 'fas fa-brain',
    Hope: 'fas fa-sun',
    Armor: 'fas fa-shield-halved',
    Evasion: 'fas fa-person-running',
    Proficiency: 'fas fa-star',
    Thresholds: 'fas fa-burst',
    Trait: 'fas fa-dice-d20',
    Gold: 'fas fa-coins',
    Level: 'fas fa-arrow-up-right-dots',
    Scars: 'fas fa-bandage',
    Fear: 'fas fa-skull'
};

export class Helpers {

    /**
     * Deep link into the module's README. `anchor` is a GitHub heading anchor,
     * e.g. 'mode-token' or 'other-action'.
     */
    static getDocumentationUrl(anchor = '') {
        return anchor ? `${documentation}#${anchor}` : documentation;
    }

    /**
     * Localize a string.
     * category ''            -> MATERIALDECK_DAGGERHEART.<str>
     *          'ALL'         -> <str> (already a localization key)
     *          'MD'          -> MATERIALDECK.<str>
     *          'DAGGERHEART' -> DAGGERHEART.<str>
     *          anything else -> MATERIALDECK_DAGGERHEART.<category>.<str>
     */
    static localize(str, category = '', formatData) {
        if (category === '') return game.i18n.format(`MATERIALDECK_DAGGERHEART.${str}`, formatData);
        else if (category === 'ALL') return game.i18n.format(str, formatData);
        else if (category === 'MD') return game.i18n.format(`MATERIALDECK.${str}`, formatData);
        else if (category === 'DAGGERHEART') return game.i18n.format(`DAGGERHEART.${str}`, formatData);
        return game.i18n.format(`MATERIALDECK_DAGGERHEART.${category}.${str}`, formatData);
    }

    static getImage(name, path = `modules/${MODULE_ID}/img/`) {
        return path + name;
    }

    static isInString(strTarget, strTest, ignoreCase = true) {
        if (!strTest) return false;
        if (ignoreCase) return strTarget.toUpperCase().includes(strTest.toUpperCase());
        return strTarget.includes(strTest);
    }

    static sign(value) {
        const nr = Number(value) || 0;
        return nr >= 0 ? `+${nr}` : `${nr}`;
    }

    /** The six Daggerheart traits, taken from the system configuration. */
    static getTraits() {
        const traits = CONFIG.DH?.ACTOR?.abilities ?? CONFIG.DH?.ACTOR?.traits ?? {};
        return Object.keys(traits).map(key => ({
            value: key,
            label: game.i18n.localize(traits[key].label ?? key)
        }));
    }

    static getTraitLabel(trait) {
        return this.getTraits().find(t => t.value === trait)?.label ?? trait;
    }

    /** Currency types in the Daggerheart system. */
    static getCurrencyTypes() {
        return [
            { value: 'coins', label: this.localize('Coins') },
            { value: 'handfuls', label: this.localize('Handfuls') },
            { value: 'bags', label: this.localize('Bags') },
            { value: 'chests', label: this.localize('Chests') }
        ];
    }

    /**
     * Roll modifier used for the next duality roll.
     * Initialized as a ModeSwitcher in the entry point (MaterialDeck_Ready).
     */
    static rollMode;

    static getRollModes() {
        return [
            { value: 'normal', label: this.localize('Normal') },
            { value: 'advantage', label: this.localize('Advantage') },
            { value: 'disadvantage', label: this.localize('Disadvantage') }
        ];
    }

    static getRollModeIcon(mode) {
        if (mode === 'advantage') return 'fas fa-angles-up';
        if (mode === 'disadvantage') return 'fas fa-angles-down';
        return 'fas fa-grip-lines';
    }

    /** Number of fear in the current world (a world setting in Daggerheart). */
    static getFear() {
        try {
            return Number(game.settings.get('daggerheart', 'ResourcesFear')) || 0;
        } catch {
            return 0;
        }
    }

    static getMaxFear() {
        return game.system?.settings?.homebrew?.maxFear ?? 12;
    }

    static async setFear(value) {
        const max = this.getMaxFear();
        const clamped = Math.max(0, Math.min(Number(value) || 0, max));
        if (ui?.resources?.updateFear) return ui.resources.updateFear(clamped);
        return game.settings.set('daggerheart', 'ResourcesFear', clamped);
    }

    /**
     * Use an item the same way clicking it on a character sheet would.
     * `shiftKey` skips the system's action selection dialog, which is what you
     * want when pressing a physical button.
     */
    static async useItem(item) {
        if (!item) return;
        const actions = item.system?.actionsList ?? [];
        if (!actions.length) {
            if (item.toChat) return item.toChat(item.uuid);
            return ui.notifications?.info(game.i18n.localize('MATERIALDECK_DAGGERHEART.NoActions'));
        }
        return item.use({ shiftKey: true });
    }

    static async toggleEquip(item) {
        if (!item) return;
        const equipped = !item.system?.equipped;
        if (equipped && item.type === 'weapon' && item.actor?.system?.unequipBeforeEquip)
            await item.actor.system.unequipBeforeEquip(item);
        return item.update({ 'system.equipped': equipped });
    }
}

export const localize = Helpers.localize;
