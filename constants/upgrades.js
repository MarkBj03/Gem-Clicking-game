import { defaultUpgradeValues } from "./defaultValues.js";
function createUpgrades(){
    const upgradesContainer = document.getElementById("upgrades-container");
    const template = document.getElementById("upgrade-template").textContent;

    defaultUpgradeValues.forEach((obj) => {
        let html= template;

        Object.keys(obj).forEach((key) => {
            const regex = new RegExp(`{{${key}}}`, 'g');
            html = html.replace(regex, obj[key]);
        });

        // append without re-parsing the container's existing HTML to avoid
        // recreating existing nodes (which would invalidate stored DOM refs)
        upgradesContainer.insertAdjacentHTML('beforeend', html);
    })
}
createUpgrades();

export const upgrades = [
    {
        name: "clicker",
        cost: document.querySelector('.clicker-cost'),
        parseCost: parseFloat(document.querySelector('.clicker-cost').innerHTML),
        increase: document.querySelector('.clicker-increase'),
        parseIncrease: parseFloat(document.querySelector('.clicker-increase').innerHTML),
        level: document.querySelector('.clicker-level'),
        powerUps: [
            {
                name: "2x Fire Power",
                description: "Doubles the power of your Fire Damage.",
                multiplyer: 2,
            },
            {
                name: "3x Fire Power",
                description: "Triple the power of your Fire Damage.",
                multiplyer: 3,
            },
            {
                name: "4x Fire Power",
                description: "Quadruple the power of your Fire Damage.",
                multiplyer: 4,
            },
        ],
        gemMultiplier: 1.025,
        costMultiplier: 1.12,
    },
    {
        name: "glitch",
        cost: document.querySelector('.glitch-cost'),
        parseCost: parseFloat(document.querySelector('.glitch-cost').innerHTML),
        increase: document.querySelector('.glitch-increase'),
        parseIncrease: parseFloat(document.querySelector('.glitch-increase').innerHTML),
        level: document.querySelector('.glitch-level'),
        powerUps: [
            {
                name: "2x Glitch Income",
                description: "Doubles the Power of your Glitch Error.",
                multiplyer: 2,
            },
            {
                name: "3x Glitch Income",
                description: "Triple the Power of your Glitch Error.",
                multiplyer: 3,
            },
            {
                name: "4x Glitch Income",
                description: "Quadruple the Power of your Glitch Error.",
                multiplyer: 4,
            },
        ],
        power: 0,
        gemMultiplier: 1.03,
        costMultiplier: 1.115,
    },
    {
        name: "crazy",
        cost: document.querySelector('.crazy-cost'),
        parseCost: parseFloat(document.querySelector('.crazy-cost').innerHTML),
        increase: document.querySelector('.crazy-increase'),
        parseIncrease: parseFloat(document.querySelector('.crazy-increase').innerHTML),
        level: document.querySelector('.crazy-level'),
        powerUps: [
            {
                name: "2x Powah",
                description: "Doubles the power of Nyaqii.",
                multiplyer: 2,
            },
            {
                name: "3x Powah",
                description: "Triple the power of Nyaqii.",
                multiplyer: 3,
            },
            {
                name: "4x Powah",
                description: "Quadruple the power of Nyaqii.",
                multiplyer: 4,
            },
        ],
        power: 0,
        gemMultiplier: 1.035,
        costMultiplier: 1.11,
    },
    {
        name: "kityee",
        cost: document.querySelector('.kityee-cost'),
        parseCost: parseFloat(document.querySelector('.kityee-cost').innerHTML),
        increase: document.querySelector('.kityee-increase'),
        parseIncrease: parseFloat(document.querySelector('.kityee-increase').innerHTML),
        level: document.querySelector('.kityee-level'),
        powerUps: [
            {
                name: "2x Harvest Power",
                description: "Doubles the power of  Harvesting.",
                multiplyer: 2,
            },
            {
                name: "3x Harvest Power",
                description: "Triple the power of Harvesting.",
                multiplyer: 3,
            },
            {
                name: "4x Harvest Power",
                description: "Quadruple the power of Harvesting.",
                multiplyer: 4,
            },
        ],
        power: 0,
        gemMultiplier: 1.04,
        costMultiplier: 1.10,
    },
    {
        name: "voidrift",
        cost: document.querySelector('.voidrift-cost'),
        parseCost: parseFloat(document.querySelector('.voidrift-cost')?.innerHTML || '800000'),
        increase: document.querySelector('.voidrift-increase'),
        parseIncrease: parseFloat(document.querySelector('.voidrift-increase')?.innerHTML || '12000'),
        level: document.querySelector('.voidrift-level'),
        powerUps: [
            { name: "2x Void Rift",   description: "Doubles the power of Void Rift.",     multiplyer: 2 },
            { name: "3x Void Rift",   description: "Triple the power of Void Rift.",      multiplyer: 3 },
            { name: "4x Void Rift",   description: "Quadruple the power of Void Rift.",   multiplyer: 4 },
        ],
        power: 0, gemMultiplier: 1.045, costMultiplier: 1.105,
    },
    {
        name: "starflare",
        cost: document.querySelector('.starflare-cost'),
        parseCost: parseFloat(document.querySelector('.starflare-cost')?.innerHTML || '5000000'),
        increase: document.querySelector('.starflare-increase'),
        parseIncrease: parseFloat(document.querySelector('.starflare-increase')?.innerHTML || '75000'),
        level: document.querySelector('.starflare-level'),
        powerUps: [
            { name: "2x Star Flare",  description: "Doubles the power of Star Flare.",   multiplyer: 2 },
            { name: "3x Star Flare",  description: "Triple the power of Star Flare.",    multiplyer: 3 },
            { name: "4x Star Flare",  description: "Quadruple the power of Star Flare.", multiplyer: 4 },
        ],
        power: 0, gemMultiplier: 1.05, costMultiplier: 1.10,
    },
    {
        name: "soulfire",
        cost: document.querySelector('.soulfire-cost'),
        parseCost: parseFloat(document.querySelector('.soulfire-cost')?.innerHTML || '25000000'),
        increase: document.querySelector('.soulfire-increase'),
        parseIncrease: parseFloat(document.querySelector('.soulfire-increase')?.innerHTML || '400000'),
        level: document.querySelector('.soulfire-level'),
        powerUps: [
            { name: "2x Soul Ignition",  description: "Doubles Soul Ignition power.",    multiplyer: 2 },
            { name: "3x Soul Ignition",  description: "Triple Soul Ignition power.",     multiplyer: 3 },
            { name: "4x Soul Ignition",  description: "Quadruple Soul Ignition power.",  multiplyer: 4 },
        ],
        power: 0, gemMultiplier: 1.055, costMultiplier: 1.095,
    },
]

export const powerUpInteval = [10, 20, 30, 50, 100, 150, 200, 300, 500, 750, 1000, 1250, 1500, 1750, 2000, 2500, 3000, 3500, 4000, 4500, 5000];