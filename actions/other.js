/**
 * Material Deck - Daggerheart
 * actions/other.js
 *
 * The 'other' action: buttons that aren't tied to a token stat.
 *  - rollMode : choose the modifier of the next duality roll
 *  - fear     : show and change the world fear tracker (GM by default)
 *  - rest     : open the Daggerheart short or long rest dialog
 */

import { Helpers, localize } from '../helpers.js';

function getDocs(anchor = 'other-action') {
    return Helpers.getDocumentationUrl(anchor);
}

function canManageFear() {
    try {
        return game.materialDeck.permissions.getPermission('Daggerheart.Fear');
    } catch {
        return game.user?.isGM ?? false;
    }
}

export const otherAction = {

    id: 'other',

    buttonActions: function (settings) {
        const actions = { update: [], keyDown: [], keyUp: [], hold: [] };

        if (settings.function === 'dhRollMode') {
            actions.update.push({ run: this.onUpdateRollMode, on: ['mdDaggerheartUpdateRollMode'] });
            actions.keyDown.push({ run: this.onKeyDownRollMode });
        } else if (settings.function === 'dhFear') {
            actions.update.push({ run: this.onUpdateFear, on: ['updateSetting', 'controlToken'] });
            actions.keyDown.push({
                run: this.onKeyDownFear,
                permission: canManageFear()
            });
            actions.hold.push({
                run: this.onHoldFear,
                delay: materialDeck.holdTime ?? 1000,
                permission: canManageFear()
            });
        } else if (settings.function === 'dhRest') {
            actions.keyDown.push({ run: this.onKeyDownRest });
            actions.hold.push({ run: this.onHoldRest, delay: materialDeck.holdTime ?? 1000 });
        }

        return actions;
    },

    /****************************************************************
     * Roll modifier
     ****************************************************************/

    onUpdateRollMode: function (data) {
        const mode = data.settings.rollMode?.mode ?? 'normal';
        const label = Helpers.getRollModes().find(m => m.value === mode)?.label ?? '';

        return {
            text: data.settings.rollMode?.showName ? label : '',
            icon: data.settings.rollMode?.showIcon ? Helpers.getRollModeIcon(mode) : '',
            options: {
                border: true,
                borderColor: Helpers.rollMode?.get() === mode
                    ? data.settings.colors?.rollModeOn
                    : data.settings.colors?.rollModeOff
            }
        };
    },

    onKeyDownRollMode: function (data) {
        const settings = data.settings.rollMode ?? {};
        Helpers.rollMode?.set(settings.mode ?? 'normal', settings.reset);
    },

    /****************************************************************
     * Fear tracker
     ****************************************************************/

    onUpdateFear: function (data) {
        const settings = data.settings.fear ?? {};
        const value = Helpers.getFear();
        const max = Helpers.getMaxFear();

        return {
            text: settings.showName === false ? '' : `${value}/${max}`,
            icon: settings.showIcon === false ? '' : 'fas fa-skull',
            options: {
                uses: {
                    available: value,
                    maximum: max,
                    box: settings.display === 'box',
                    bar: settings.display === 'bar'
                }
            }
        };
    },

    onKeyDownFear: async function (data) {
        const settings = data.settings.fear ?? {};
        const amount = parseInt(settings.amount ?? 1) || 1;
        const direction = settings.press === 'decrease' ? -amount : amount;
        await Helpers.setFear(Helpers.getFear() + direction);
    },

    onHoldFear: async function (data) {
        const settings = data.settings.fear ?? {};
        if (!settings.hold || settings.hold === 'none') return;
        const amount = parseInt(settings.amount ?? 1) || 1;
        await Helpers.setFear(Helpers.getFear() + (settings.hold === 'decrease' ? -amount : amount));
    },

    /****************************************************************
     * Rests
     ****************************************************************/

    onKeyDownRest: function (data) {
        const settings = data.settings.rest ?? {};
        return openRest(data.actor, settings.press !== 'long');
    },

    onHoldRest: function (data) {
        const settings = data.settings.rest ?? {};
        if (settings.hold === 'none') return;
        return openRest(data.actor, settings.hold === 'short');
    },

    /****************************************************************
     * Settings
     ****************************************************************/

    settingsConfig: function () {
        const fearAllowed = canManageFear();

        return [
            {
                id: 'function',
                appendOptions: [
                    { value: 'dhRollMode', label: localize('SetRollMode') },
                    { value: 'dhFear', label: localize('FearTracker'), permission: fearAllowed },
                    { value: 'dhRest', label: localize('Rest') }
                ]
            }, {
                id: 'daggerheart-rollMode-wrapper',
                type: 'wrapper',
                indent: true,
                after: 'function',
                visibility: { showOn: [{ function: 'dhRollMode' }] },
                settings: [{
                    id: 'rollMode.mode',
                    label: localize('Modifier'),
                    type: 'select',
                    default: 'advantage',
                    options: Helpers.getRollModes()
                }, {
                    id: 'rollMode.reset',
                    label: localize('SetAfterUseTo'),
                    type: 'select',
                    indent: true,
                    default: 'normal',
                    options: [{ value: 'none', label: localize('DoNotChange') }, ...Helpers.getRollModes()]
                }, {
                    id: 'daggerheart-rollMode-display-table',
                    type: 'table',
                    label: localize('Display'),
                    columns: [{ label: localize('Name', 'ALL') }, { label: localize('Icon') }],
                    rows: [[
                        { id: 'rollMode.showName', type: 'checkbox', default: true },
                        { id: 'rollMode.showIcon', type: 'checkbox', default: true }
                    ]]
                }]
            }, {
                id: 'daggerheart-fear-wrapper',
                type: 'wrapper',
                indent: true,
                after: 'function',
                visibility: { showOn: [{ function: 'dhFear' }] },
                settings: [{
                    id: 'fear.press',
                    label: localize('OnPress'),
                    type: 'select',
                    default: 'increase',
                    options: [
                        { value: 'increase', label: localize('IncreaseFear') },
                        { value: 'decrease', label: localize('DecreaseFear') }
                    ]
                }, {
                    id: 'fear.hold',
                    label: localize('OnHold'),
                    type: 'select',
                    default: 'none',
                    options: [
                        { value: 'none', label: localize('None', 'MD') },
                        { value: 'increase', label: localize('IncreaseFear') },
                        { value: 'decrease', label: localize('DecreaseFear') }
                    ]
                }, {
                    id: 'fear.amount',
                    label: localize('Amount'),
                    type: 'number',
                    stepSize: '1',
                    min: '1',
                    max: '12',
                    default: '1',
                    indent: true
                }, {
                    id: 'fear.display',
                    label: localize('Mode', 'MD'),
                    type: 'select',
                    default: 'nr',
                    options: [
                        { value: 'nr', label: localize('Number') },
                        { value: 'box', label: localize('Box') },
                        { value: 'bar', label: localize('Bar') }
                    ]
                }, {
                    id: 'daggerheart-fear-display-table',
                    type: 'table',
                    label: localize('Display'),
                    columns: [{ label: localize('Name', 'ALL') }, { label: localize('Icon') }],
                    rows: [[
                        { id: 'fear.showName', type: 'checkbox', default: true },
                        { id: 'fear.showIcon', type: 'checkbox', default: true }
                    ]]
                }]
            }, {
                id: 'daggerheart-rest-wrapper',
                type: 'wrapper',
                indent: true,
                after: 'function',
                visibility: { showOn: [{ function: 'dhRest' }] },
                settings: [{
                    id: 'rest.press',
                    label: localize('OnPress'),
                    type: 'select',
                    default: 'short',
                    link: getDocs('other-action'),
                    options: [
                        { value: 'short', label: localize('ShortRest') },
                        { value: 'long', label: localize('LongRest') }
                    ]
                }, {
                    id: 'rest.hold',
                    label: localize('OnHold'),
                    type: 'select',
                    default: 'long',
                    options: [
                        { value: 'none', label: localize('None', 'MD') },
                        { value: 'short', label: localize('ShortRest') },
                        { value: 'long', label: localize('LongRest') }
                    ]
                }]
            }, {
                id: 'colors-table',
                prependColumnVisibility: [
                    { showOn: [{ function: 'dhRollMode' }] },
                    { showOn: [{ function: 'dhRollMode' }] }
                ],
                prependColumns: [
                    { label: localize('OnColor', 'MD') },
                    { label: localize('OffColor', 'MD') }
                ],
                prependRows: [[
                    { id: 'colors.rollModeOn', type: 'color', default: '#FFFF00' },
                    { id: 'colors.rollModeOff', type: 'color', default: '#000000' }
                ]]
            }
        ];
    }
};

/****************************************************************
 * Helpers
 ****************************************************************/

function openRest(actor, shortRest) {
    const target = actor ?? game.user?.character;
    if (!target) return ui.notifications?.warn(game.i18n.localize('MATERIALDECK_DAGGERHEART.NoActor'));

    const Downtime = game.system?.api?.applications?.dialogs?.Downtime;
    if (!Downtime) return ui.notifications?.warn(game.i18n.localize('MATERIALDECK_DAGGERHEART.NoRestApi'));

    return new Downtime(target, shortRest).render({ force: true });
}
