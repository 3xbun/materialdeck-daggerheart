/**
 * Material Deck - Daggerheart
 * actions/tokenModes/tokenMode.js
 *
 * The 'token' action in 'token' mode: shows a Daggerheart stat on the button and
 * optionally performs an action when it's pressed or held.
 */

import { Helpers, STAT_ICONS, localize } from '../../helpers.js';

function getDocs(anchor = 'mode-token') {
    return Helpers.getDocumentationUrl(anchor);
}

/**
 * One entry per value of the 'tokenMode.stats.mode' setting.
 * Each handler receives the Material Deck callback data and returns the button
 * contents: { text, icon, options }.
 */
const STAT_HANDLERS = {
    // Daggerheart is a count-up system: hit points and stress are *marked*, so
    // 0/max is healthy. Those get `reverse` so the colour scale is flipped
    // (green at 0 marked, red at max). Armor is the opposite: it counts the
    // marks you have left, so it keeps the normal scale.
    HP: {
        get: actor => actor.system.resources?.hitPoints,
        format: true,
        reverse: true,
        icon: STAT_ICONS.HP,
        color: '#B30000'
    },
    Stress: {
        get: actor => actor.system.resources?.stress,
        format: true,
        reverse: true,
        icon: STAT_ICONS.Stress,
        color: '#7A3E9D'
    },
    Hope: {
        get: actor => actor.system.resources?.hope,
        format: true,
        gold: '#FFD700',
        icon: STAT_ICONS.Hope,
        color: '#FFD700'
    },
    Armor: {
        get: actor => actor.system.armorScore,
        format: true,
        icon: STAT_ICONS.Armor
    },
    Evasion: {
        get: actor => actor.system.evasion,
        icon: STAT_ICONS.Evasion
    },
    Proficiency: {
        get: actor => actor.system.proficiency,
        icon: STAT_ICONS.Proficiency
    },
    Trait: {
        get: () => null,
        icon: STAT_ICONS.Trait,
        sign: true
    },
    Thresholds: {
        get: actor => actor.system.damageThresholds,
        icon: STAT_ICONS.Thresholds
    },
    Gold: {
        get: actor => actor.system.gold,
        icon: STAT_ICONS.Gold
    },
    Level: {
        get: actor => actor.system.levelData?.level?.current,
        icon: STAT_ICONS.Level
    },
    Scars: {
        get: actor => actor.system.scars,
        icon: STAT_ICONS.Scars
    },
    Fear: {
        get: () => ({ value: Helpers.getFear(), max: Helpers.getMaxFear() }),
        format: true,
        reverse: true,
        icon: STAT_ICONS.Fear
    }
};

export const tokenMode = {

    getActions: function (settings) {
        const actions = { update: [], keyDown: [], keyUp: [], hold: [], dial: [] };
        const stats = settings.tokenMode?.stats?.mode;

        if (STAT_HANDLERS[stats]) {
            actions.update.push({
                run: this.onUpdateStat,
                on: ['updateActor', 'updateItem', 'createToken', 'deleteToken', 'controlToken', 'updateSetting'],
                source: 'stats'
            });
        }

        const onPress = settings.tokenMode?.keyUp?.mode;
        const onHold = settings.tokenMode?.hold?.mode;
        const holdTime = materialDeck.holdTime ?? 1000;

        if (onPress === 'condition') {
            actions.update.push({
                run: this.onUpdateCondition,
                on: ['createActiveEffect', 'deleteActiveEffect', 'controlToken'],
                source: 'onPress'
            });
            actions.keyUp.push({ run: this.onKeyUpCondition, source: 'onPress', stopOnHold: true });
        } else if (onPress === 'roll') {
            actions.keyUp.push({ run: this.onKeyUpRoll, source: 'onPress', stopOnHold: true });
        }

        if (onHold === 'condition') {
            actions.hold.push({ run: this.onKeyUpCondition, delay: holdTime, source: 'onPress' });
        } else if (onHold === 'roll') {
            actions.hold.push({ run: this.onKeyUpRoll, delay: holdTime, source: 'onPress' });
        }

        return actions;
    },

    /****************************************************************
     * Stats
     ****************************************************************/

    onUpdateStat: function (data) {
        const settings = data.settings.tokenMode.stats;
        const mode = settings.mode;
        const stat = STAT_HANDLERS[mode];
        const actor = data.actor;

        if (!stat) return {};
        if (!actor && mode !== 'Fear') return { text: '', icon: '' };

        const value = stat.get(actor);
        let text = '';
        let available, maximum;

        if (mode === 'Trait') {
            const trait = Number(actor?.system?.traits?.[settings.trait ?? 'agility']?.value ?? 0);
            text = Helpers.sign(trait);
        } else if (mode === 'Thresholds') {
            const which = settings.thresholds?.mode ?? 'both';
            const major = value?.major ?? 0;
            const severe = value?.severe ?? 0;
            if (which === 'major') text = `${localize('Major')}: ${major}`;
            else if (which === 'severe') text = `${localize('Severe')}: ${severe}`;
            else text = `${major} / ${severe}`;
        } else if (mode === 'Gold') {
            text = formatGold(value, settings.currency);
        } else if (stat.format) {
            available = Number(value?.value ?? 0);
            maximum = value?.max;
            if (maximum === null || maximum === undefined) {
                text = `${available}`;
                maximum = available;
            } else {
                // The box renders its own numbers, but for reversed resources
                // the value we send is inverted, so pass the label explicitly.
                text = `${available}/${maximum}`;
            }
        } else {
            text = value === undefined || value === null ? '' : `${value}`;
        }

        // Only send 'uses' when a box or bar was asked for: sending it in
        // number mode makes Material Deck draw an empty box over the button.
        const options = {};
        const displayMode = settings.modeDisplay ?? 'nr';

        if (stat.format && (displayMode === 'box' || displayMode === 'bar')) {
            if (stat.gold) {
                // Hope has no "good/bad" gradient: fill the button gold instead.
                options.uses = {
                    available,
                    maximum,
                    heart: stat.gold
                };
            } else {
                // Material Deck colours the box/bar from available/maximum and
                // treats a full value as healthy, so a counted-up resource is
                // sent as its remainder and labelled with its real numbers.
                options.uses = {
                    available: stat.reverse ? Math.max(maximum - available, 0) : available,
                    maximum,
                    text: text || `${available}/${maximum}`,
                    heart: showStatIcon(data, stat) ? stat.color : undefined,
                    box: displayMode === 'box',
                    bar: displayMode === 'bar'
                };
            }
        }

        return {
            text,
            icon: showStatIcon(data, stat) ? stat.icon : '',
            options
        };
    },

    /****************************************************************
     * On press / hold
     ****************************************************************/

    onUpdateCondition: function (data) {
        const settings = data.settings.tokenMode.keyUp.condition;
        if (data.hook && ['createActiveEffect', 'deleteActiveEffect'].includes(data.hook)) {
            const effect = data.args?.[0];
            if (effect?.parent?.id && data.actor && effect.parent.id !== data.actor.id) return 'doNothing';
        }

        const active = data.actor ? isConditionActive(data.actor, settings.condition) : false;
        const showIcon = data.settings.display?.icon === 'onPress'
            || data.settings.tokenMode?.[data.actionType]?.mode === 'condition';

        return {
            icon: showIcon ? getConditionIcon(settings.condition) : '',
            options: {
                dim: showIcon,
                border: true,
                borderColor: active ? onColor(data) : offColor(data)
            }
        };
    },

    onKeyUpCondition: async function (data) {
        const settings = data.settings.tokenMode[data.actionType]?.condition;
        if (!data.actor || !settings) return;

        if (settings.condition === 'removeAll') {
            const ids = data.actor.effects.map(e => e.id);
            if (ids.length) await data.actor.deleteEmbeddedDocuments('ActiveEffect', ids);
        } else {
            await data.actor.toggleStatusEffect(settings.condition);
        }
    },

    onKeyUpRoll: async function (data) {
        const settings = data.settings.tokenMode[data.actionType]?.roll;
        if (!data.actor) return;

        const mode = !settings.mode || settings.mode === 'default'
            ? Helpers.rollMode?.get() ?? 'normal'
            : settings.mode;

        const event = settings.dialog ? undefined : { shiftKey: true };
        const trait = settings.trait ?? 'agility';

        return data.actor.rollTrait(trait, {
            roll: {
                type: 'trait',
                trait,
                advantage: mode === 'advantage' ? 1 : mode === 'disadvantage' ? -1 : 0
            },
            ...(event ? { event } : {})
        });
    },

    /****************************************************************
     * Settings
     ****************************************************************/

    getSettings: function () {
        return [
            {
                id: 'tokenMode.stats.mode',
                appendOptions: Object.keys(STAT_HANDLERS).map(value => ({
                    value,
                    label: getStatLabel(value)
                }))
            }, {
                id: 'daggerheart-tokenMode-stats-wrapper',
                type: 'wrapper',
                after: 'tokenMode.stats.mode',
                indent: 1,
                settings: [
                    {
                        label: localize('Mode', 'MD'),
                        id: 'tokenMode.stats.modeDisplay',
                        type: 'select',
                        default: 'nr',
                        options: [
                            { value: 'nr', label: localize('Number') },
                            { value: 'box', label: localize('Box') },
                            { value: 'bar', label: localize('Bar') }
                        ],
                        visibility: {
                            showOn: ['HP', 'Stress', 'Hope', 'Armor', 'Fear'].map(m => ({ 'tokenMode.stats.mode': m }))
                        }
                    }, {
                        label: localize('Trait'),
                        id: 'tokenMode.stats.trait',
                        type: 'select',
                        default: 'agility',
                        options: Helpers.getTraits(),
                        visibility: { showOn: [{ 'tokenMode.stats.mode': 'Trait' }] }
                    }, {
                        label: localize('Thresholds'),
                        id: 'tokenMode.stats.thresholds.mode',
                        type: 'select',
                        default: 'both',
                        options: [
                            { value: 'both', label: localize('Both') },
                            { value: 'major', label: localize('Major') },
                            { value: 'severe', label: localize('Severe') }
                        ],
                        visibility: { showOn: [{ 'tokenMode.stats.mode': 'Thresholds' }] }
                    }, {
                        label: localize('Type', 'ALL'),
                        id: 'tokenMode.stats.currency',
                        type: 'select',
                        default: 'all',
                        options: [{ value: 'all', label: localize('All', 'MD') }, ...Helpers.getCurrencyTypes()],
                        visibility: { showOn: [{ 'tokenMode.stats.mode': 'Gold' }] }
                    }
                ]
            },
            ...getTokenOnPress('keyUp'),
            ...getTokenOnPress('hold')
        ];
    }
};

/****************************************************************
 * Helpers
 ****************************************************************/

function getStatLabel(mode) {
    if (mode === 'Fear') return localize('Fear');
    if (mode === 'Trait') return localize('Trait');
    if (mode === 'Thresholds') return localize('DamageThresholds');
    return localize(mode);
}

function formatGold(gold, which = 'all') {
    if (!gold) return '';
    const keys = ['coins', 'handfuls', 'bags', 'chests'];
    if (which && which !== 'all') return `${gold[which] ?? 0}`;
    const parts = keys.filter(k => (gold[k] ?? 0) !== 0).map(k => `${gold[k]}${localize(`Short.${k}`)}`);
    return parts.join(' ') || '0';
}

function showStatIcon(data, stat) {
    return Boolean(stat.icon) && data.settings.display?.icon === 'stats';
}

function onColor(data) {
    return data.settings.colors?.on ?? '#FF6400';
}

function offColor(data) {
    return data.settings.colors?.off ?? '#000000';
}

function isConditionActive(actor, condition) {
    if (condition === 'removeAll') return actor.statuses?.size > 0;
    return actor.statuses?.has(condition) ?? false;
}

function getConditionIcon(condition) {
    if (condition === 'removeAll') return 'fas fa-broom';
    return CONFIG.statusEffects.find(e => e.id === condition)?.img ?? 'fas fa-circle-question';
}

function getConditionList() {
    return CONFIG.statusEffects.map(effect => ({
        value: effect.id,
        label: effect.name ?? game.i18n.localize(effect.label ?? effect.id)
    }));
}

function getTokenOnPress(actionType) {
    return [
        {
            id: `tokenMode.${actionType}.mode`,
            appendOptions: [
                { value: 'condition', label: localize('ToggleCondition') },
                { value: 'roll', label: localize('TraitRoll') }
            ]
        }, {
            id: `daggerheart-${actionType}-wrapper`,
            type: 'wrapper',
            after: `tokenMode.${actionType}.mode`,
            indent: 1,
            settings: [
                {
                    label: localize('Condition'),
                    id: `tokenMode.${actionType}.condition.condition`,
                    type: 'select',
                    link: getDocs('mode-token'),
                    visibility: { showOn: [{ [`tokenMode.${actionType}.mode`]: 'condition' }] },
                    options: [
                        { value: 'removeAll', label: localize('RemoveAll') },
                        ...getConditionList()
                    ]
                }, {
                    label: localize('Roll'),
                    id: `tokenMode.${actionType}.roll.mode`,
                    type: 'select',
                    link: getDocs('mode-token'),
                    visibility: { showOn: [{ [`tokenMode.${actionType}.mode`]: 'roll' }] },
                    options: [
                        { value: 'default', label: localize('Default') },
                        ...Helpers.getRollModes()
                    ]
                }, {
                    label: localize('Trait'),
                    id: `tokenMode.${actionType}.roll.trait`,
                    type: 'select',
                    indent: true,
                    default: 'agility',
                    options: Helpers.getTraits(),
                    visibility: { showOn: [{ [`tokenMode.${actionType}.mode`]: 'roll' }] }
                }, {
                    label: localize('ShowDialog'),
                    id: `tokenMode.${actionType}.roll.dialog`,
                    type: 'checkbox',
                    indent: true,
                    default: false,
                    visibility: { showOn: [{ [`tokenMode.${actionType}.mode`]: 'roll' }] }
                }
            ]
        }
    ];
}
