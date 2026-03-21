import { defaultUpgradeValues } from "./defaultValues.js";

function createUpgrades(){
    const upgradesContainer = document.getElementById("upgrades-container");
    const template = document.getElementById("upgrade-template").textContent;
    defaultUpgradeValues.forEach((obj) => {
        let html = template;
        Object.keys(obj).forEach((key) => {
            const regex = new RegExp(`{{${key}}}`, 'g');
            html = html.replace(regex, obj[key]);
        });
        upgradesContainer.insertAdjacentHTML('beforeend', html);
    });
}
createUpgrades();

function _q(cls)  { return document.querySelector(`.${cls}`); }
function _qf(cls) { return parseFloat(_q(cls)?.innerHTML || '0'); }

export const upgrades = [
    {
        name:"clicker",      cost:_q('clicker-cost'),      parseCost:_qf('clicker-cost'),      increase:_q('clicker-increase'),      parseIncrease:_qf('clicker-increase'),      level:_q('clicker-level'),
        powerUps:[{name:"2x Fire Power",description:"Doubles Fire Damage.",multiplyer:2},{name:"3x Fire Power",description:"Triple Fire Damage.",multiplyer:3},{name:"4x Fire Power",description:"Quadruple Fire Damage.",multiplyer:4}],
        gemMultiplier:1.025, costMultiplier:1.12,
    },
    {
        name:"glitch",       cost:_q('glitch-cost'),       parseCost:_qf('glitch-cost'),       increase:_q('glitch-increase'),       parseIncrease:_qf('glitch-increase'),       level:_q('glitch-level'),
        powerUps:[{name:"2x Glitch Income",description:"Doubles Glitch Error.",multiplyer:2},{name:"3x Glitch Income",description:"Triple Glitch Error.",multiplyer:3},{name:"4x Glitch Income",description:"Quadruple Glitch Error.",multiplyer:4}],
        power:0, gemMultiplier:1.03, costMultiplier:1.115,
    },
    {
        name:"crazy",        cost:_q('crazy-cost'),        parseCost:_qf('crazy-cost'),        increase:_q('crazy-increase'),        parseIncrease:_qf('crazy-increase'),        level:_q('crazy-level'),
        powerUps:[{name:"2x Powah",description:"Doubles Nyaqii power.",multiplyer:2},{name:"3x Powah",description:"Triple Nyaqii power.",multiplyer:3},{name:"4x Powah",description:"Quadruple Nyaqii power.",multiplyer:4}],
        power:0, gemMultiplier:1.035, costMultiplier:1.11,
    },
    {
        name:"kityee",       cost:_q('kityee-cost'),       parseCost:_qf('kityee-cost'),       increase:_q('kityee-increase'),       parseIncrease:_qf('kityee-increase'),       level:_q('kityee-level'),
        powerUps:[{name:"2x Harvest Power",description:"Doubles Harvesting.",multiplyer:2},{name:"3x Harvest Power",description:"Triple Harvesting.",multiplyer:3},{name:"4x Harvest Power",description:"Quadruple Harvesting.",multiplyer:4}],
        power:0, gemMultiplier:1.04, costMultiplier:1.10,
    },
    {
        name:"voidrift",     cost:_q('voidrift-cost'),     parseCost:_qf('voidrift-cost'),     increase:_q('voidrift-increase'),     parseIncrease:_qf('voidrift-increase'),     level:_q('voidrift-level'),
        powerUps:[{name:"2x Void Rift",description:"Doubles Void Rift.",multiplyer:2},{name:"3x Void Rift",description:"Triple Void Rift.",multiplyer:3},{name:"4x Void Rift",description:"Quadruple Void Rift.",multiplyer:4}],
        power:0, gemMultiplier:1.045, costMultiplier:1.105,
    },
    {
        name:"starflare",    cost:_q('starflare-cost'),    parseCost:_qf('starflare-cost'),    increase:_q('starflare-increase'),    parseIncrease:_qf('starflare-increase'),    level:_q('starflare-level'),
        powerUps:[{name:"2x Star Flare",description:"Doubles Star Flare.",multiplyer:2},{name:"3x Star Flare",description:"Triple Star Flare.",multiplyer:3},{name:"4x Star Flare",description:"Quadruple Star Flare.",multiplyer:4}],
        power:0, gemMultiplier:1.05, costMultiplier:1.10,
    },
    {
        name:"soulfire",     cost:_q('soulfire-cost'),     parseCost:_qf('soulfire-cost'),     increase:_q('soulfire-increase'),     parseIncrease:_qf('soulfire-increase'),     level:_q('soulfire-level'),
        powerUps:[{name:"2x Soul Ignition",description:"Doubles Soul Ignition.",multiplyer:2},{name:"3x Soul Ignition",description:"Triple Soul Ignition.",multiplyer:3},{name:"4x Soul Ignition",description:"Quadruple Soul Ignition.",multiplyer:4}],
        power:0, gemMultiplier:1.055, costMultiplier:1.095,
    },
    {
        name:"shadowblade",  cost:_q('shadowblade-cost'),  parseCost:_qf('shadowblade-cost'),  increase:_q('shadowblade-increase'),  parseIncrease:_qf('shadowblade-increase'),  level:_q('shadowblade-level'),
        powerUps:[{name:"2x Shadow Blade",description:"Doubles Shadow Blade.",multiplyer:2},{name:"3x Shadow Blade",description:"Triple Shadow Blade.",multiplyer:3},{name:"4x Shadow Blade",description:"Quadruple Shadow Blade.",multiplyer:4}],
        power:0, gemMultiplier:1.06, costMultiplier:1.09,
    },
    {
        name:"prismcore",    cost:_q('prismcore-cost'),    parseCost:_qf('prismcore-cost'),    increase:_q('prismcore-increase'),    parseIncrease:_qf('prismcore-increase'),    level:_q('prismcore-level'),
        powerUps:[{name:"2x Prism Core",description:"Doubles Prism Core.",multiplyer:2},{name:"3x Prism Core",description:"Triple Prism Core.",multiplyer:3},{name:"4x Prism Core",description:"Quadruple Prism Core.",multiplyer:4}],
        power:0, gemMultiplier:1.065, costMultiplier:1.085,
    },
    {
        name:"voidlord",     cost:_q('voidlord-cost'),     parseCost:_qf('voidlord-cost'),     increase:_q('voidlord-increase'),     parseIncrease:_qf('voidlord-increase'),     level:_q('voidlord-level'),
        powerUps:[{name:"2x Void Lord",description:"Doubles Void Lord.",multiplyer:2},{name:"3x Void Lord",description:"Triple Void Lord.",multiplyer:3},{name:"4x Void Lord",description:"Quadruple Void Lord.",multiplyer:4}],
        power:0, gemMultiplier:1.07, costMultiplier:1.08,
    },
    {
        name:"stormweaver",  cost:_q('stormweaver-cost'),  parseCost:_qf('stormweaver-cost'),  increase:_q('stormweaver-increase'),  parseIncrease:_qf('stormweaver-increase'),  level:_q('stormweaver-level'),
        powerUps:[{name:"2x Storm Weaver",description:"Doubles Storm Weaver.",multiplyer:2},{name:"3x Storm Weaver",description:"Triple Storm Weaver.",multiplyer:3},{name:"4x Storm Weaver",description:"Quadruple Storm Weaver.",multiplyer:4}],
        power:0, gemMultiplier:1.075, costMultiplier:1.075,
    },
    {
        name:"celestialcore",cost:_q('celestialcore-cost'),parseCost:_qf('celestialcore-cost'),increase:_q('celestialcore-increase'),parseIncrease:_qf('celestialcore-increase'),level:_q('celestialcore-level'),
        powerUps:[{name:"2x Celestial",description:"Doubles Celestial Core.",multiplyer:2},{name:"3x Celestial",description:"Triple Celestial Core.",multiplyer:3},{name:"4x Celestial",description:"Quadruple Celestial Core.",multiplyer:4}],
        power:0, gemMultiplier:1.08, costMultiplier:1.07,
    },
    {
        name:"omnishard",    cost:_q('omnishard-cost'),    parseCost:_qf('omnishard-cost'),    increase:_q('omnishard-increase'),    parseIncrease:_qf('omnishard-increase'),    level:_q('omnishard-level'),
        powerUps:[{name:"2x Omni Shard",description:"Doubles Omni Shard.",multiplyer:2},{name:"3x Omni Shard",description:"Triple Omni Shard.",multiplyer:3},{name:"4x Omni Shard",description:"Quadruple Omni Shard.",multiplyer:4}],
        power:0, gemMultiplier:1.085, costMultiplier:1.065,
    },
];

export const powerUpInteval = [10,20,30,50,100,150,200,300,500,750,1000,1250,1500,1750,2000,2500,3000,3500,4000,4500,5000];