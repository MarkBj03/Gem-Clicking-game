export const defaultUpgradeValues = [
  { id: 'clicker',      title: 'Fire Damage',     image: './assets/clicker-white.png', cost: 10,           increase: 1,             type: "upgrade" },
  { id: 'glitch',       title: 'Passive Error',   image: './assets/Glitch.png',        cost: 2500,         increase: 40,            type: "upgrade" },
  { id: 'crazy',        title: 'Nyaqii Powah',    image: './assets/Crazy_woman.png',   cost: 30000,        increase: 200,           type: "upgrade" },
  { id: 'kityee',       title: 'Ky Harvester',    image: './assets/kityeee.png',       cost: 150000,       increase: 1980,          type: "upgrade" },
  { id: 'voidrift',     title: 'Void Rift',        image: './assets/Glitch.png',        cost: 800000,       increase: 12000,         type: "upgrade" },
  { id: 'starflare',    title: 'Star Flare',       image: './assets/clicker-white.png', cost: 5000000,      increase: 75000,         type: "upgrade" },
  { id: 'soulfire',     title: 'Soul Ignition',    image: './assets/Crazy_woman.png',   cost: 25000000,     increase: 400000,        type: "upgrade" },
  { id: 'shadowblade',  title: 'Shadow Blade',     image: './assets/Glitch.png',        cost: 500000000,    increase: 3500000,       type: "upgrade" },
  { id: 'prismcore',    title: 'Prism Core',       image: './assets/clicker-white.png', cost: 8000000000,   increase: 60000000,      type: "upgrade" },
  { id: 'voidlord',     title: 'Void Lord',         image: './assets/Glitch.png',        cost: 150000000000, increase: 1200000000,    type: "upgrade" },
  { id: 'stormweaver',  title: 'Storm Weaver',      image: './assets/Crazy_woman.png',   cost: 3000000000000,increase: 25000000000,   type: "upgrade" },
  { id: 'celestialcore',title: 'Celestial Core',   image: './assets/kityeee.png',       cost: 75000000000000,increase:650000000000,  type: "upgrade" },
  { id: 'omnishard',    title: 'Omni Shard',        image: './assets/clicker-white.png', cost: 2000000000000000,increase:20000000000000,type:"upgrade"},
];

defaultUpgradeValues[1].requires   = { name: 'clicker',       level: 10 };
defaultUpgradeValues[2].requires   = { name: 'glitch',        level: 15 };
defaultUpgradeValues[3].requires   = { name: 'crazy',         level: 20 };
defaultUpgradeValues[4].requires   = { name: 'kityee',        level: 25 };
defaultUpgradeValues[5].requires   = { name: 'voidrift',      level: 35 };
defaultUpgradeValues[6].requires   = { name: 'starflare',     level: 50 };
defaultUpgradeValues[7].requires   = { name: 'soulfire',      level: 20 };
defaultUpgradeValues[8].requires   = { name: 'shadowblade',   level: 15 }; defaultUpgradeValues[8].requiresPrestige  = 5;
defaultUpgradeValues[9].requires   = { name: 'prismcore',     level: 20 }; defaultUpgradeValues[9].requiresPrestige  = 10;
defaultUpgradeValues[10].requires  = { name: 'voidlord',      level: 20 }; defaultUpgradeValues[10].requiresPrestige = 20;
defaultUpgradeValues[11].requires  = { name: 'stormweaver',   level: 25 }; defaultUpgradeValues[11].requiresPrestige = 35;
defaultUpgradeValues[12].requires  = { name: 'celestialcore', level: 30 }; defaultUpgradeValues[12].requiresPrestige = 50;

export const defaultSkillValues = [
  { id:'stronger-clicks', title:"Stronger Clicks",  description:"Increases the power of your clicks by 50% for 30 seconds.",                              image:"./assets/moon.png",        cd:600,  cost:15000,    type:"skill" },
  { id:'glitch-surge',    title:"Glitch Surge",      description:"Gain 600x worth of Money/s instantly.",                                                  image:"./assets/glitch-skill.png",cd:1200, cost:500000,   type:"skill" },
  { id:'critical-storm',  title:"Critical Storm",    description:"For 25 seconds clicks have a 30% chance to deal 5x damage.",                             image:"./assets/moon.png",        cd:1000, cost:200000,   type:"skill", requiresPrestige:1 },
  { id:'time-warp',       title:"Time Warp",         description:"Instantly gain 1200x worth of Money/s and boost Money/s by 3x for 12 seconds.",          image:"./assets/glitch-skill.png",cd:2000, cost:2000000,  type:"skill", requiresPrestige:2 },
  { id:'void-pulse',      title:"Void Pulse",        description:"Increases the power of your clicks by 200% for 15 seconds.",                             image:"./assets/moon.png",        cd:900,  cost:5000000,  type:"skill", requiresPrestige:3 },
];

export const defaultArtifactValues = [
  { id:'gem-of-fortune',  title:"Gem of Fortune",    description:"Increases your Gem gain permanently.",                                    image:"./assets/artifact-gem.png", cost:2, perLevelMultiplierAdd:0.5,  costMultiplier:1.5,   type:"artifact" },
];

export const extraArtifactValues = [
  { id:'relic-amplifier', title:'Relic Amplifier',   description:'Permanently boosts Gem and Relic gains per level.',                       image:'./assets/relic-amp.png',    cost:2, perLevelMultiplierAdd:0.12, costMultiplier:1.112, type:'artifact' },
  { id:'lucky-gem',       title:'Lucky Gem',         description:'Raises crit chance and adds a permanent click bonus.',                    image:'./assets/lucky-gem.png',    cost:2, perLevelMultiplierAdd:0.08, costMultiplier:1.102, critChancePerLevel:0.6, type:'artifact' },
  { id:'void-crystal',    title:'Void Crystal',      description:'Massively boosts all gem income. Requires 1 Prestige.',                   image:'./assets/relic-amp.png',    cost:2, perLevelMultiplierAdd:0.35, costMultiplier:1.28,  type:'artifact', requiresPrestige:1 },
  { id:'star-shard',      title:'Star Shard',        description:'Boosts crit chance greatly and gem income. Requires 2 Prestiges.',        image:'./assets/lucky-gem.png',    cost:2, perLevelMultiplierAdd:0.25, costMultiplier:1.22,  critChancePerLevel:0.05, type:'artifact', requiresPrestige:2 },
  { id:'soul-ember',      title:'Soul Ember',        description:'Passive income multiplied heavily. Requires 3 Prestiges.',                image:'./assets/artifact-gem.png', cost:2, perLevelMultiplierAdd:0.6,  costMultiplier:1.45,  type:'artifact', requiresPrestige:3 },
];

export const extraSkillValues = [
  { id:'critical-strikes',title:'Critical Strikes',  description:'For 20 seconds clicks have a 15% chance to deal 3x damage.',             image:'./assets/moon.png',         cd:800,  cost:25000,   type:'skill' },
  { id:'overflow-surge',  title:'Overflow Surge',    description:'Instantly gain 200x worth of Money/s and boost Money/s by 2x for 8 seconds.', image:'./assets/glitch-skill.png',cd:1400, cost:750000, type:'skill' },
];