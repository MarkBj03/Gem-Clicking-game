import { powerUpInteval, upgrades } from "./constants/upgrades.js";
import { defaultUpgradeValues, defaultArtifactValues, extraArtifactValues } from "./constants/defaultValues.js";
import { skills } from "./constants/skills.js";
// import artifacts for side effects (renders artifact cards)
import "./constants/artifacts.js";

// ─── Rework: upgrade costs, level requirements, remove prestige gates ─────────
// Patch defaultUpgradeValues costs (starting from crazy/Nyaqii Powah)
// These run after import so the source files don't need to change.
(function _patchUpgradeCosts(){
    // ═══════════════════════════════════════════════════════════════════════
    // CORE ECONOMY — based on clean formula: cost = base × mult^level
    // Reference design: https://github.com/idle-game-design-patterns
    //
    // UPGRADE_CONFIG mirrors reference UPGRADE_CONFIG pattern:
    //   baseCost  — starting price (affordable early)
    //   multiplier — per-level cost growth (1.12–1.18)
    //   power      — income added per level (click power or gps)
    //
    // PRESTIGE SCALING:
    //   upgrade costs scale × (1 + prestige × 0.04)  — gentle cost increase
    //   player power scales × (1 + prestige × 0.15)  — meaningful bonus
    //
    // SIMULATION (10 clicks/s, prestige at 10× GPS threshold):
    //   P1 ≈ 8–12 min  P2 ≈ 12–18 min  each cycle ~15% faster
    // ═══════════════════════════════════════════════════════════════════════

    const UPGRADE_ECONOMY = {
        //         baseCost    mult   power  unlock(requires)
        clicker:   { cost: 10,        mult: 1.12, power: 1    },
        glitch:    { cost: 200,       mult: 1.13, power: 8,    req: { name:'clicker',  level:10 } },
        crazy:     { cost: 3_000,     mult: 1.14, power: 40,   req: { name:'glitch',   level:15 } },
        kityee:    { cost: 40_000,    mult: 1.15, power: 200,  req: { name:'crazy',    level:20 } },
        voidrift:  { cost: 600_000,   mult: 1.16, power: 1_200, req: { name:'kityee',  level:25 } },
        starflare: { cost: 8_000_000, mult: 1.17, power: 8_000, req: { name:'voidrift', level:35 } },
        soulfire:      { cost: 100_000_000,         mult:1.18, power:50_000,          req: { name:'starflare',     level:50 } },
        shadowblade:   { cost: 500_000_000,         mult:1.19, power:3_500_000,      req: { name:'soulfire',      level:20 } },
        prismcore:     { cost: 8_000_000_000,        mult:1.20, power:60_000_000,     req: { name:'shadowblade',   level:15 } },
        voidlord:      { cost: 150_000_000_000,      mult:1.20, power:1_200_000_000,  req: { name:'prismcore',     level:20 } },
        stormweaver:   { cost: 3_000_000_000_000,    mult:1.21, power:25_000_000_000, req: { name:'voidlord',      level:20 } },
        celestialcore: { cost: 75_000_000_000_000,   mult:1.21, power:650_000_000_000,req: { name:'stormweaver',   level:25 } },
        omnishard:     { cost: 2_000_000_000_000_000,mult:1.22, power:2e13,           req: { name:'celestialcore', level:30 } },
    };

    defaultUpgradeValues.forEach(def => {
        if(!def) return;
        const eco = UPGRADE_ECONOMY[def.id];
        if(!eco) return;
        def.cost = eco.cost;
        // Only clear requiresPrestige for base 7 upgrades - extended ones keep their prestige gate
        const baseIds = ['clicker','glitch','crazy','kityee','voidrift','starflare','soulfire'];
        if(baseIds.includes(def.id)) delete def.requiresPrestige;
        if(eco.req) def.requires = eco.req;
        else if(baseIds.includes(def.id)) delete def.requires;
    });

    // Per-level cost & income scaling (maps to upgrades.js costMultiplier / gemMultiplier)
    const scalingPatches = {
        clicker:   { costMultiplier: 1.12, gemMultiplier: 1.020 },
        glitch:    { costMultiplier: 1.13, gemMultiplier: 1.022 },
        crazy:     { costMultiplier: 1.14, gemMultiplier: 1.024 },
        kityee:    { costMultiplier: 1.15, gemMultiplier: 1.026 },
        voidrift:  { costMultiplier: 1.16, gemMultiplier: 1.028 },
        starflare: { costMultiplier: 1.17, gemMultiplier: 1.030 },
        soulfire:  { costMultiplier: 1.18, gemMultiplier: 1.032 },
    };
    defaultUpgradeValues.forEach(def => {
        if(!def) return;
        const sp = scalingPatches[def.id];
        if(sp){ def.costMultiplier = sp.costMultiplier; def.gemMultiplier = sp.gemMultiplier; }
    });

    // ── PRESTIGE BONUSES (reference: getPrestigeBonus) ──────────────────────
    // income  × (1 + prestige × 0.15) — each prestige = +15% power
    // costs   × (1 + prestige × 0.04) — gentle resistance
    window._prestigeGpcBonus = 0.15;
    window._prestigeGpsMult  = 0.12;
    window._prestigeCostScaling = 0.04; // applied in _doPrestige cost recalc

    // ── SKILL COSTS (tiered + prestige × 1.4) ───────────────────────────────
    const skillPatches = {
        // Parser reads: 'click'/'clicks' → click boost | 'crit'/'chance' → crit | 'gain'+'money' → GPS surge
        'stronger-clicks': { cost:   5_000, cd: 800,  desc:'Boosts click power by 25% for 30 seconds.' },
        'critical-strikes':{ cost:  20_000, cd:1000,  desc:'Clicks have a 10% chance to deal 2x damage for 20 seconds.' },
        'glitch-surge':    { cost: 150_000, cd:2000,  desc:'Instantly gain 5x worth of money/s.' },
        'critical-storm':  { cost: 400_000, cd:1800,  desc:'Clicks have a 15% chance to deal 3x damage for 25 seconds.' },
        'void-pulse':      { cost:1_500_000,cd:1600,  desc:'Boosts click power by 60% for 20 seconds.' },
        'overflow-surge':  { cost:6_000_000,cd:3000,  desc:'Instantly gain 8x worth of money/s and boost money by 1.3x for 10 seconds.' },
        'time-warp':       { cost:20_000_000,cd:4500, desc:'Instantly gain 15x worth of money/s and boost money by 1.6x for 8 seconds.' },
    };
    window._skillPatches = skillPatches;
    window._skillPrestigeCostMult = 1.4;

    // Apply skill patches immediately AND after a short delay (skills.js may not have rendered yet)
    function _applySkillCostPatches(){
        try{
            Object.entries(skillPatches).forEach(([id,p])=>{
                const scaledCost = Math.round(p.cost * Math.pow(1.4, (typeof prestigeCount!=='undefined'?prestigeCount:0)));
                const s=(typeof skills!=='undefined'?skills:[]).find(s=>s.id===id);
                if(s){ s.cost=scaledCost; if(p.cd)s.cd=p.cd; if(p.desc)s.description=p.desc; }
                const card=document.getElementById(`${id}-upgrade`);
                if(card){
                    const costEl=card.querySelector(`[class$="-cost"]`)||document.getElementById(`${id}-cost`);
                    if(costEl) costEl.innerHTML=formatNum(scaledCost);
                    if(p.desc){const d=document.getElementById(`${id}-next-p`);if(d)d.innerHTML=p.desc;}
                }
            });
        }catch(e){}
    }
    _applySkillCostPatches();
    setTimeout(_applySkillCostPatches, 400);

    // ── ARTIFACT ECONOMY ────────────────────────────────────────────────────
    // Clean per-level formula: multiplier = 1 + perLevelAdd × level
    // GPS always lower than GPC (passive ≠ dominant)
    const artPatches = {
        'gem-of-fortune': { perLevelMultiplierAdd:0.12, gpsMultAdd:0.05, costMultiplier:1.60 },
        'relic-amplifier':{ perLevelMultiplierAdd:0.09, gpsMultAdd:0.04, costMultiplier:1.55 },
        'lucky-gem':      { perLevelMultiplierAdd:0.07, gpsMultAdd:0.03, critChancePerLevel:0.004, costMultiplier:1.52 },
        'void-crystal':   { perLevelMultiplierAdd:0.16, gpsMultAdd:0.07, costMultiplier:1.70, requiresPrestige:1 },
        'star-shard':     { perLevelMultiplierAdd:0.13, gpsMultAdd:0.05, critChancePerLevel:0.006, costMultiplier:1.68, requiresPrestige:2 },
        'soul-ember':     { perLevelMultiplierAdd:0.20, gpsMultAdd:0.08, costMultiplier:1.75, requiresPrestige:3 },
    };
    window._artPatches = artPatches;
    const allArts = defaultArtifactValues.concat(typeof extraArtifactValues!=='undefined'?extraArtifactValues:[]);
    allArts.forEach(a=>{
        const p=artPatches[a.id]; if(!p) return;
        if(p.perLevelMultiplierAdd!==undefined) a.perLevelMultiplierAdd=p.perLevelMultiplierAdd;
        if(p.gpsMultAdd!==undefined)            a.gpsMultAdd=p.gpsMultAdd;
        if(p.critChancePerLevel!==undefined)    a.critChancePerLevel=p.critChancePerLevel;
        if(p.costMultiplier!==undefined)        a.costMultiplier=p.costMultiplier;
        if('requiresPrestige' in p) a.requiresPrestige=p.requiresPrestige;
    });
})();

// Extra upgrades are now defined in defaultValues.js and upgrades.js directly
const _fmtSuffixes = [
  "", "K", "M", "B", "T",
  "Qa","Qi","Sx","Sp","Oc","No",
  "De","Ud","Dd","Td","Qad","Qid","Sxd","Spd","Ocd","Nod",
  "Vg","Uvg","Dvg","Tvg","Qavg","Qivg","Sxvg","Spvg","Ocvg","Novg",
  "Tg","Utg","Dtg","Ttg","Qtg","Qitg","Sxtg","Sptg","Octg","Notg",
  "Qag","Uqag","Dqag","Tqag","Qaqag","Qiqag","Sxqag","Spqag","Ocqag","Noqag"
];
function formatNum(n){
  if(n === null || n === undefined || isNaN(n)) return "0";
  const sign = n < 0 ? "-" : "";
  let num = Math.abs(n);
  if(num < 1000) return sign + Math.round(num).toString();
  let tier = Math.floor(Math.log10(num) / 3);
  if(tier >= _fmtSuffixes.length) tier = _fmtSuffixes.length - 1;
  const scale = Math.pow(10, tier * 3);
  return sign + (num / scale).toFixed(2) + _fmtSuffixes[tier];
}

// Parse a formatted number string back to a raw value (e.g. "1.50K" → 1500)
function _parseFormattedNum(s){
    if(!s) return 0;
    const str = String(s).trim().replace(/,/g,'');
    const match = str.match(/^([-\d.]+)([A-Za-z]*)/);
    if(!match) return parseInt(str,10)||0;
    const num = parseFloat(match[1]);
    const suf = match[2];
    if(!suf) return num;
    const idx = _fmtSuffixes.indexOf(suf);
    if(idx < 0) return num;
    return num * Math.pow(10, idx*3);
}
let prestigeCount = 0;
let prestigeLocked = false;  // debounce prestige spam

// ─── Anti-autoclicker rate limiter ───────────────────────────────────────────
// Max 20 clicks/sec — humans peak at ~14; beyond that flag as autoclicker
const _CLICK_MAX_PER_SEC = 20;
let _clickTimestamps = [];
function _isClickAllowed(){
    const now = Date.now();
    // Keep only clicks within the last second
    _clickTimestamps = _clickTimestamps.filter(t => now - t < 1000);
    if(_clickTimestamps.length >= _CLICK_MAX_PER_SEC){
        // Show warning once per burst
        if(!_clickRateLimited){
            _clickRateLimited = true;
            try{ showToast({text:'⚠️ Slow down! Auto-clickers not allowed.', type:'warn', duration:1800}); }catch(e){}
            setTimeout(()=>{ _clickRateLimited = false; }, 2000);
        }
        return false;
    }
    _clickTimestamps.push(now);
    return true;
}
let _clickRateLimited = false;

let gem = document.querySelector('.gem-cost');
let parseGem = parseFloat(gem.innerHTML);

let gpcText = document.getElementById("gpc-text")
let gpsText = document.getElementById("gps-text")

let gemImgContainer = document.querySelector('.gem-image-container');

let upgradesNavButton = document.getElementById("upgrades-nav-button");
let skillsNavButton = document.getElementById("skills-nav-button");
let artifactsNavButton = document.getElementById("artifacts-nav-button");
let _activeTab = 'upgrade'; // 'upgrade' | 'skill' | 'artifact'
let prestigeButton = document.querySelector(".prestige-button");
if(prestigeButton) prestigeButton.style.display = 'none';

let relic  = document.getElementById("relic");

// track raw (base) gains from upgrades/clicks; artifacts apply as a final multiplier
let baseGpc = 1;
let baseGps = 0;
let gpc = baseGpc;
let gps = baseGps;

// map of artifactId -> level (0 = not owned)
const purchasedArtifactsLevels = {};

// cached combined artifact multiplier (product of per-artifact multipliers)
let artifactMultiplier = 1;

// crit state
let critChance = 0; // 0.15 means 15%
let critMultiplier = 1; // e.g., 3 for 3x
// breakdown of crit sources
let artifactCritBonus = 0; // sum of artifact-provided crit chance (fraction)
let skillCritBonus = 0; // temporary bonus from a skill (fraction)

const bgm = new Audio('./assets/audio/click.mp3');
bgm.volume = 0.2;

function incrementGem(event){
    if(!_isClickAllowed()) return;

    // Overflow tap (skill tree)
    if(window._stOverflowTap && gps > 0) parseGem += gps * 0.08;

    // Golden Touch (skill tree) – extra 1% of current GPS
    let goldenTouchBonus = 0;
    if(window._stGoldenTouch && gps > 0) {
        goldenTouchBonus = gps * 0.01;
        parseGem += goldenTouchBonus;
    }

    // Omnipresence (skill tree) – clicks deal +25% of GPS
    let omnipresenceBonus = 0;
    if(window._stOmnipresenceActive && gps > 0) {
        omnipresenceBonus = gps * 0.25;
        parseGem += omnipresenceBonus;
    }

    // Play sound
    const clickingSound = new Audio('./assets/audio/click.wav');
    clickingSound.play();

    // Visual positioning
    const rect = gemImgContainer.getBoundingClientRect();
    let x = rect.width / 2;
    let y = rect.height / 2;
    if (event && event.clientX !== undefined) {
        x = event.clientX - rect.left;
        y = event.clientY - rect.top;
    }

    // Base click gain
    let gained = Math.round(gpc);
    let div = document.createElement("div");
    div.innerHTML = `+${formatNum(gained)}`;
    div.style.cssText = `color: white; position: absolute; left: ${x}px; top: ${y}px; font-size: 15px; pointer-events: none; z-index: 10;`;
    gemImgContainer.appendChild(div);
    div.classList.add("fade-up");
    timeout(div);

    const gemImg = document.querySelector('.gem-image');
    if(gemImg){
        gemImg.classList.add('click-bounce');
        setTimeout(() => gemImg.classList.remove('click-bounce'), 200);
    }

    // Critical hit handling
    let wasCrit = false;
    let wasSuperCrit = false;
    let finalGain = gained;
    if(critChance > 0 && Math.random() < critChance){
        wasCrit = true;
        let superChance = Math.max(0, critChance - 1.0);
        if(superChance > 0 && Math.random() < superChance){
            wasSuperCrit = true;
            // Devastating Strike: super crit multiplier
            let superMult = window._stSuperCritMult || 3;
            finalGain = Math.round(gpc * critMultiplier * superMult);
            // Shatter Point: chance to chain another super crit
            if (window._stChainSuper && Math.random() < window._stChainSuper) {
                setTimeout(() => {
                    // Trigger another super crit effect (no extra gem, just visual)
                    const gemPos = gemImgContainer.getBoundingClientRect();
                    const cx = gemPos.width/2;
                    const cy = gemPos.height/2;
                    _spawnSuperCritEffect(cx, cy, finalGain);
                    showToast({text: "⚡ SHATTER CHAIN!", type:"info", duration:800});
                }, 150);
            }
        } else {
            finalGain = Math.round(gpc * critMultiplier);
        }
        // Update visual
        if(wasSuperCrit){
            div.innerHTML = `★ SUPER! +${formatNum(finalGain)}`;
            div.style.fontSize = '20px';
            div.style.fontWeight = '900';
            div.style.color = '#fff';
            div.style.textShadow = '0 0 12px #ffd700, 0 0 24px #ff8c00';
        } else if(critChance >= 0.99){
            div.innerHTML = `✦ +${formatNum(finalGain)}`;
        } else {
            div.innerHTML = `⚡ +${formatNum(finalGain)} CRIT!`;
        }
        gained = finalGain;
    }

    // Add extra bonuses
    gained += goldenTouchBonus + omnipresenceBonus;

    // Godslayer: 2% chance to gain 10× GPS instantly
    if(window._stGodslayer && gps > 0 && Math.random() < 0.02){
        const godGain = gps * 10;
        parseGem += godGain;
        gem.innerHTML = formatNum(parseGem);
        const godDiv = document.createElement("div");
        godDiv.innerHTML = `👑 GODSLAYER! +${formatNum(godGain)}`;
        godDiv.style.cssText = `color: gold; position: absolute; left: ${x}px; top: ${y-20}px; font-size: 14px; pointer-events: none; z-index: 12; font-weight: bold; text-shadow:0 0 8px orange;`;
        gemImgContainer.appendChild(godDiv);
        godDiv.classList.add("fade-up");
        setTimeout(()=>godDiv.remove(), 800);
    }

    parseGem += gained;
    gem.innerHTML = formatNum(parseGem);

    // Particle effects
    spawnSparkles(wasSuperCrit ? 14 : 6, x, y);
    if(wasSuperCrit){
        _spawnSuperCritEffect(x, y, gained);
        try{ _checkSuperCritAchievement(); }catch(e){}
    } else if(wasCrit && critChance < 0.99){
        spawnCritEffect(gained, x, y);
    } else if(wasCrit && critChance >= 0.99){
        _spawnGoldenCritRing(x, y);
    }
}

// Fire palette that evolves with Fire Damage (clicker) level
// lv0-4: dark crimson  5-9: orange-red  10-19: bright orange  20-29: gold  30-49: white-gold  50+: plasma blue
// ── Infinite cycling particle palette ──────────────────────────────────────
// Every 10 levels = new color band (hue wheel, never repeats theme)
// Within each band of 10: lvl%10 0-4 = grow, 5-9 = small again (size resets)
// Size: odd bands (0-4 within band) go small→big, even sub-bands (5-9) reset small
function _particleCycle(lvl){
    // Which color band (0,1,2,3... infinite)
    const band      = Math.floor(lvl / 10);
    // Position within the current band of 10  (0..9)
    const pos       = lvl % 10;
    // Size phase: 0-4 = growing, 5-9 = shrunk back to base then growing again
    const phase     = pos % 5;           // 0..4
    const isGrowing = pos < 5;

    // Size multiplier: 1.0 at phase=0, 2.0 at phase=4  (resets at pos=5)
    const sizeM = 1.0 + phase * 0.25;   // 1.0 → 1.25 → 1.5 → 1.75 → 2.0

    // Hue: step 53° per band (prime → no repeats for hundreds of levels)
    const hue = (band * 53) % 360;
    const h2  = (hue + 40) % 360;

    // Build rgb from hue for canvas particles
    function hslToRgb(h, s, l){
        s/=100; l/=100;
        const k=n=>{ const k=(n+h/30)%12; const a=s*Math.min(l,1-l);
            return l-a*Math.max(-1,Math.min(k-3,9-k,1)); };
        return [Math.round(k(0)*255), Math.round(k(8)*255), Math.round(k(4)*255)];
    }
    const [r1,g1,b1] = hslToRgb(hue, 90, 65);
    const [r2,g2,b2] = hslToRgb(h2,  85, 55);
    const glowA  = `hsla(${hue},90%,68%,.95)`;
    const glowB  = `hsla(${hue},85%,50%,.6)`;
    const cssA   = `hsl(${hue},90%,68%)`;
    const cssB   = `hsl(${h2},85%,55%)`;

    return { sizeM, isGrowing, hue, band,
        r1,g1,b1, r2,g2,b2,
        glow: glowA, sh: glowB,
        cssA, cssB };
}

function _firePalette(lvl){
    const c = _particleCycle(lvl);
    return {
        a:    c.cssA,
        b:    c.cssB,
        glow: c.glow,
        sh:   c.sh
    };
}

function spawnSparkles(count, x, y){
    const lvl = getUpgradeLevel('clicker') + 40;  // base offset so particles start visually interesting
    const cyc = _particleCycle(lvl);
    // Variant follows size cycle: growing phase = mid/elite, reset phase = basic/mid
    const pos = lvl % 10;
    let variant = 'basic';
    if(pos >= 4)      variant = 'elite';
    else if(pos >= 2) variant = 'mid';

    // Count grows slowly with level, capped
    const extra = Math.min(14, Math.floor(lvl / 3));
    let finalCount = Math.max(1, count + extra);

    const now = Date.now();
    if(now - lastClickTime < 60) finalCount = Math.max(1, Math.floor(finalCount / 2));
    lastClickTime = now;

    if(canvasParticleSystem){
        canvasParticleSystem.spawnFire(x, y, variant, finalCount, lvl);
        return;
    }

    // CSS DOM fallback — use cycling palette
    const pal = _firePalette(lvl);
    const sM  = cyc.sizeM;
    const layer = document.querySelector('.sparkle-layer');
    if(!layer) return;
    for(let i=0;i<finalCount;i++){
        const s = getParticleFromPool(variant);
        s.style.filter=''; s.style.boxShadow='';
        const r = Math.random();
        const bg = `radial-gradient(ellipse at 40% 20%, white, ${pal.a} 30%, ${pal.b} 70%)`;
        if(variant==='basic'){
            const w = Math.round(8*sM), h = Math.round(12*sM);
            s.style.width=`${w}px`; s.style.height=`${h}px`; s.style.borderRadius='50% 50% 40% 40%';
        } else if(variant==='mid'){
            const sz=`${Math.round((11+Math.round(r*7))*sM)}px`;
            s.style.width=sz; s.style.height=`${Math.round((14+Math.round(r*9))*sM)}px`; s.style.borderRadius='50% 50% 35% 35%';
            s.style.boxShadow=`0 0 10px 3px ${pal.glow}`;
        } else {
            const sz=`${Math.round((14+Math.round(r*10))*sM)}px`;
            s.style.width=sz; s.style.height=`${Math.round((18+Math.round(r*12))*sM)}px`; s.style.borderRadius='50% 50% 30% 30%';
            s.style.boxShadow=`0 0 16px 5px ${pal.glow}`;
            s.style.filter=`drop-shadow(0 8px 12px ${pal.sh}) saturate(1.3)`;
        }
        s.style.background=bg;
        const ang=(Math.random()-0.5)*180;
        s.style.transform=`translate(-50%,-50%) rotate(${ang}deg)`;
        const spreadX=variant==='elite'?130:(variant==='mid'?90:70);
        const spreadY=variant==='elite'?70 :(variant==='mid'?55:35);
        s.style.left=`${x+(Math.random()-0.5)*spreadX}px`;
        s.style.top =`${y+(Math.random()-0.5)*spreadY}px`;
        s.style.opacity='1'; s.style.animation='none'; void s.offsetWidth;
        if(variant==='elite')      s.style.animation='sparkleMoveElite 1000ms cubic-bezier(.2,.9,.2,1) forwards';
        else if(variant==='mid')   s.style.animation='sparkleMove 820ms cubic-bezier(.2,.9,.2,1) forwards';
        else                       s.style.animation='sparkleMove 700ms cubic-bezier(.2,.9,.2,1) forwards';
        if(!s.parentElement) layer.appendChild(s);
    }
}

// Format increase display values when buying upgrades
function _fmtIncrease(val){ return formatNum(parseFloat(val) || 0); }

function getUpgradeLevel(id){
    try{
        const el = document.querySelector(`.${id}-level`);
        if(!el) return 0;
        return parseInt(el.innerText || el.textContent || '0', 10) || 0;
    }catch(e){ return 0; }
}

function spawnCritEffect(amount, x, y){
    const layer = document.querySelector('.sparkle-layer');
    const gemImg = document.querySelector('.gem-image');
    if(layer){
        for(let i=0;i<10;i++){
            const s = document.createElement('div');
            s.className = 'sparkle';
            s.style.width = `${8 + Math.random()*8}px`;
            s.style.height = s.style.width;
            s.style.background = `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.95), rgba(255,215,120,0.95) 60%)`;
            const rx = (Math.random()-0.5) * 120;
            const ry = (Math.random()-0.5) * 60;
            s.style.left = `${x + rx}px`;
            s.style.top = `${y + ry}px`;
            layer.appendChild(s);
            setTimeout(() => s.remove(), 900 + Math.random()*300);
        }
    }

    const popup = document.createElement('div');
    popup.className = 'crit-popup';
    popup.innerText = `+${formatNum(amount)} CRIT!`;
    popup.style.position = 'absolute';
    popup.style.left = `${x}px`;
    popup.style.top = `${y}px`;
    popup.style.pointerEvents = 'none';
    document.querySelector('.gem-image-container').appendChild(popup);
    setTimeout(() => popup.remove(), 900);

    if(gemImg){
        gemImg.classList.add('crit-glow');
        setTimeout(() => gemImg.classList.remove('crit-glow'), 300);
    }
}

function _spawnGoldenCritRing(x, y){
    // Subtle golden ripple at perpetual-crit — less noise than full crit effect
    const layer = document.querySelector('.sparkle-layer');
    if(!layer) return;
    const ring = document.createElement('div');
    ring.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:12px;height:12px;border-radius:50%;`+
        `border:2px solid rgba(255,215,60,0.9);box-shadow:0 0 12px rgba(255,200,40,.8);`+
        `transform:translate(-50%,-50%) scale(0);pointer-events:none;`;
    layer.appendChild(ring);
    ring.animate([
        {transform:'translate(-50%,-50%) scale(0)',opacity:1},
        {transform:'translate(-50%,-50%) scale(4)',opacity:0}
    ],{duration:380,easing:'cubic-bezier(.1,.7,.2,1)'}).onfinish=()=>ring.remove();
}

function _spawnSuperCritEffect(x, y, gained){
    const gemImg = document.querySelector('.gem-image');
    const layer  = document.querySelector('.sparkle-layer');

    // Get gem center in viewport coords for rings (not click coords)
    let gemCX = x, gemCY = y;
    if(gemImg){
        const r = gemImg.getBoundingClientRect();
        gemCX = r.left + r.width  / 2;
        gemCY = r.top  + r.height / 2;
    }

    // 3 expanding rings — centered on gem, position:fixed
    [0, 100, 200].forEach((delay, i) => {
        const ring = document.createElement('div');
        const hue  = [42, 200, 280][i];  // gold, cyan, violet
        ring.style.cssText =
            `position:fixed;left:${gemCX}px;top:${gemCY}px;`+
            `width:20px;height:20px;border-radius:50%;`+
            `border:3px solid hsl(${hue},100%,72%);`+
            `box-shadow:0 0 18px 4px hsl(${hue},100%,60%);`+
            `transform:translate(-50%,-50%) scale(0);`+
            `pointer-events:none;z-index:9997;`;
        document.body.appendChild(ring);
        setTimeout(() => {
            ring.animate([
                { transform:'translate(-50%,-50%) scale(0)', opacity:1 },
                { transform:'translate(-50%,-50%) scale(14)', opacity:0 }
            ], { duration:650, easing:'cubic-bezier(.1,.7,.2,1)' }).onfinish = () => ring.remove();
        }, delay);
    });

    // Star burst from click point — relative to sparkle layer
    if(layer){
        for(let i = 0; i < 14; i++){
            const star = document.createElement('div');
            const ang  = (i / 14) * Math.PI * 2;
            const dist = 55 + Math.random() * 55;
            const hue  = 30 + Math.floor(Math.random() * 50);
            star.style.cssText =
                `position:absolute;width:8px;height:8px;`+
                `background:hsl(${hue},100%,68%);border-radius:50%;pointer-events:none;`+
                `box-shadow:0 0 10px hsl(${hue},100%,60%),0 0 22px hsl(${hue},100%,50%);`+
                `left:${x}px;top:${y}px;transform:translate(-50%,-50%);z-index:10;`;
            layer.appendChild(star);
            star.animate([
                { transform:'translate(-50%,-50%) scale(1.4)', opacity:1 },
                { transform:`translate(calc(-50% + ${Math.cos(ang)*dist}px),calc(-50% + ${Math.sin(ang)*dist}px)) scale(0)`, opacity:0 }
            ], { duration:550, easing:'cubic-bezier(.2,.9,.2,1)' }).onfinish = () => star.remove();
        }
    }

    // Gem shake + scale pop
    if(gemImg) gemImg.animate([
        { transform:'scale(1) rotate(0deg)'    },
        { transform:'scale(1.28) rotate(-5deg)'},
        { transform:'scale(1.22) rotate(4deg)' },
        { transform:'scale(1.12) rotate(-2deg)'},
        { transform:'scale(1) rotate(0deg)'    }
    ], { duration:420, easing:'cubic-bezier(.2,.9,.2,1)' });
}

function updateCritDisplay(){
    const el = document.getElementById('crit-text');
    const breakdown = document.getElementById('crit-breakdown');
    const stCrit = window._stCritBonus || 0;
    const total = (artifactCritBonus || 0) + (skillCritBonus || 0) + stCrit;
    if(el) el.innerText = `${(total*100).toFixed(2)}%`;
    if(breakdown) breakdown.innerText = `Artifacts: ${(artifactCritBonus*100).toFixed(2)}% · Skill: ${(skillCritBonus*100).toFixed(2)}% · Tree: ${(stCrit*100).toFixed(2)}%`;
}

setTimeout(() => {
    const gemImg = document.querySelector('.gem-image');
    if(gemImg) gemImg.classList.add('pulse');
}, 500);

const skillCooldowns = {};
const skillCooldownTimers = {};
const cantBuyLast = new Map();

const clickParticlePools = {
    basic: [],
    mid:[],
    elite:[]
};
const MAX_POOL_SIZE = { basic: 30, mid: 40, elite: 50 };
let particlePoolInitialized = false;
let lastClickTime = 0;

function initClickParticlePool(){
    const layer = document.querySelector('.sparkle-layer');
    if(!layer) return;
    Object.keys(MAX_POOL_SIZE).forEach((variant) => {
        for(let i=0;i<MAX_POOL_SIZE[variant];i++){
            const s = document.createElement('div');
            s.className = `sparkle click-particle-${variant}`;
            s.style.position = 'absolute';
            s.style.left = '-9999px';
            s.style.top = '-9999px';
            s.style.opacity = '0';
            s.dataset.variant = variant;
            s.addEventListener('animationend', () => {
                try{
                    s.style.opacity = '0';
                    s.style.left = '-9999px';
                    s.style.top = '-9999px';
                    s.style.animation = '';
                    clickParticlePools[variant].push(s);
                }catch(e){}
            });
            layer.appendChild(s);
            clickParticlePools[variant].push(s);
        }
    });
    particlePoolInitialized = true;
}

function getParticleFromPool(variant){
    if(!particlePoolInitialized) initClickParticlePool();
    const pool = clickParticlePools[variant] || clickParticlePools.basic;
    if(pool.length > 0) return pool.pop();
    const layer = document.querySelector('.sparkle-layer');
    const s = document.createElement('div');
    s.className = `sparkle click-particle-${variant}`;
    s.style.position = 'absolute';
    s.addEventListener('animationend', () => { try{ s.remove(); }catch(e){} }, { once: true });
    if(layer) layer.appendChild(s);
    return s;
}

class CanvasParticleSystem{
    constructor(canvas){
        this.canvas = canvas;
        this.ctx = canvas ? canvas.getContext('2d') : null;
        this.particles = [];
        this.pool =[];
        this.maxParticles = 30;
        this.running = false;
        this._last = performance.now();
        this.dpr = window.devicePixelRatio || 1;
        if(this.canvas) this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize(){
        if(!this.canvas) return;
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
        this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
        this.canvas.style.width = `${rect.width}px`;
        this.canvas.style.height = `${rect.height}px`;
        if(this.ctx) this.ctx.scale(this.dpr, this.dpr);
    }

    spawn(x, y, variant, count){ this.spawnFire(x, y, variant, count, 0); }

    spawnFire(x, y, variant, count, clickerLvl){
        if(!this.ctx) return;
        const lvl  = clickerLvl || 0;
        const cyc  = _particleCycle(lvl);
        const sM   = cyc.sizeM;   // 1.0 – 2.0 cycling per 5 levels
        const cap  = variant==='elite'?60:(variant==='mid'?40:20);
        const n    = Math.min(count, cap);
        for(let i=0;i<n;i++){
            let p=this.pool.pop();
            if(!p){ if(this.particles.length>=this.maxParticles) break; p={}; }
            const ang=(Math.random()-0.5)*Math.PI*2;
            const spd=variant==='elite'?(50+Math.random()*90):(variant==='mid'?(32+Math.random()*55):(18+Math.random()*32));
            p.x=x; p.y=y;
            p.vx=Math.cos(ang)*spd;
            p.vy=Math.sin(ang)*spd*0.4-(18+Math.random()*22);
            p.life=0;
            p.ttl=variant==='elite'?(0.85+Math.random()*0.7):(variant==='mid'?(0.6+Math.random()*0.5):(0.4+Math.random()*0.4));
            // Base size × cycling multiplier (small→big→small every 5 levels)
            const base = variant==='elite'?(5+Math.random()*8):(variant==='mid'?(3.5+Math.random()*5.5):(2+Math.random()*4));
            p.size = base * sM;
            // Color from cycling hue band
            const t = Math.random();
            p.r = Math.round(cyc.r1 + t*(cyc.r2-cyc.r1));
            p.g = Math.round(cyc.g1 + t*(cyc.g2-cyc.g1));
            p.b = Math.round(cyc.b1 + t*(cyc.b2-cyc.b1));
            p.alpha=1;
            p.wobble=(Math.random()-0.5)*50;
            this.particles.push(p);
        }
        if(!this.running) this.start();
    }

    start(){
        this.running = true;
        this._last = performance.now();
        requestAnimationFrame(this.tick.bind(this));
    }

    tick(now){
        if(typeof _gamePaused !== 'undefined' && _gamePaused){
            // Game is paused — hold loop without advancing time
            if(this.running) requestAnimationFrame(this.tick.bind(this));
            return;
        }
        const dt = Math.min(0.05, (now - this._last) / 1000);
        this._last = now;
        this.update(dt);
        this.render();
        if(this.running && this.particles.length > 0) requestAnimationFrame(this.tick.bind(this));
        else this.running = false;
    }

    update(dt){
        const out=[];
        for(let i=0;i<this.particles.length;i++){
            const p=this.particles[i];
            p.life+=dt;
            if(p.life>=p.ttl){ this.pool.push(p); continue; }
            p.vy+=22*dt;  // mild gravity (less than original 60 so fire floats)
            if(p.wobble!==undefined) p.vx+=Math.sin(p.life*20+p.wobble)*10*dt; // flame flicker
            p.x+=p.vx*dt; p.y+=p.vy*dt;
            const pct=p.life/p.ttl;
            p.alpha=1-pct;
            p.renderSize=p.size*(1-pct*0.55); // tip burns away
            out.push(p);
        }
        this.particles=out;
    }

    render(){
        if(!this.ctx) return;
        const ctx=this.ctx;
        ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
        ctx.save();
        ctx.globalCompositeOperation='lighter';
        for(let i=0;i<this.particles.length;i++){
            const p=this.particles[i];
            const rs=p.renderSize||p.size;
            const col=`rgba(${p.r||255},${p.g||120},${p.b||20},`;
            // soft glow halo
            ctx.beginPath(); ctx.fillStyle=col+'0.18)';
            ctx.globalAlpha=1;
            ctx.arc(p.x,p.y,rs*3,0,Math.PI*2); ctx.fill();
            // teardrop core — elongated in direction of velocity
            const vlen=Math.sqrt(p.vx*p.vx+p.vy*p.vy)||1;
            ctx.save();
            ctx.translate(p.x,p.y);
            ctx.rotate(Math.atan2(p.vy,p.vx)-Math.PI/2);
            ctx.globalAlpha=p.alpha*0.92;
            ctx.beginPath(); ctx.fillStyle=col+'1)';
            ctx.ellipse(0,0,rs*0.65,rs*1.5,0,0,Math.PI*2); ctx.fill();
            // white-hot tip
            ctx.globalAlpha=p.alpha*0.6;
            ctx.fillStyle='rgba(255,255,255,1)';
            ctx.beginPath(); ctx.ellipse(0,-rs*0.55,rs*0.25,rs*0.5,0,0,Math.PI*2); ctx.fill();
            ctx.restore();
        }
        ctx.restore();
    }
}

let canvasParticleSystem = null;
try{
    const canvasEl = document.getElementById('particle-canvas');
    if(canvasEl){
        canvasParticleSystem = new CanvasParticleSystem(canvasEl);
    }
}catch(e){ canvasParticleSystem = null; }

const _toastCounts = {};
function showToast({ text = '', type = 'info', duration = 2000 } = {}){
    try{
        let container = document.getElementById('toast-container');
        if(!container){
            container = document.createElement('div');
            container.id = 'toast-container';
            container.setAttribute('aria-live','polite');
            document.body.appendChild(container);
        }
        // Deduplicate: if same text already showing, increment counter
        const key = type + '|' + text;
        const existing = container.querySelector(`[data-toast-key="${CSS.escape(key)}"]`);
        if(existing){
            _toastCounts[key] = (_toastCounts[key] || 1) + 1;
            existing.innerText = `(x${_toastCounts[key]}) ${text}`;
            // Reset dismiss timer
            if(existing._toastTimer) clearTimeout(existing._toastTimer);
            existing._toastTimer = setTimeout(() => {
                existing.classList.remove('show');
                delete _toastCounts[key];
                setTimeout(() => { try{ existing.remove(); }catch(e){} }, 300);
            }, duration);
            return existing;
        }
        _toastCounts[key] = 1;
        const t = document.createElement('div');
        t.className = `toast toast--${type}`;
        t.innerText = text;
        t.dataset.toastKey = key;
        container.appendChild(t);
        requestAnimationFrame(() => t.classList.add('show'));
        t._toastTimer = setTimeout(() => {
            t.classList.remove('show');
            delete _toastCounts[key];
            setTimeout(() => { try{ t.remove(); }catch(e){} }, 300);
        }, duration);
        return t;
    }catch(e){ return null; }
}

// ═══════════════════════════════════════════════════════════════════════════
// SKILL BUFF STATUS INDICATOR
// ═══════════════════════════════════════════════════════════════════════════
const activeBuffTimers = {}; // skillId -> { intervalId, endTime, wrapEl }

function _repositionBuffContainer(container){
    if(!container) container = document.getElementById('active-buffs-container');
    if(!container) return;
    const gemImg = document.querySelector('.gem-image');
    if(!gemImg) return;
    const r = gemImg.getBoundingClientRect();
    container.style.position = 'fixed';
    container.style.left = (r.left + r.width / 2) + 'px';
    container.style.top  = (r.bottom + 8) + 'px';
    container.style.transform = 'translateX(-50%)';
    container.style.zIndex = '300';
}

function showSkillBuffIndicator(skillId, skillTitle, durationMs, theme){
    clearSkillBuffIndicator(skillId);

    // Use or create a fixed body-level container so it's never clipped
    let container = document.getElementById('active-buffs-container');
    if(!container){
        container = document.createElement('div');
        container.id = 'active-buffs-container';
        container.className = 'active-buffs-container';
        document.body.appendChild(container);
    }
    // Keep it positioned below the gem
    _repositionBuffContainer(container);

    const c1=(theme&&theme.gradient)?theme.gradient[0]:'#818cf8';
    const c2=(theme&&theme.gradient&&theme.gradient[2])?theme.gradient[2]:c1;
    const gid=`buff-g-${skillId}-${Date.now()}`;

    const wrap=document.createElement('div');
    wrap.className='skill-buff-indicator';
    wrap.dataset.skillId=skillId;

    // Hexagon SVG shell with animated fill arc
    const SIZE=72, CX=36, CY=36, R=30;
    const hex=Array.from({length:6},(_,i)=>{
        const a=Math.PI/180*(60*i-30);
        return `${CX+R*Math.cos(a)},${CY+R*Math.sin(a)}`;
    }).join(' ');
    const perim=R*6; // approx hex perimeter for stroke-dasharray

    // Look up skill image for the icon
    const skillData = (typeof skills !== 'undefined') ? skills.find(s=>s.id===skillId) : null;
    const skillImg = skillData ? skillData.image : null;

    wrap.innerHTML=`
    <svg class="buff-hex-svg" viewBox="0 0 ${SIZE} ${SIZE}">
      <defs>
        <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
        <clipPath id="${gid}-clip"><polygon points="${hex}"/></clipPath>
      </defs>
      <polygon points="${hex}" fill="rgba(8,6,22,0.92)"/>
      <polygon points="${hex}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="3.5"/>
      <polygon class="buff-hex-fill" points="${hex}" fill="none"
        stroke="url(#${gid})" stroke-width="3.5"
        stroke-dasharray="${perim}" stroke-dashoffset="0"
        stroke-linecap="round"/>
      <polygon points="${hex}" fill="none" stroke="url(#${gid})" stroke-width="1"
        filter="blur(3px)" opacity="0.6"/>
    </svg>
    ${skillImg ? `<img class="buff-hex-icon" src="${skillImg}" alt="" draggable="false">` : ''}
    <div class="buff-hex-timer">--</div>
    <div class="buff-hex-label">${skillTitle}</div>`;

    container.appendChild(wrap);

    const fillEl=wrap.querySelector('.buff-hex-fill');
    const timerEl=wrap.querySelector('.buff-hex-timer');
    const endTime=Date.now()+durationMs;

    const tick=()=>{
        const rem=endTime-Date.now();
        if(rem<=0){ clearSkillBuffIndicator(skillId); return; }
        const pct=rem/durationMs;
        fillEl.setAttribute('stroke-dashoffset', perim*(1-pct));
        timerEl.textContent=`${(rem/1000).toFixed(1)}s`;
    };
    tick();
    const intervalId=setInterval(tick,80);
    activeBuffTimers[skillId]={intervalId,endTime,wrapEl:wrap};
}

function clearSkillBuffIndicator(skillId){
    const entry = activeBuffTimers[skillId];
    if(!entry) return;
    clearInterval(entry.intervalId);
    try{ 
        entry.wrapEl.style.animation = '_buffOut 380ms ease-out forwards';
        setTimeout(()=>{ try{entry.wrapEl.remove();}catch(e){} }, 400); 
    }catch(e){}
    delete activeBuffTimers[skillId];
}

// ═══════════════════════════════════════════════════════════════════════════
// SKILL ACTIVATION ANIMATIONS
// ═══════════════════════════════════════════════════════════════════════════

function playSkillAnim_Fire(){
    // Eruption: ring of flame teardrops + upward fire column + side wall blaze
    _skillScreenFlash('rgba(255,100,20,0.24)','rgba(200,50,0,0.07)');
    const cont=document.querySelector('.gem-image-container');
    if(cont){
        const r=cont.getBoundingClientRect(),cx=r.width/2,cy=r.height/2;
        // 30 flame teardrops radiate outward
        for(let i=0;i<30;i++){
            const e=document.createElement('div'), ang=(i/30)*Math.PI*2, spd=70+Math.random()*110, sz=5+Math.random()*11;
            e.style.cssText=`position:absolute;border-radius:50% 50% 35% 35%;pointer-events:none;`+
                `width:${sz*.65}px;height:${sz*1.5}px;left:${cx}px;top:${cy}px;`+
                `transform:translate(-50%,-50%) rotate(${ang*180/Math.PI+90}deg);`+
                `background:radial-gradient(ellipse at 40% 20%,#fffbe0,#ff8020 45%,#c01800 90%);`+
                `box-shadow:0 0 ${sz}px ${sz*.5}px rgba(255,100,10,.85);`+
                `animation:_emberFly 1s cubic-bezier(.15,.9,.25,1) forwards;animation-delay:${Math.random()*100}ms;`+
                `--vx:${(Math.cos(ang)*spd).toFixed(1)}px;--vy:${(Math.sin(ang)*spd-42).toFixed(1)}px;`;
            cont.appendChild(e); setTimeout(()=>e.remove(),1200);
        }
        // Upward fire column (rising teardrops)
        for(let i=0;i<16;i++){
            const col=document.createElement('div'), delay=i*60, sz=9+Math.random()*14;
            col.style.cssText=`position:absolute;border-radius:50% 50% 30% 30%;pointer-events:none;`+
                `width:${sz}px;height:${sz*1.9}px;left:${cx+(Math.random()-0.5)*28}px;top:${cy}px;`+
                `transform:translate(-50%,-50%);opacity:0;`+
                `background:radial-gradient(ellipse at 40% 20%,#fffbe0,#ff9020 40%,rgba(200,50,0,0) 90%);`+
                `animation:_fireColRise .75s ease-out forwards;animation-delay:${delay}ms;`;
            cont.appendChild(col); setTimeout(()=>col.remove(),delay+900);
        }
    }
    const g=document.querySelector('.gem-image');
    if(g){g.classList.add('skill-gem--fire');setTimeout(()=>g.classList.remove('skill-gem--fire'),1300);}
    ['left','right'].forEach((side,si)=>{
        const fl=document.createElement('div');
        fl.style.cssText=`position:fixed;top:0;bottom:0;${side}:0;width:100px;pointer-events:none;z-index:9998;`+
            `background:linear-gradient(${si===0?90:270}deg,rgba(255,80,0,.55) 0%,rgba(255,140,0,.18) 55%,transparent);`+
            `animation:_flareFlicker 2s ease-out forwards;`;
        document.body.appendChild(fl); setTimeout(()=>fl.remove(),2100);
    });
}

function playSkillAnim_Glitch(){
    // Screen tears into RGB strips with pixel scatter + scanline
    _skillScreenFlash('rgba(0,255,200,.15)','rgba(255,0,200,.10)');
    const overlay=document.createElement('div');
    overlay.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden;';
    for(let i=0;i<14;i++){
        const bar=document.createElement('div');
        const top=Math.random()*100, h=2+Math.random()*24, off=(Math.random()-0.5)*40;
        bar.style.cssText=`position:absolute;left:0;right:0;top:${top}%;height:${h}px;`+
            `background:linear-gradient(90deg,rgba(0,255,180,.6),rgba(255,0,220,.5) 50%,rgba(0,200,255,.6));`+
            `transform:translateX(${off}px);mix-blend-mode:screen;`+
            `animation:_glitchBar .5s ease-out forwards;animation-delay:${Math.random()*260}ms;`;
        overlay.appendChild(bar);
    }
    // white scanline sweeps down
    const scan=document.createElement('div');
    scan.style.cssText=`position:absolute;left:0;right:0;top:-8px;height:8px;`+
        `background:linear-gradient(180deg,transparent,rgba(0,255,200,.7),transparent);`+
        `animation:_scanSweep .55s linear forwards;`;
    overlay.appendChild(scan);
    document.body.appendChild(overlay); setTimeout(()=>overlay.remove(),900);
    // Pixel scatter bursts
    const gc=document.querySelector('.gem-image-container');
    if(gc){
        const r=gc.getBoundingClientRect(), cx=r.width/2, cy=r.height/2;
        const cols=['#00ffe0','#ff00cc','#00ccff','#ffffff'];
        for(let i=0;i<28;i++){
            const sq=document.createElement('div'), ang=Math.random()*Math.PI*2, spd=55+Math.random()*130, sz=3+Math.random()*7;
            sq.style.cssText=`position:absolute;width:${sz}px;height:${sz}px;pointer-events:none;`+
                `background:${cols[i%4]};box-shadow:0 0 6px 2px ${cols[i%4]};`+
                `left:${cx}px;top:${cy}px;transform:translate(-50%,-50%);`+
                `animation:_emberFly .65s steps(4) forwards;animation-delay:${Math.random()*100}ms;`+
                `--vx:${(Math.cos(ang)*spd).toFixed(1)}px;--vy:${(Math.sin(ang)*spd).toFixed(1)}px;`;
            gc.appendChild(sq); setTimeout(()=>sq.remove(),900);
        }
    }
    const main=document.querySelector('.main');
    if(main){main.classList.add('skill-glitch--rgb');setTimeout(()=>main.classList.remove('skill-glitch--rgb'),650);}
}

function playSkillAnim_Lightning(){
    // 12 jagged bolts radiate out + crackling inner arcs + 3 shockwaves
    _skillScreenFlash('rgba(255,240,80,.30)','rgba(255,200,0,.07)');
    const cont=document.querySelector('.gem-image-container');
    if(cont){
        const r=cont.getBoundingClientRect(), cx=r.width/2, cy=r.height/2;
        for(let i=0;i<12;i++){
            const bolt=document.createElement('div');
            const ang=(i/12)*360, dist=24+Math.random()*52, len=40+Math.random()*65, w=Math.random()>.5?3:2;
            bolt.style.cssText=`position:absolute;width:${w}px;height:${len}px;`+
                `background:linear-gradient(180deg,#ffffff 0%,#ffe040 30%,rgba(255,220,0,0) 100%);`+
                `transform-origin:bottom center;`+
                `transform:translate(-50%,-100%) rotate(${ang}deg) translateY(-${dist}px);`+
                `left:${cx}px;top:${cy}px;pointer-events:none;`+
                `filter:drop-shadow(0 0 4px #ffe040) drop-shadow(0 0 10px #ffcc00);`+
                `animation:_boltFlash .52s ease-out forwards;animation-delay:${i*38}ms;`;
            cont.appendChild(bolt); setTimeout(()=>bolt.remove(),1000);
        }
        // inner crackling arcs (thin branching lines)
        for(let i=0;i<8;i++){
            const arc=document.createElement('div');
            const ang2=(i/8)*360+22, len2=20+Math.random()*28;
            arc.style.cssText=`position:absolute;width:1.5px;height:${len2}px;`+
                `background:linear-gradient(180deg,#fff 0%,#ffe040 60%,rgba(255,200,0,0) 100%);`+
                `transform-origin:top center;`+
                `transform:translate(-50%,0) rotate(${ang2}deg);`+
                `left:${cx}px;top:${cy}px;pointer-events:none;`+
                `filter:drop-shadow(0 0 3px #ffe040);`+
                `animation:_boltFlash .35s ease-in forwards;animation-delay:${60+i*55}ms;`;
            cont.appendChild(arc); setTimeout(()=>arc.remove(),800);
        }
        [0,110,220].forEach(d=>setTimeout(()=>_spawnShockwaveRing(cont,'255,220,60','255,200,0'),d));
    }
    const g=document.querySelector('.gem-image');
    if(g){g.classList.add('skill-gem--lightning');setTimeout(()=>g.classList.remove('skill-gem--lightning'),1400);}
}

function playSkillAnim_Surge(){
    // 3 concentric ripples + 24-orb spiral burst + 8-pointed star rays
    _skillScreenFlash('rgba(140,60,255,.30)','rgba(80,20,200,.08)');
    const gemBox=document.querySelector('.gem-image-container');
    if(gemBox){
        const r=gemBox.getBoundingClientRect(), cx=r.width/2, cy=r.height/2;
        [0,140,280].forEach(d=>setTimeout(()=>_spawnShockwaveRing(gemBox,'160,60,255','120,30,255'),d));
        // spiral orb burst
        for(let i=0;i<24;i++){
            const orb=document.createElement('div');
            const ang=(i/24)*Math.PI*2, spd=90+Math.random()*90, sz=6+Math.random()*8;
            const hue=260+Math.round(Math.random()*60);
            orb.style.cssText=`position:absolute;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;`+
                `background:radial-gradient(circle at 35% 35%,#f0d0ff,hsl(${hue},90%,65%) 55%,hsl(${hue},80%,30%));`+
                `box-shadow:0 0 12px 4px hsla(${hue},90%,65%,.9);`+
                `left:${cx}px;top:${cy}px;transform:translate(-50%,-50%);`+
                `animation:_orbFly 1.05s cubic-bezier(.15,.85,.25,1) forwards;animation-delay:${i*20}ms;`+
                `--vx:${(Math.cos(ang)*spd).toFixed(1)}px;--vy:${(Math.sin(ang)*spd).toFixed(1)}px;`;
            gemBox.appendChild(orb); setTimeout(()=>orb.remove(),1250);
        }
        // 8-point star rays
        for(let i=0;i<8;i++){
            const ray=document.createElement('div');
            ray.style.cssText=`position:absolute;width:4px;height:60px;`+
                `background:linear-gradient(180deg,rgba(220,150,255,0) 0%,#c084fc 40%,#fff 62%,rgba(255,255,255,0) 100%);`+
                `transform-origin:bottom center;transform:translate(-50%,-100%) rotate(${(i/8)*360}deg);`+
                `left:${cx}px;top:${cy}px;pointer-events:none;`+
                `filter:drop-shadow(0 0 6px #c084fc);`+
                `animation:_boltFlash .5s ease-out forwards;animation-delay:${i*28}ms;`;
            gemBox.appendChild(ray); setTimeout(()=>ray.remove(),700);
        }
    }
    const g=document.querySelector('.gem-image');
    if(g){g.classList.add('skill-gem--surge');setTimeout(()=>g.classList.remove('skill-gem--surge'),900);}
}

function playSkillAnim_Generic(){
    const gemBox=document.querySelector('.gem-image-container');
    if(gemBox){
        _spawnShockwaveRing(gemBox,'192,132,252','160,100,230');
        const r=gemBox.getBoundingClientRect(),cx=r.width/2,cy=r.height/2;
        for(let i=0;i<12;i++){
            const d=document.createElement('div'), ang=Math.random()*Math.PI*2, spd=45+Math.random()*55;
            d.style.cssText=`position:absolute;width:5px;height:5px;border-radius:50%;pointer-events:none;`+
                `background:#c084fc;box-shadow:0 0 8px 3px rgba(192,132,252,.8);`+
                `left:${cx}px;top:${cy}px;transform:translate(-50%,-50%);`+
                `animation:_emberFly .7s ease-out forwards;`+
                `--vx:${(Math.cos(ang)*spd).toFixed(1)}px;--vy:${(Math.sin(ang)*spd).toFixed(1)}px;`;
            gemBox.appendChild(d); setTimeout(()=>d.remove(),800);
        }
    }
}

function playSkillAnim_CritStorm(){
    // Violent multi-bolt lightning storm — 20 bolts + crackling shockwaves + red sky
    _skillScreenFlash('rgba(255,60,60,.35)','rgba(180,10,10,.12)');
    const cont=document.querySelector('.gem-image-container');
    if(cont){
        const r=cont.getBoundingClientRect(), cx=r.width/2, cy=r.height/2;
        // 20 bolts from all angles
        for(let i=0;i<20;i++){
            const bolt=document.createElement('div');
            const ang=(i/20)*360, dist=18+Math.random()*40, len=50+Math.random()*80, w=Math.random()>.4?3:1.5;
            bolt.style.cssText=`position:absolute;width:${w}px;height:${len}px;`+
                `background:linear-gradient(180deg,#ffffff 0%,#ff6060 30%,rgba(255,60,0,0) 100%);`+
                `transform-origin:bottom center;`+
                `transform:translate(-50%,-100%) rotate(${ang}deg) translateY(-${dist}px);`+
                `left:${cx}px;top:${cy}px;pointer-events:none;`+
                `filter:drop-shadow(0 0 5px #ff4040) drop-shadow(0 0 12px #cc2020);`+
                `animation:_boltFlash .4s ease-out forwards;animation-delay:${i*30}ms;`;
            cont.appendChild(bolt); setTimeout(()=>bolt.remove(),900);
        }
        // Inner crackling arcs
        for(let i=0;i<10;i++){
            const arc=document.createElement('div');
            const ang2=(i/10)*360+18, len2=18+Math.random()*22;
            arc.style.cssText=`position:absolute;width:1.5px;height:${len2}px;`+
                `background:linear-gradient(180deg,#fff 0%,#ff5050 60%,rgba(255,60,0,0) 100%);`+
                `transform-origin:top center;`+
                `transform:translate(-50%,0) rotate(${ang2}deg);`+
                `left:${cx}px;top:${cy}px;pointer-events:none;`+
                `filter:drop-shadow(0 0 3px #ff4040);`+
                `animation:_boltFlash .3s ease-in forwards;animation-delay:${40+i*45}ms;`;
            cont.appendChild(arc); setTimeout(()=>arc.remove(),700);
        }
        // 4 rapid shockwaves
        [0,80,160,240].forEach(d=>setTimeout(()=>_spawnShockwaveRing(cont,'255,80,80','200,30,30'),d));
    }
    const g=document.querySelector('.gem-image');
    if(g){g.classList.add('skill-gem--critstorm');setTimeout(()=>g.classList.remove('skill-gem--critstorm'),1600);}
}

function playSkillAnim_TimeWarp(){
    const body = document.body;
    const SCX = window.innerWidth / 2;
    const SCY = window.innerHeight / 2;
    const maxR = Math.sqrt(SCX*SCX + SCY*SCY) * 2.2;
    const buffMs = 6000;
    const DELAY = 2095; // ← increase this number (ms) to show text longer before animations start

    // ── Play ZA WARUDO sound ──
    try{
        const zaSound = new Audio('./assets/audio/hd-stardust-crusaders-za-warudo_1.mp3');
        zaSound.volume = 0.85;
        zaSound.play().catch(()=>{});
    }catch(e){}

    // ── 1. "ZA WARUDO" text slams in FIRST ────────────────────────────────
    const txt = document.createElement('div');
    txt.style.cssText =
        `position:fixed;left:${SCX}px;top:${SCY - 80}px;`+
        'transform:translate(-50%,-50%) scale(3.5);opacity:0;'+
        'z-index:9999;pointer-events:none;text-align:center;'+
        'font-size:62px;font-weight:900;font-family:"Georgia",serif;letter-spacing:8px;'+
        'color:#fff;text-shadow:4px 4px 0 #000,-4px -4px 0 #000,4px -4px 0 #000,-4px 4px 0 #000,'+
        '0 0 50px rgba(255,255,255,0.5);';
    txt.innerHTML = 'ZA WARUDO<br><span style="font-size:19px;letter-spacing:5px;color:#ddd;font-weight:700;">時よ止まれ</span>';
    body.appendChild(txt);
    txt.animate([
        {transform:'translate(-50%,-50%) scale(3.5)', opacity:0},
        {transform:'translate(-50%,-50%) scale(1)',   opacity:1, offset:0.08},
        {transform:'translate(-50%,-50%) scale(1)',   opacity:1, offset:0.85},
        {transform:'translate(-50%,-50%) scale(0.9)', opacity:0}
    ],{duration: buffMs, easing:'cubic-bezier(.22,.99,.32,1)'}).onfinish=()=>txt.remove();

    // ── 2. Everything else starts DELAY ms after text ─────────────────────
    setTimeout(()=>{
        // B&W veil for full remaining buff duration
        const veil = document.createElement('div');
        veil.style.cssText = 'position:fixed;inset:0;z-index:9990;pointer-events:none;'+
            'backdrop-filter:saturate(0) contrast(1.2) brightness(1.05);';
        body.appendChild(veil);
        veil.animate([{opacity:0},{opacity:1,offset:0.04},{opacity:1,offset:0.88},{opacity:0}],
            {duration: buffMs - DELAY, easing:'ease'}).onfinish=()=>veil.remove();

        // SVG displacement warp
        const svgNS = 'http://www.w3.org/2000/svg';
        const fsv = document.createElementNS(svgNS,'svg');
        fsv.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:0;';
        fsv.innerHTML = `<defs><filter id="_zwRF" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
            <feTurbulence type="turbulence" baseFrequency="0.022 0.022" numOctaves="1" result="turb" seed="5"/>
            <feDisplacementMap in2="turb" in="SourceGraphic" scale="0" id="_zwD" xChannelSelector="R" yChannelSelector="G"/>
        </filter></defs>`;
        body.appendChild(fsv);
        const sec = document.querySelector('section') || body;
        sec.style.filter = 'url(#_zwRF)';
        const dEl = fsv.querySelector('#_zwD'), tEl = fsv.querySelector('feTurbulence');
        let tw = 0;
        const warpI = setInterval(()=>{
            tw += 0.06;
            dEl.setAttribute('scale', Math.abs(Math.sin(tw*2.5)*38*Math.max(0,1-tw/4.2)).toFixed(1));
            tEl.setAttribute('baseFrequency',`${(0.022+tw*0.004).toFixed(4)} ${(0.022+tw*0.004).toFixed(4)}`);
            if(tw>=4.2){ clearInterval(warpI); sec.style.filter=''; fsv.remove(); }
        }, 30);

        // Clock face — screen center
        const clock = document.createElement('div');
        clock.style.cssText = `position:fixed;left:${SCX}px;top:${SCY+70}px;width:130px;height:130px;`+
            'transform:translate(-50%,-50%) scale(0);border-radius:50%;'+
            'border:3px solid rgba(240,240,240,0.85);'+
            'box-shadow:0 0 40px rgba(255,255,255,0.4),inset 0 0 25px rgba(255,255,255,0.08);'+
            'background:rgba(0,0,0,0.65);backdrop-filter:blur(4px) saturate(0);pointer-events:none;z-index:9995;';
        for(let i=0;i<12;i++){
            const tk=document.createElement('div'); const len=i%3===0?12:6;
            tk.style.cssText=`position:absolute;width:2px;height:${len}px;background:rgba(255,255,255,${i%3===0?0.9:0.5});`+
                `left:50%;top:6px;transform-origin:bottom center;transform:translateX(-50%) rotate(${i*30}deg) translateY(${-(65-len-6)}px);`;
            clock.appendChild(tk);
        }
        const hh=document.createElement('div');
        hh.style.cssText='position:absolute;width:3px;height:32px;background:#fff;border-radius:3px;left:50%;bottom:50%;transform-origin:bottom center;transform:translateX(-50%) rotate(-50deg);box-shadow:0 0 6px rgba(255,255,255,0.8);';
        clock.appendChild(hh);
        const mh=document.createElement('div');
        mh.style.cssText='position:absolute;width:2px;height:44px;background:#ccc;border-radius:2px;left:50%;bottom:50%;transform-origin:bottom center;transform:translateX(-50%) rotate(120deg);';
        clock.appendChild(mh);
        const dot=document.createElement('div');
        dot.style.cssText='position:absolute;width:8px;height:8px;background:#fff;border-radius:50%;left:50%;top:50%;transform:translate(-50%,-50%);';
        clock.appendChild(dot);
        body.appendChild(clock);
        clock.animate([
            {transform:'translate(-50%,-50%) scale(0) rotate(-180deg)',opacity:0},
            {transform:'translate(-50%,-50%) scale(1) rotate(0deg)',   opacity:1, offset:0.12},
            {transform:'translate(-50%,-50%) scale(1) rotate(15deg)',  opacity:1, offset:0.82},
            {transform:'translate(-50%,-50%) scale(0) rotate(45deg)',  opacity:0}
        ],{duration: buffMs - DELAY, easing:'cubic-bezier(.22,.99,.32,1)'}).onfinish=()=>clock.remove();

        // Opening ripple rings
        for(let i=0;i<5;i++) setTimeout(()=>{
            const rip=document.createElement('div'); const sz=24;
            rip.style.cssText=`position:fixed;left:${SCX}px;top:${SCY}px;width:${sz}px;height:${sz}px;`+
                'border-radius:50%;pointer-events:none;z-index:9993;border:3px solid rgba(255,255,255,0.8);'+
                'box-shadow:0 0 20px rgba(255,255,255,0.25);backdrop-filter:blur(5px);transform:translate(-50%,-50%) scale(0);';
            body.appendChild(rip);
            const fs=maxR/(sz/2);
            rip.animate([
                {transform:'translate(-50%,-50%) scale(0)',opacity:1,offset:0},
                {transform:`translate(-50%,-50%) scale(${fs*0.15})`,opacity:0.8,offset:0.12},
                {transform:`translate(-50%,-50%) scale(${fs*0.55})`,opacity:0.4,offset:0.55},
                {transform:`translate(-50%,-50%) scale(${fs})`,opacity:0,offset:1}
            ],{duration:900,easing:'cubic-bezier(0.04,0.7,0.15,1)'}).onfinish=()=>rip.remove();
        }, i*160);

        // Gem grayscale for buff duration
        const g=document.querySelector('.gem-image');
        if(g){ g.classList.add('skill-gem--timewarp'); setTimeout(()=>g.classList.remove('skill-gem--timewarp'),buffMs-DELAY); }

        // Final slow shockwave at buff end
        setTimeout(()=>{
            [{sz:24,dur:3200,op:1},{sz:16,dur:2200,op:0.6}].forEach(({sz,dur,op},j)=>{
                setTimeout(()=>{
                    const snap=document.createElement('div');
                    snap.style.cssText=`position:fixed;left:${SCX}px;top:${SCY}px;width:${sz}px;height:${sz}px;border-radius:50%;`+
                        `border:${3-j}px solid rgba(255,255,255,${op});box-shadow:0 0 30px rgba(255,255,255,0.6);`+
                        'transform:translate(-50%,-50%) scale(0);pointer-events:none;z-index:9999;';
                    body.appendChild(snap);
                    snap.animate([
                        {transform:'translate(-50%,-50%) scale(0)',opacity:op},
                        {transform:`translate(-50%,-50%) scale(${maxR/(sz/2)})`,opacity:0}
                    ],{duration:dur,easing:'cubic-bezier(0.02,0.55,0.1,1)'}).onfinish=()=>snap.remove();
                },j*120);
            });
        }, buffMs - DELAY - 300);

    }, DELAY);
}

function playSkillAnim_Overflow(){
    // Rainbow cascade waterfall + spiral orb fountain + prismatic screen flash
    _skillScreenFlash('rgba(255,100,200,.22)','rgba(120,40,255,.08)');
    const gemBox=document.querySelector('.gem-image-container');
    if(gemBox){
        const r=gemBox.getBoundingClientRect(), cx=r.width/2, cy=r.height/2;
        // Prism orbs in full spectrum spiral
        for(let i=0;i<32;i++){
            const orb=document.createElement('div');
            const ang=(i/32)*Math.PI*2, spd=80+Math.random()*100, sz=5+Math.random()*9;
            const hue=Math.round((i/32)*360);
            orb.style.cssText=`position:absolute;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;`+
                `background:radial-gradient(circle at 35% 35%,white,hsl(${hue},100%,65%) 50%,hsl(${hue},80%,30%));`+
                `box-shadow:0 0 12px 4px hsla(${hue},100%,65%,.9);`+
                `left:${cx}px;top:${cy}px;transform:translate(-50%,-50%);`+
                `animation:_orbFly 1.1s cubic-bezier(.1,.85,.2,1) forwards;animation-delay:${i*15}ms;`+
                `--vx:${(Math.cos(ang)*spd).toFixed(1)}px;--vy:${(Math.sin(ang)*spd).toFixed(1)}px;`;
            gemBox.appendChild(orb); setTimeout(()=>orb.remove(),1300);
        }
        // 3 rainbow shockwaves
        [0,120,240].forEach((d,i)=>{
            const hue=i*120;
            setTimeout(()=>_spawnShockwaveRing(gemBox,`${Math.round(128+127*Math.cos(hue*Math.PI/180))},${Math.round(128+127*Math.cos((hue+120)*Math.PI/180))},${Math.round(128+127*Math.cos((hue+240)*Math.PI/180))}`,'192,100,255'),d);
        });
        // Cascade orbs from above
        for(let i=0;i<12;i++){
            const drop=document.createElement('div');
            const hue2=Math.round(Math.random()*360), sz2=6+Math.random()*8;
            drop.style.cssText=`position:absolute;width:${sz2}px;height:${sz2}px;border-radius:50%;pointer-events:none;`+
                `background:radial-gradient(circle at 35% 35%,white,hsl(${hue2},100%,65%));`+
                `box-shadow:0 0 10px 3px hsla(${hue2},100%,65%,.9);`+
                `left:${cx+(Math.random()-0.5)*80}px;top:${cy-80}px;transform:translate(-50%,-50%);`+
                `animation:_dropFall .8s cubic-bezier(.2,.8,.4,1) forwards;animation-delay:${i*55}ms;`+
                `--drop-target-y:${cy+40}px;`;
            gemBox.appendChild(drop); setTimeout(()=>drop.remove(),1000);
        }
    }
    const g=document.querySelector('.gem-image');
    if(g){g.classList.add('skill-gem--overflow');setTimeout(()=>g.classList.remove('skill-gem--overflow'),1200);}
}

function playSkillAnim_Frost(){
    // Hexagonal ice crystal spokes + flying splinters + icy shockwave
    _skillScreenFlash('rgba(160,240,255,.20)','rgba(0,180,230,.06)');
    const gemBox=document.querySelector('.gem-image-container');
    if(gemBox){
        const r=gemBox.getBoundingClientRect(), cx=r.width/2, cy=r.height/2;
        // 6 main snowflake spokes
        for(let i=0;i<6;i++){
            const spoke=document.createElement('div');
            spoke.style.cssText=`position:absolute;width:3px;height:${52+Math.random()*32}px;`+
                `background:linear-gradient(180deg,#ffffff 0%,#a5f3fc 40%,rgba(56,189,248,0.15) 100%);`+
                `transform-origin:bottom center;transform:translate(-50%,-100%) rotate(${(i/6)*360}deg);`+
                `left:${cx}px;top:${cy}px;pointer-events:none;`+
                `filter:drop-shadow(0 0 5px #38bdf8) drop-shadow(0 0 12px #0ea5e9);`+
                `animation:_boltFlash .65s ease-out forwards;`;
            gemBox.appendChild(spoke); setTimeout(()=>spoke.remove(),750);
            // cross-barbs on each spoke
            const barb=document.createElement('div');
            barb.style.cssText=`position:absolute;width:2px;height:${22+Math.random()*16}px;`+
                `background:linear-gradient(180deg,rgba(255,255,255,0),#a5f3fc 50%,rgba(56,189,248,0));`+
                `transform-origin:bottom center;transform:translate(-50%,-100%) rotate(${(i/6)*360+30}deg);`+
                `left:${cx}px;top:${cy}px;pointer-events:none;opacity:.6;`+
                `animation:_boltFlash .5s ease-out forwards;`;
            gemBox.appendChild(barb); setTimeout(()=>barb.remove(),650);
        }
        // ice splinter shards
        for(let i=0;i<22;i++){
            const shard=document.createElement('div');
            const ang=Math.random()*Math.PI*2, spd=65+Math.random()*140, w=1.5+Math.random()*3, h=7+Math.random()*20;
            shard.style.cssText=`position:absolute;width:${w}px;height:${h}px;`+
                `background:linear-gradient(180deg,#ffffff,#a5f3fc 50%,rgba(56,189,248,0.3));`+
                `box-shadow:0 0 8px 2px rgba(56,189,248,.7);`+
                `left:${cx}px;top:${cy}px;transform:translate(-50%,-50%) rotate(${ang*180/Math.PI}deg);pointer-events:none;`+
                `animation:_frostShatter .8s ease-out forwards;`+
                `--vx:${(Math.cos(ang)*spd).toFixed(1)}px;--vy:${(Math.sin(ang)*spd).toFixed(1)}px;`;
            gemBox.appendChild(shard); setTimeout(()=>shard.remove(),900);
        }
        _spawnShockwaveRing(gemBox,'165,243,252','56,189,248');
    }
    const g=document.querySelector('.gem-image');
    if(g){g.classList.add('skill-gem--frost');setTimeout(()=>g.classList.remove('skill-gem--frost'),1600);}
}

function playSkillAnim_Void(){
    // Screen darkens, imploding tendrils, black-hole rings, particle vortex
    _skillScreenFlash('rgba(15,0,35,.50)','rgba(0,0,0,.22)');
    const gemBox=document.querySelector('.gem-image-container');
    if(gemBox){
        const r=gemBox.getBoundingClientRect(), cx=r.width/2, cy=r.height/2;
        // 18 tendrils converge inward
        for(let i=0;i<18;i++){
            const line=document.createElement('div');
            const ang=(i/18)*Math.PI*2, dist=85+Math.random()*55, len=dist;
            line.style.cssText=`position:absolute;width:2px;height:${len}px;`+
                `background:linear-gradient(180deg,rgba(100,0,180,0) 0%,#6b21a8 50%,#1e0040 100%);`+
                `transform-origin:bottom center;transform:translate(-50%,-100%) rotate(${ang*180/Math.PI}deg);`+
                `left:${cx+Math.cos(ang)*len}px;top:${cy+Math.sin(ang)*len}px;pointer-events:none;`+
                `filter:drop-shadow(0 0 4px #7c3aed);`+
                `animation:_voidTentacle .85s cubic-bezier(.8,.1,.9,1) forwards;animation-delay:${i*25}ms;`;
            gemBox.appendChild(line); setTimeout(()=>line.remove(),1050);
        }
        // black-hole ripple rings (dark/inverted)
        for(let d=0;d<3;d++){
            setTimeout(()=>{
                const ring=document.createElement('div');
                ring.style.cssText=`position:absolute;top:50%;left:50%;width:22px;height:22px;border-radius:50%;`+
                    `pointer-events:none;transform:translate(-50%,-50%) scale(0);`+
                    `border:3px solid rgba(100,0,180,.85);`+
                    `box-shadow:0 0 22px rgba(60,0,120,.95),inset 0 0 22px rgba(0,0,0,.95);`+
                    `animation:_shockwaveExpand 1.15s cubic-bezier(.1,.6,.2,1) forwards;`;
                gemBox.appendChild(ring); setTimeout(()=>ring.remove(),1300);
            },d*190);
        }
        // vortex dots spiral inward
        for(let i=0;i<22;i++){
            const dot=document.createElement('div');
            const ang=(i/22)*Math.PI*2, dist=65+Math.random()*55;
            dot.style.cssText=`position:absolute;width:4px;height:4px;border-radius:50%;pointer-events:none;`+
                `background:#7c3aed;box-shadow:0 0 8px 3px rgba(100,0,200,.9);`+
                `left:${cx+Math.cos(ang)*dist}px;top:${cy+Math.sin(ang)*dist}px;transform:translate(-50%,-50%);`+
                `animation:_voidSuck .95s cubic-bezier(.6,.1,.8,1) forwards;animation-delay:${i*22}ms;`+
                `--vx:${(-Math.cos(ang)*dist*1.1).toFixed(1)}px;--vy:${(-Math.sin(ang)*dist*1.1).toFixed(1)}px;`;
            gemBox.appendChild(dot); setTimeout(()=>dot.remove(),1100);
        }
    }
    const g=document.querySelector('.gem-image');
    if(g){g.classList.add('skill-gem--void');setTimeout(()=>g.classList.remove('skill-gem--void'),2500);}
}

// ─── helpers ────────────────────────────────────────────────────────────────
function _skillScreenFlash(colorCenter, colorEdge){
    const f=document.createElement('div');
    f.style.cssText=`position:fixed;inset:0;pointer-events:none;z-index:9999;`+
        `background:radial-gradient(ellipse at center,${colorCenter},${colorEdge} 60%,transparent);`+
        `animation:_skillFlashFade 600ms ease-out forwards;`;
    document.body.appendChild(f); setTimeout(()=>f.remove(),660);
}
function _spawnShockwaveRing(container, borderRGB, glowRGB){
    const ring=document.createElement('div');
    ring.style.cssText=`position:absolute;top:50%;left:50%;width:22px;height:22px;border-radius:50%;`+
        `pointer-events:none;transform:translate(-50%,-50%) scale(0);`+
        `border:3px solid rgba(${borderRGB},0.9);`+
        `box-shadow:0 0 16px rgba(${glowRGB},0.7);`+
        `animation:_shockwaveExpand 0.9s cubic-bezier(.1,.6,.2,1) forwards;`;
    container.appendChild(ring); setTimeout(()=>ring.remove(),960);
}

// ═══════════════════════════════════════════════════════════════════════════
// ARTIFACT PURCHASE ANIMATION 
// ═══════════════════════════════════════════════════════════════════════════
function playArtifactPurchaseAnim(card, artifactId){
    if(!card) return;
    try{
        // Card pulse
        card.animate([
            {boxShadow:'0 0 0px rgba(192,132,252,0)',   transform:'scale(1)'},
            {boxShadow:'0 0 0 4px rgba(192,132,252,0.6), 0 0 50px 14px rgba(124,58,237,0.55)', transform:'scale(1.045)'},
            {boxShadow:'0 0 0 2px rgba(192,132,252,0.25), 0 0 70px 22px rgba(124,58,237,0.22)', transform:'scale(1.02)'},
            {boxShadow:'0 0 0px rgba(192,132,252,0)',   transform:'scale(1)'}
        ],{duration:820, easing:'cubic-bezier(.2,.9,.2,1)'});

        // Level-up popup — fixed position to escape overflow:hidden
        const lvlEl = card.querySelector(`[class*="-level"]`);
        const lvlNum = lvlEl ? lvlEl.textContent : '?';
        const cardRect = card.getBoundingClientRect();
        const popup = document.createElement('div');
        popup.textContent = `✦ LV ${lvlNum} ✦`;
        popup.style.cssText = `position:fixed;left:${cardRect.left+cardRect.width/2}px;top:${cardRect.top+cardRect.height/2}px;`+
            'transform:translate(-50%,-50%);'+
            'color:#f0e8ff;font-weight:900;font-size:24px;pointer-events:none;z-index:9990;'+
            'text-shadow:0 0 18px rgba(192,132,252,1),0 0 40px rgba(124,58,237,.8),0 2px 6px rgba(0,0,0,0.8);'+
            'animation:_artifactLvlUp 1000ms cubic-bezier(.22,.99,.32,1) forwards;';
        document.body.appendChild(popup); setTimeout(()=>popup.remove(), 1060);

        // Stars burst — more stars, two waves
        const iconEl = card.querySelector('.upgrade-img');
        const iconRect = iconEl ? iconEl.getBoundingClientRect() : cardRect;
        const cx = iconRect.left + iconRect.width/2;
        const cy = iconRect.top  + iconRect.height/2;
        const STAR_COLORS=['#c084fc','#818cf8','#e879f9','#a78bfa','#ffffff','#f0abfc','#fbbf24','#34d399'];
        for(let wave=0;wave<2;wave++){
            setTimeout(()=>{
                const cnt = wave===0?22:14;
                for(let i=0;i<cnt;i++){
                    const star = document.createElement('div');
                    const ang  = (i/cnt)*Math.PI*2 + wave*0.4;
                    const spd  = wave===0 ? 55+Math.random()*100 : 35+Math.random()*70;
                    const sz   = wave===0 ? 4+Math.random()*7 : 2+Math.random()*5;
                    const col  = STAR_COLORS[i % STAR_COLORS.length];
                    star.style.cssText = `position:fixed;width:${sz}px;height:${sz}px;border-radius:${Math.random()>.4?'50%':'3px'};`+
                        `pointer-events:none;z-index:9990;background:${col};`+
                        `box-shadow:0 0 10px 3px ${col};left:${cx}px;top:${cy}px;`+
                        `transform:translate(-50%,-50%);`;
                    document.body.appendChild(star);
                    star.animate([
                        {transform:'translate(-50%,-50%) scale(1.4)', opacity:1},
                        {transform:`translate(calc(-50% + ${(Math.cos(ang)*spd).toFixed(0)}px),`+
                                   `calc(-50% + ${(Math.sin(ang)*spd).toFixed(0)}px)) scale(0.05)`, opacity:0}
                    ],{duration:620+Math.random()*320, easing:'cubic-bezier(.2,.9,.2,1)', delay:wave*80}).onfinish=()=>star.remove();
                }
            }, wave*110);
        }

        // Screen flash
        _skillScreenFlash('rgba(192,132,252,.18)','rgba(124,58,237,.07)');

        // Shimmer sweep
        const shimmer = document.createElement('div');
        shimmer.style.cssText = 'position:absolute;top:0;bottom:0;width:70px;pointer-events:none;overflow:hidden;'+
            'background:linear-gradient(90deg,transparent,rgba(255,255,255,0.22),transparent);'+
            'z-index:10;animation:_cardShimmer 650ms ease-out forwards;';
        card.appendChild(shimmer); setTimeout(()=>shimmer.remove(), 700);

        // Two expanding rings from the card
        for(let r=0;r<2;r++){
            setTimeout(()=>{
                const ring=document.createElement('div');
                ring.style.cssText=`position:fixed;left:${cx}px;top:${cy}px;width:20px;height:20px;border-radius:50%;`+
                    `pointer-events:none;z-index:9989;transform:translate(-50%,-50%) scale(0);`+
                    `border:2.5px solid rgba(192,132,252,0.9);`+
                    `box-shadow:0 0 16px rgba(124,58,237,.7);`;
                document.body.appendChild(ring);
                ring.animate([
                    {transform:'translate(-50%,-50%) scale(0)',opacity:1},
                    {transform:'translate(-50%,-50%) scale(12)',opacity:0}
                ],{duration:600,easing:'cubic-bezier(.1,.7,.2,1)'}).onfinish=()=>ring.remove();
            },r*140);
        }

        // Relic element bounce
        const relicEl = document.getElementById('relic');
        if(relicEl){
            relicEl.animate([
                {filter:'none', transform:'scale(1)'},
                {filter:'drop-shadow(0 0 18px rgba(192,132,252,1))', transform:'scale(1.18)'},
                {filter:'none', transform:'scale(1)'}
            ],{duration:520, easing:'ease-out'});
        }
    }catch(e){}
}

function playPrestigeAnim(onComplete){
    return new Promise(resolve => {
        const done = () => { if(onComplete) onComplete(); resolve(); };

        document.body.classList.add('prestige-shake');
        setTimeout(()=> document.body.classList.remove('prestige-shake'), 600);

        setTimeout(()=>{
            // Use a simple white overlay that we control via opacity — no fill:forwards
            const flash = document.createElement('div');
            flash.id = 'prestige-flash';
            flash.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:all;'+
                'background:#fff;opacity:0;transition:opacity 400ms ease;';
            document.body.appendChild(flash);

            // Fade to white
            requestAnimationFrame(()=> requestAnimationFrame(()=>{
                flash.style.opacity = '1';
            }));

            // After white, run game reset then fade back out
            setTimeout(()=>{
                done(); // ← reset happens while screen is white

                const COLORS=['#c084fc','#818cf8','#f0abfc','#e879f9','#a78bfa','#fff','#fbbf24','#34d399'];
                for(let i=0;i<60;i++){
                    const star=document.createElement('div');
                    const ang=Math.random()*Math.PI*2, spd=80+Math.random()*280, sz=3+Math.random()*8;
                    const col=COLORS[Math.floor(Math.random()*COLORS.length)];
                    star.style.cssText=`position:fixed;width:${sz}px;height:${sz}px;`+
                        `border-radius:${Math.random()>.4?'50%':'3px'};pointer-events:none;z-index:99998;`+
                        `background:${col};box-shadow:0 0 10px 3px ${col};left:50%;top:50%;`+
                        `transform:translate(-50%,-50%);`;
                    document.body.appendChild(star);
                    star.animate([
                        {transform:'translate(-50%,-50%) scale(1.5)',opacity:1},
                        {transform:`translate(calc(-50% + ${(Math.cos(ang)*spd).toFixed(0)}px),`+
                                   `calc(-50% + ${(Math.sin(ang)*spd).toFixed(0)}px)) scale(0.05)`,opacity:0}
                    ],{duration:900+Math.random()*600,easing:'cubic-bezier(.15,.85,.2,1)',delay:Math.random()*200})
                    .onfinish=()=>star.remove();
                }

                // Fade white back out
                flash.style.transition = 'opacity 800ms ease';
                flash.style.opacity = '0';
                setTimeout(()=>{ try{flash.remove();}catch(e){} }, 900);

                // Prestige banner & rings after fade
                setTimeout(()=>{
                    const relicEl=document.getElementById('relic');
                    if(relicEl){
                        const banner=document.createElement('div');
                        const relicVal=relicEl.textContent;
                        banner.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);'+
                            'z-index:99997;pointer-events:none;text-align:center;'+
                            'font-family:Quicksand,sans-serif;font-weight:900;'+
                            'color:#f0eaff;text-shadow:0 0 30px rgba(192,132,252,0.9),0 0 60px rgba(124,58,237,0.6);'+
                            'animation:_prestigeBanner 2200ms cubic-bezier(.22,.99,.32,1) forwards;';
                        banner.innerHTML=`<div style="font-size:52px;letter-spacing:-1px;">✦ PRESTIGE ✦</div>`+
                            `<div style="font-size:22px;margin-top:8px;opacity:0.85;">+${relicVal} Relics earned</div>`;
                        document.body.appendChild(banner);
                        setTimeout(()=>banner.remove(),2300);
                    }
                    for(let i=0;i<4;i++){
                        setTimeout(()=>{
                            const ring=document.createElement('div');
                            ring.style.cssText=`position:fixed;left:50%;top:50%;width:30px;height:30px;`+
                                `border-radius:50%;pointer-events:none;z-index:99996;`+
                                `transform:translate(-50%,-50%) scale(0);`+
                                `border:3px solid rgba(192,132,252,0.7);`+
                                `box-shadow:0 0 20px rgba(124,58,237,0.5);`+
                                `animation:_prestigeRing 1200ms cubic-bezier(.1,.6,.1,1) forwards;`;
                            document.body.appendChild(ring);
                            setTimeout(()=>ring.remove(),1300);
                        },i*220);
                    }
                }, 600);

            }, 450);
        }, 300);
    });
}

function useSkill(skillId){
    const skill = skills.find(s => s.id === skillId);
    if(!skill) return;

    const now = Date.now();
    const cdMs = (skill.cd || 600) * 100;
    if(skillCooldowns[skillId] && skillCooldowns[skillId] > now){
        return;
    }

    const desc = (skill.description || '').toLowerCase();
    let card = document.getElementById(`${skillId}-upgrade`);

    // Read cost — prefer skill.cost (number), fallback to DOM cost element
    let skillCostToCheck = typeof skill.cost === 'number' ? skill.cost : 0;
    const costElDom = document.querySelector(`#${skillId}-upgrade [class$="-cost"]`);
    if(costElDom && (!skillCostToCheck || skillCostToCheck <= 0)){
        skillCostToCheck = _parseFormattedNum(costElDom.innerHTML || '0');
    }

    if (skillCostToCheck > 0 && parseGem < skillCostToCheck) {
        try{
            const costEl = document.getElementById(`${skillId}-cost`) || costElDom;
            showCantAffordFeedback(card, { costEl, message: 'Not enough Gems' });
            const old = gem.style.opacity;
            gem.style.opacity = '0.5';
            setTimeout(() => { gem.style.opacity = old; }, 300);
        }catch(e){}
        return;
    }

    if (skillCostToCheck > 0){
        parseGem -= skillCostToCheck;
        gem.innerHTML = formatNum(parseGem);
    }

    if(!card) card = document.getElementById(`${skillId}-upgrade`);
    if(card){
        card.style.opacity = '0.5';
        card.style.pointerEvents = 'none';
    }

    // Enhanced Skill Detection
    const _lc = desc.includes('crit')||desc.includes('critical')||(desc.includes('chance')&&/[0-9]+x/.test(desc));
    const _lk = !_lc&&(desc.includes('click')||desc.includes('clicks'));
    const _lg = desc.includes('glitch')||desc.includes('error');
    const _lo = desc.includes('overflow')||(desc.includes('gain')&&desc.includes('money'));
    const _lf = desc.includes('frost')||desc.includes('freeze')||desc.includes('ice');
    const _lv = desc.includes('void')||desc.includes('black hole')||desc.includes('dark');
    
    // Skill Color Themes!
    let theme = { text: '#e0b0ff', gradient:['#818cf8', '#c084fc', '#f0abfc'] }; 
    if (_lf) theme = { text: '#a5f3fc', gradient:['#a5f3fc', '#22d3ee', '#0891b2'] }; // Frost
    else if (_lv) theme = { text: '#c084fc', gradient:['#6b21a8', '#000000', '#3b0764'] }; // Void
    else if (_lk) theme = { text: '#fca5a5', gradient:['#fca5a5', '#ef4444', '#b91c1c'] }; // Fire
    else if (_lc) theme = { text: '#fde047', gradient:['#fde047', '#eab308', '#a16207'] }; // Lightning
    else if (_lg) theme = { text: '#2dd4bf', gradient:['#2dd4bf', '#d946ef', '#06b6d4'] }; // Glitch
    else if (_lo) theme = { text: '#c084fc', gradient:['#8b5cf6', '#d946ef', '#f43f5e'] }; // Surge

    try{
        // ID-first dispatch: each skill gets its own unique animation
        const _animById = {
            'stronger-clicks':  playSkillAnim_Fire,
            'glitch-surge':     playSkillAnim_Glitch,
            'critical-strikes': playSkillAnim_Lightning,
            'overflow-surge':   playSkillAnim_Overflow,
            'critical-storm':   playSkillAnim_CritStorm,
            'time-warp':        playSkillAnim_TimeWarp,
            'void-pulse':       playSkillAnim_Void,
        };
        if(_animById[skillId]){
            _animById[skillId]();
        } else if(_lg) playSkillAnim_Glitch();
        else if(_lf) playSkillAnim_Frost();
        else if(_lv) playSkillAnim_Void();
        else if(_lk) playSkillAnim_Fire();
        else if(_lc) playSkillAnim_Lightning();
        else if(_lo) playSkillAnim_Surge();
        else playSkillAnim_Generic();
    }catch(e){}

    const looksLikeCrit = desc.includes('crit') || desc.includes('critical') || (desc.includes('chance') && /[0-9]+x/.test(desc));
    
    if(looksLikeCrit){
        const pctMatch = desc.match(/([0-9]+)\s*%/);
        const chance = pctMatch ? parseFloat(pctMatch[1]) / 100 : 0.15;
        const multMatch = desc.match(/([0-9]+)x/);
        const cmult = multMatch ? parseFloat(multMatch[1]) : 3;
        const durMatch = desc.match(/for\s*([0-9]+)\s*seconds/);
        const durationMs = durMatch ? parseInt(durMatch[1],10) * 1000 : 20000;

        skillCritBonus = chance;
        critMultiplier = cmult;
        critChance = artifactCritBonus + skillCritBonus;
        const gemImg = document.querySelector('.gem-image');
        if(gemImg){ gemImg.classList.add('crit-glow'); }
        updateCritDisplay();
        
        showSkillBuffIndicator(skillId, skill.title || 'Crit Strike', durationMs, theme);
        
        setTimeout(() => {
            skillCritBonus = 0;
            critMultiplier = 1;
            critChance = artifactCritBonus + skillCritBonus;
            if(gemImg) gemImg.classList.remove('crit-glow');
            updateCritDisplay();
            clearSkillBuffIndicator(skillId);
        }, durationMs);

    } else if(desc.includes('click') || desc.includes('clicks')){
        const pctMatch = desc.match(/([0-9]+)\s*%/);
        const pct = pctMatch ? parseFloat(pctMatch[1]) : 50;
        const multiplier = 1 + pct / 100;

        const durMatch = desc.match(/for\s*([0-9]+)\s*seconds/);
        const durationMs = durMatch ? parseInt(durMatch[1],10) * 1000 : 30000;

        baseGpc *= multiplier;
        recomputeArtifactMultiplierAndApply();
        
        showSkillBuffIndicator(skillId, skill.title || 'Power Click', durationMs, theme);
        
        setTimeout(() => {
            baseGpc /= multiplier;
            recomputeArtifactMultiplierAndApply();
            clearSkillBuffIndicator(skillId);
        }, durationMs);
        
    } else if(desc.includes('gain') && desc.includes('money')){
        const multMatch = desc.match(/([0-9.]+)x/);
        const instantMult = multMatch ? parseFloat(multMatch[1]) : 5;

        // Instant gems = gps * multiplier (parsed from desc, capped hard at 20x)
        const instant = (gps || 0) * Math.min(instantMult, 20);
        parseGem += instant;
        gem.innerHTML = formatNum(parseGem);

        // Temp boost multiplier parsed from desc (e.g. "1.2x for 5 seconds")
        const boostMatch = desc.match(/boost.*?([0-9.]+)x/);
        const tempMultiplier = boostMatch ? parseFloat(boostMatch[1]) : 1.2;
        const durMatch = desc.match(/for\s*([0-9]+)\s*seconds/);
        const boostDurationMs = durMatch ? parseInt(durMatch[1],10) * 1000 : 5000;
        const originalBaseGps = baseGps;

        baseGps = originalBaseGps * tempMultiplier;
        recomputeArtifactMultiplierAndApply();

        showSkillBuffIndicator(skillId, skill.title || 'Surge', boostDurationMs, theme);

        setTimeout(() => {
            baseGps = originalBaseGps;
            recomputeArtifactMultiplierAndApply();
            clearSkillBuffIndicator(skillId);
        }, boostDurationMs);
    } else {
        parseGem += (skill.cost || 0);
        gem.innerHTML = formatNum(parseGem);
    }

    skillCooldowns[skillId] = now + cdMs;
    try{ _checkSkillAchievement(); }catch(e){}

    // ── Cooldown visual: dark frost overlay + animated countdown text ──
    try{
        if(card){
            if(getComputedStyle(card).position==='static') card.style.position='relative';
            // Remove any stale overlay
            let old=card.querySelector('.cd-frost-overlay'); if(old) old.remove();
            let oldLabel=card.querySelector('.cd-frost-label'); if(oldLabel) oldLabel.remove();

            // Dark glassy overlay
            const overlay=document.createElement('div');
            overlay.className='cd-frost-overlay';
            card.appendChild(overlay);

            // Countdown label in centre
            const label=document.createElement('div');
            label.className='cd-frost-label';
            card.appendChild(label);

            const cdEl=document.getElementById(`${skillId}-cd`);

            if(skillCooldownTimers[skillId]) clearInterval(skillCooldownTimers[skillId]);

            skillCooldownTimers[skillId]=setInterval(()=>{
                const rem=skillCooldowns[skillId]-Date.now();
                if(rem>0){
                    const secs=Math.ceil(rem/1000);
                    if(cdEl) cdEl.innerHTML=`${secs}s`;
                    label.textContent=`${secs}s`;
                    // Shrink overlay height from bottom as cooldown drains
                    const pct=(rem/cdMs)*100;
                    overlay.style.height=`${pct}%`;
                } else {
                    if(cdEl) cdEl.innerHTML='Ready';
                    card.style.opacity=''; card.style.pointerEvents='';
                    // Shatter flash
                    overlay.classList.add('cd-frost-shatter');
                    label.classList.add('cd-frost-shatter');
                    setTimeout(()=>{ try{overlay.remove();label.remove();}catch(e){} },420);
                    // Ready pulse on card
                    card.classList.add('cd-ready-pulse');
                    setTimeout(()=>card.classList.remove('cd-ready-pulse'),600);
                    clearInterval(skillCooldownTimers[skillId]);
                    skillCooldownTimers[skillId]=null;
                    skillCooldowns[skillId]=0;
                }
            },150);
        }
    }catch(e){}
}

const timeout = (div) => {
    setTimeout(() => {
        div.remove()
    }, 800)
}

function showCantAffordFeedback(card, opts = {}){
    try{
        const costEl = opts.costEl;
        const id = (card && card.id) ? card.id : (opts.key || opts.message || 'global');
        const now = Date.now();
        const last = cantBuyLast.get(id) || 0;
        const MIN_MS = 420; 
        if(card){
            card.classList.add('cant-buy');
            setTimeout(() => { try{ card.classList.remove('cant-buy'); }catch(e){} }, 600);
        }
        if(costEl){
            costEl.classList.add('cant-buy-cost');
            setTimeout(() => { try{ costEl.classList.remove('cant-buy-cost'); }catch(e){} }, 600);
        }
        if(now - last < MIN_MS){
            return;
        }
        cantBuyLast.set(id, now);

        if(opts.message){
            try{ showToast({ text: opts.message, type: 'error', duration: 1400 }); }catch(e){}
        }

        try{
            const s = new Audio('./assets/audio/click.wav');
            s.volume = 0.08;
            s.play();
        }catch(e){}
    }catch(e){}
}

function buyUpgrade(upgrade){
    const mu = upgrades.find((u) =>{
        if(u.name === upgrade){
            return u;
        }
    });

    const upgradediv = document.getElementById(`${mu.name}-upgrade`);
    const nextLeveldiv = document.getElementById(`${mu.name}-next-level`);
    const nextLevelP =  document.getElementById(`${mu.name}-next-p`);
    
    if(upgradediv && upgradediv.classList.contains('locked')){
        try{
            upgradediv.animate([
                { transform: 'translateX(0)' },
                { transform: 'translateX(-6px)' },
                { transform: 'translateX(6px)' },
                { transform: 'translateX(0)' }
            ], { duration: 300, easing: 'ease-out' });
        }catch(e){}
        return;  // ← early exit — don't show "not enough gems"
    }
    
    const qty = (typeof window._getPurchaseMult === 'function') ? window._getPurchaseMult() : 1;

    let purchases = 0;
    let _blockedByMax = false;
    const initialSound = new Audio('./assets/audio/upgrade.mp3');
    initialSound.volume = 0.06;
    try{ initialSound.play(); }catch(e){}

    const doOne = () => {
        // Level cap: starts at 20, +10 per prestige — early game is approachable
        const maxLevel = 20 + prestigeCount * 10;
        const currentLevel = parseFloat(mu.level.innerHTML) || 0;
        if(currentLevel >= maxLevel){
            // Show locked feedback
            try{
                if(upgradediv) upgradediv.animate([
                    {transform:'translateX(0)'},{transform:'translateX(-5px)'},
                    {transform:'translateX(5px)'},{transform:'translateX(0)'}
                ],{duration:260});
                showToast({text:`Max level ${maxLevel} reached — Prestige for +10 more levels!`, type:'warn', duration:1800});
            }catch(e){}
            return false;
        }
        if(!(parseGem >= Math.round(mu.parseCost))) return false;
        parseGem -= Math.round(mu.parseCost);
        gem.innerHTML = formatNum(parseGem);

        const newLevel = currentLevel + 1;
        const puIndex = powerUpInteval.indexOf(newLevel);
        
        if (puIndex !== -1) {
            if (upgradediv) upgradediv.classList.add('powerup-flash');
            if (upgradediv) upgradediv.classList.add('powerup-active');
            if (nextLeveldiv) nextLeveldiv.classList.add('next-level-powerup');
            setTimeout(() => {
                if (upgradediv) upgradediv.classList.remove('powerup-flash');
                if (upgradediv) upgradediv.classList.remove('powerup-active');
                if (nextLeveldiv) nextLeveldiv.classList.remove('next-level-powerup');
            }, 3000);

            const explicit = (mu.powerUps && mu.powerUps[puIndex]);
            const multiplier = (explicit && explicit.multiplyer) ? explicit.multiplyer : (1 + Math.floor(newLevel / 10));
            const desc = (explicit && explicit.description) ? explicit.description : `${multiplier}x ${mu.name} Power`;

            if(mu.name === "clicker"){
                baseGpc *= multiplier;
                nextLevelP.innerHTML = `+<span class="${mu.name}-increase">${formatNum(mu.parseIncrease)}</span> gems per click`;
            } else {
                baseGps -= mu.power || 0;
                mu.power = (mu.power || 0) * multiplier || mu.parseIncrease * multiplier;
                baseGps += mu.power;
                nextLevelP.innerHTML = `+<span class="${mu.name}-increase">${formatNum(mu.parseIncrease)}</span> gems per second`;
            }

            nextLevelP.innerHTML = desc;
            mu.cost.innerHTML = formatNum(Math.round(mu.parseCost * 2.5 * 1.004 ** newLevel));
        } else {
            if (upgradediv) upgradediv.classList.remove('powerup-flash', 'powerup-active');
            if (nextLeveldiv) nextLeveldiv.classList.remove('next-level-powerup');

            const _effectiveMult = mu.costMultiplier * (window._stSlowCostScaling ? (1 - 0.10 * Math.min(prestigeCount, 5)) : 1);
            mu.cost.innerHTML = formatNum(Math.round(mu.parseCost *= Math.max(1.01, _effectiveMult)));
            mu.parseIncrease = parseFloat((mu.parseIncrease * mu.gemMultiplier).toFixed(2));
            if(mu.name === "clicker") nextLevelP.innerHTML = `+<span class="${mu.name}-increase">${formatNum(mu.parseIncrease)}</span> gems per click`
            else nextLevelP.innerHTML = `+<span class="${mu.name}-increase">${formatNum(mu.parseIncrease)}</span> gems per second`
        }

        mu.level.innerHTML = newLevel;
        // Update cost display - show "Max Level" if now at cap
        const capCheck = 20 + prestigeCount * 10;
        if(newLevel >= capCheck && mu.cost){
            mu.cost.innerHTML = '<span style="color:#fbbf24;font-weight:900;font-size:11px;">MAX LEVEL</span>';
        }
        if(mu.name === "clicker"){
            baseGpc += mu.parseIncrease * (window._prestigeGpcMult || 1);
        } else{
            baseGps -= mu.power;
            mu.power += mu.parseIncrease * (window._prestigeGpsMult || 1);
            baseGps += mu.power;
        }
        purchases++;
        return true;
    }
    
    if(qty === 'max'){
        while(doOne()){
            if(purchases > 10000) break;
        }
    } else {
        for(let i=0;i<qty;i++){
            if(!doOne()) break;
        }
    }

    if(purchases <= 0 && !_blockedByMax){
        try{
            const costEl = mu.cost || (upgradediv ? upgradediv.querySelector(`.${mu.name}-cost`) : null);
            showCantAffordFeedback(upgradediv, { costEl, message: 'Not enough Gems' });
            const old = gem.style.opacity;
            gem.style.opacity = '0.5';
            setTimeout(() => { gem.style.opacity = old; }, 300);
        }catch(e){}
        return;
    } else if(purchases <= 0){ return; }

    recomputeArtifactMultiplierAndApply();
    try{ updateUpgradeLocks(); }catch(e){}
    try{ updateSkillLocks(); }catch(e){}
    try{ updateArtifactLocks(); }catch(e){}
    try{ updateAvatars(); _repositionAvatarPanel(); }catch(e){}

    try{
        if(upgradediv){
            try{ animateUpgradeToGem(upgradediv); }catch(e){}
        }
    }catch(e){}
}

// ═══════════════════════════════════════════════════════════════════════════
// NEW MULTI-STYLE UPGRADE ANIMATIONS
// ═══════════════════════════════════════════════════════════════════════════
function animateUpgradeToGem(upgradeEl, sourceEl){
    const gemImg=document.querySelector('.gem-image');
    if(!gemImg||!upgradeEl) return;
    const srcEl = sourceEl || upgradeEl;
    const cardRect=srcEl.getBoundingClientRect();
    const gemRect =gemImg.getBoundingClientRect();
    const x1=cardRect.left + cardRect.width*0.5;
    const y1=cardRect.top  + cardRect.height*0.5;
    const x2=gemRect.left+gemRect.width*0.5, y2=gemRect.top+gemRect.height*0.5;
    const dx=x2-x1, dy=y2-y1, len=Math.sqrt(dx*dx+dy*dy);
    const deg=Math.atan2(dy,dx)*180/Math.PI;
    // Support both card IDs (e.g. 'glitch-upgrade') and data-upgrade-name attr (for avatars)
    const name=upgradeEl.dataset?.upgradeName || (upgradeEl.id||'').replace(/-upgrade$/,'');
    let level=0;
    try{const el=document.querySelector(`.${name}-level`);level=el?parseInt(el.textContent||'0',10)||0:0;}catch(e){}

    // Card recoil kick
    upgradeEl.animate([
        {transform:'translateX(0) scale(1)'},
        {transform:'translateX(14px) scale(0.94)'},
        {transform:'translateX(-4px) scale(1.02)'},
        {transform:'translateX(0) scale(1)'}
    ],{duration:240,easing:'cubic-bezier(.2,.9,.2,1)'});

    // Shared impact helper
    // Quick gem flash helper (for new upgrade animations)
    const hitGemFlash=(gx,gy,r,g,b,intensity=0.9)=>{
        gemImg.animate([
            {filter:'none',transform:'scale(1)'},
            {filter:`drop-shadow(0 0 30px rgba(${r},${g},${b},${intensity})) brightness(1.2)`,transform:'scale(1.08)'},
            {filter:'none',transform:'scale(1)'}
        ],{duration:260,easing:'cubic-bezier(.2,.9,.2,1)'});
    };

    // Shared impact helper
    const doImpact=(r,g,b,delay=130)=>setTimeout(()=>{
        const ring=document.createElement('div');
        ring.style.cssText=`position:fixed;left:${x2}px;top:${y2}px;width:18px;height:18px;`+
            `border-radius:50%;border:3px solid rgba(${r},${g},${b},0.95);`+
            `box-shadow:0 0 20px rgba(${r},${g},${b},0.8);`+
            `transform:translate(-50%,-50%) scale(0);pointer-events:none;z-index:8887;`;
        document.body.appendChild(ring);
        ring.animate([
            {transform:'translate(-50%,-50%) scale(0)',opacity:1},
            {transform:'translate(-50%,-50%) scale(8)',opacity:0}
        ],{duration:460,easing:'cubic-bezier(.1,.7,.2,1)'}).onfinish=()=>ring.remove();
        // Gem bounce
        gemImg.animate([
            {transform:'scale(1)',filter:'none'},
            {transform:'scale(1.11)',filter:`drop-shadow(0 0 24px rgba(${r},${g},${b},0.9))`},
            {transform:'scale(1)',filter:'none'}
        ],{duration:250,easing:'cubic-bezier(.2,.9,.2,1)'});
        // Particles
        if(canvasParticleSystem){try{
            const cr=document.querySelector('.gem-image-container').getBoundingClientRect();
            const v=level>=30?'elite':level>=10?'mid':'basic';
            canvasParticleSystem.spawnFire(x2-cr.left,y2-cr.top,v,Math.min(18,5+Math.floor(level/7)),getUpgradeLevel('clicker')+40);
        }catch(e){}}
    },delay);

    // ══════════════════════════════════════════════════
    // CLICKER — flaming teardrop fireball with ember trail
    // ══════════════════════════════════════════════════
    if(name==='clicker'){
        const pal=_firePalette(level);
        const ball=document.createElement('div');
        ball.style.cssText=`position:fixed;width:18px;height:24px;border-radius:50% 50% 35% 35%;`+
            `pointer-events:none;z-index:8888;`+
            `background:radial-gradient(ellipse at 40% 20%,#fffbe0,${pal.a} 35%,${pal.b} 70%);`+
            `box-shadow:0 0 20px 7px ${pal.glow};`+
            `transform:translate(-50%,-50%) rotate(${deg+90}deg);`+
            `left:${x1}px;top:${y1}px;transition:left 0.28s cubic-bezier(.4,0,.2,1),top 0.28s cubic-bezier(.4,0,.2,1);`;
        document.body.appendChild(ball);
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
            ball.style.left=`${x2}px`; ball.style.top=`${y2}px`;
            ball.style.width='10px'; ball.style.height='14px';
        }));
        // ember crumbs along path
        const crumbs=Math.min(10,4+Math.floor(level/6));
        for(let i=0;i<crumbs;i++) setTimeout(()=>{
            const f=(i+1)/(crumbs+1), sz=3+Math.random()*5;
            const em=document.createElement('div');
            em.style.cssText=`position:fixed;width:${sz}px;height:${sz*1.6}px;border-radius:50%;pointer-events:none;z-index:8887;`+
                `background:radial-gradient(circle,white,${pal.a} 40%,${pal.b});box-shadow:0 0 8px 2px ${pal.glow};`+
                `left:${x1+dx*f+(Math.random()-0.5)*12}px;top:${y1+dy*f+(Math.random()-0.5)*12}px;`+
                `transform:translate(-50%,-50%);`;
            document.body.appendChild(em);
            em.animate([{opacity:.9,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:'translate(-50%,-50%) scale(0.1)'}],
                {duration:320+Math.random()*180,easing:'ease-out'}).onfinish=()=>em.remove();
        },i*28);
        setTimeout(()=>ball.remove(),320);
        doImpact(255,160,60);
        return;
    }

    // ══════════════════════════════════════════════════
    // GLITCH — pixelated data packet that stutters along path in 6 jumps
    // ══════════════════════════════════════════════════
    if(name==='glitch'){
        const cols=['#00ffe0','#ff00cc','#00ccff','#ffffff','#00ffe0','#ff00cc'];
        const pkt=document.createElement('div');
        pkt.style.cssText=`position:fixed;width:20px;height:16px;display:grid;grid-template-columns:1fr 1fr 1fr;`+
            `gap:1px;pointer-events:none;z-index:8888;`+
            `left:${x1}px;top:${y1}px;transform:translate(-50%,-50%) rotate(${deg}deg);`;
        for(let i=0;i<6;i++){
            const px=document.createElement('div');
            px.style.cssText=`background:${cols[i]};border-radius:1px;`;
            pkt.appendChild(px);
        }
        document.body.appendChild(pkt);
        const STEPS=7;
        let step=0;
        const glitchStep=()=>{
            step++;
            const frac=step/STEPS+(Math.random()-0.5)*0.12;
            const jx=(Math.random()-0.5)*14, jy=(Math.random()-0.5)*10;
            pkt.style.left=`${x1+dx*Math.min(frac,1)+jx}px`;
            pkt.style.top=`${y1+dy*Math.min(frac,1)+jy}px`;
            pkt.style.transform=`translate(-50%,-50%) rotate(${deg+(Math.random()-0.5)*20}deg)`;
            // glitch pixel colours each step
            pkt.querySelectorAll('div').forEach(p=>p.style.background=cols[Math.floor(Math.random()*6)]);
            // leave a ghost pixel at each position
            const ghost=document.createElement('div');
            ghost.style.cssText=`position:fixed;width:6px;height:6px;border-radius:1px;pointer-events:none;z-index:8887;`+
                `background:${cols[step%6]};opacity:0.7;`+
                `left:${pkt.style.left};top:${pkt.style.top};transform:translate(-50%,-50%);`;
            document.body.appendChild(ghost);
            ghost.animate([{opacity:.7},{opacity:0}],{duration:200,easing:'ease-out'}).onfinish=()=>ghost.remove();
            if(step<STEPS) setTimeout(glitchStep,36);
            else { pkt.remove(); }
        };
        setTimeout(glitchStep,20);
        doImpact(0,255,180);
        return;
    }

    // ══════════════════════════════════════════════════
    // CRAZY — spinning 9-pointed star that arcs to gem with star-dust spiral
    // ══════════════════════════════════════════════════
    if(name==='crazy'){
        const starEl=document.createElement('div');
        starEl.style.cssText=`position:fixed;width:26px;height:26px;pointer-events:none;z-index:8888;`+
            `left:${x1}px;top:${y1}px;transform:translate(-50%,-50%) rotate(0deg);`+
            `background:radial-gradient(circle at 40% 40%,#fff0ff,#ee82ee 40%,#9400d3);`+
            `clip-path:polygon(50% 0%,58% 35%,93% 25%,72% 50%,98% 68%,65% 65%,73% 98%,50% 78%,27% 98%,35% 65%,2% 68%,28% 50%,7% 25%,42% 35%);`+
            `box-shadow:0 0 18px 7px rgba(238,130,238,0.95);`;
        document.body.appendChild(starEl);
        // Spiral arc via multiple keyframe positions
        const MID_X=x1+(x2-x1)*0.5, MID_Y=y1+(y2-y1)*0.5-50;
        let rot=0, frame=0, totalFrames=22;
        const spinLoop=()=>{
            rot+=18; frame++;
            const t=frame/totalFrames;
            // cubic bezier interpolation for arc
            const bx=3*(1-t)*t*t*MID_X+t*t*t*x2+(1-t)*(1-t)*(1-t)*x1;
            const by=3*(1-t)*t*t*MID_Y+t*t*t*y2+(1-t)*(1-t)*(1-t)*y1;
            starEl.style.left=`${bx}px`; starEl.style.top=`${by}px`;
            starEl.style.transform=`translate(-50%,-50%) rotate(${rot}deg) scale(${1-t*0.5})`;
            // stardust every other frame
            if(frame%2===0){
                const d=document.createElement('div');
                d.style.cssText=`position:fixed;width:4px;height:4px;border-radius:50%;pointer-events:none;z-index:8887;`+
                    `background:#ee82ee;box-shadow:0 0 6px 2px rgba(238,130,238,0.8);`+
                    `left:${bx+(Math.random()-0.5)*16}px;top:${by+(Math.random()-0.5)*16}px;transform:translate(-50%,-50%);`;
                document.body.appendChild(d);
                d.animate([{opacity:.9},{opacity:0,transform:'translate(-50%,-50%) scale(0)'}],
                    {duration:300,easing:'ease-out'}).onfinish=()=>d.remove();
            }
            if(frame<totalFrames) requestAnimationFrame(spinLoop);
            else starEl.remove();
        };
        requestAnimationFrame(spinLoop);
        doImpact(255,80,220,totalFrames*16+40);
        return;
    }

    // ══════════════════════════════════════════════════
    // KITYEE — twin crescent energy blades + wide slash
    // ══════════════════════════════════════════════════
    if(name==='kityee'){
        // Wide energy slash line
        const slash=document.createElement('div');
        slash.style.cssText=`position:fixed;left:${x1}px;top:${y1-5}px;width:${len}px;height:10px;`+
            `transform-origin:0 50%;transform:rotate(${deg}deg) scaleX(0);pointer-events:none;z-index:8887;`+
            `background:linear-gradient(90deg,transparent,rgba(80,200,255,.55) 20%,rgba(255,255,255,.9) 50%,rgba(80,200,255,.55) 80%,transparent);`+
            `box-shadow:0 0 14px 5px rgba(60,160,255,.6);border-radius:5px;`;
        document.body.appendChild(slash);
        slash.animate([
            {transform:`rotate(${deg}deg) scaleX(0)`,opacity:0},
            {transform:`rotate(${deg}deg) scaleX(1)`,opacity:1,offset:.08},
            {transform:`rotate(${deg}deg) scaleX(1)`,opacity:0}
        ],{duration:380,easing:'ease-out'}).onfinish=()=>slash.remove();
        // Two crescent rings that travel along the slash
        for(let arc=0;arc<2;arc++){
            const cr=document.createElement('div');
            const off=arc===0?-10:10;
            cr.style.cssText=`position:fixed;width:30px;height:22px;border-radius:50%;`+
                `border:3px solid transparent;`+
                `border-top-color:rgba(80,200,255,0.95);border-right-color:rgba(140,220,255,0.7);`+
                `box-shadow:0 -3px 14px rgba(60,160,255,.7);pointer-events:none;z-index:8888;`+
                `left:${x1}px;top:${y1+off}px;`+
                `transform:translate(-50%,-50%) rotate(${deg+off}deg);`;
            document.body.appendChild(cr);
            cr.animate([
                {left:`${x1}px`,top:`${y1+off}px`,opacity:0,transform:`translate(-50%,-50%) rotate(${deg+off}deg) scale(.3)`},
                {opacity:1,transform:`translate(-50%,-50%) rotate(${deg+off}deg) scale(1)`,offset:.06},
                {left:`${x2}px`,top:`${y2+off}px`,opacity:.6,transform:`translate(-50%,-50%) rotate(${deg+off+360}deg) scale(.6)`}
            ],{duration:340,easing:'cubic-bezier(.3,0,.7,1)',delay:arc*50}).onfinish=()=>cr.remove();
        }
        doImpact(80,200,255);
        return;
    }

    // ══════════════════════════════════════════════════
    // VOIDRIFT — dark tendrils implode then fire a void bolt
    // ══════════════════════════════════════════════════
    if(name==='voidrift'){
        // 8 dark tendrils converge from around the card
        for(let i=0;i<8;i++){
            const t=document.createElement('div');
            const ang=(i/8)*Math.PI*2, d2=28+Math.random()*18, sz=1.5+Math.random()*2;
            t.style.cssText=`position:fixed;width:${sz}px;height:${d2+40}px;pointer-events:none;z-index:8887;`+
                `background:linear-gradient(180deg,rgba(80,0,160,0),#6b21a8 55%,#2d0060);`+
                `transform-origin:bottom center;transform:translate(-50%,-100%) rotate(${ang*180/Math.PI}deg);`+
                `left:${x1+Math.cos(ang)*d2}px;top:${y1+Math.sin(ang)*d2}px;`+
                `filter:drop-shadow(0 0 5px rgba(120,0,220,.8));`+
                `animation:_voidTentacle .45s cubic-bezier(.8,.1,.9,1) forwards;animation-delay:${i*18}ms;`;
            document.body.appendChild(t); setTimeout(()=>t.remove(),600);
        }
        // Dark void bolt travels to gem
        setTimeout(()=>{
            const bolt=document.createElement('div');
            bolt.style.cssText=`position:fixed;width:14px;height:14px;border-radius:50%;pointer-events:none;z-index:8888;`+
                `background:radial-gradient(circle at 40% 40%,#e0b0ff,#7c3aed 40%,#1e0040);`+
                `box-shadow:0 0 20px 8px rgba(100,0,200,.9),0 0 40px 14px rgba(60,0,100,.5);`+
                `left:${x1}px;top:${y1}px;transform:translate(-50%,-50%);`+
                `transition:left .32s cubic-bezier(.4,0,.2,1),top .32s cubic-bezier(.4,0,.2,1),width .32s,height .32s;`;
            document.body.appendChild(bolt);
            requestAnimationFrame(()=>requestAnimationFrame(()=>{
                bolt.style.left=`${x2}px`; bolt.style.top=`${y2}px`;
                bolt.style.width='8px'; bolt.style.height='8px';
            }));
            // leave void crumb trail
            for(let i=0;i<8;i++) setTimeout(()=>{
                const f=(i+1)/9;
                const crumb=document.createElement('div');
                crumb.style.cssText=`position:fixed;width:5px;height:5px;border-radius:50%;pointer-events:none;z-index:8887;`+
                    `background:#7c3aed;box-shadow:0 0 8px 3px rgba(100,0,200,.8);`+
                    `left:${x1+dx*f+(Math.random()-0.5)*8}px;top:${y1+dy*f+(Math.random()-0.5)*8}px;`+
                    `transform:translate(-50%,-50%);`;
                document.body.appendChild(crumb);
                crumb.animate([{opacity:.8},{opacity:0,transform:'translate(-50%,-50%) scale(0)'}],
                    {duration:280+Math.random()*120,easing:'ease-out'}).onfinish=()=>crumb.remove();
            },i*34);
            setTimeout(()=>bolt.remove(),350);
        }, 200);
        doImpact(100,0,200,550);
        return;
    }

    // ══════════════════════════════════════════════════
    // STARFLARE — golden comet arcs on parabola then NOVA burst
    // ══════════════════════════════════════════════════
    if(name==='starflare'){
        const midY = Math.min(y1, y2) - 60;
        const star=document.createElement('div');
        star.style.cssText=`position:fixed;width:22px;height:22px;pointer-events:none;z-index:8888;`+
            `background:radial-gradient(circle at 40% 40%,#fffde0,#fbbf24 40%,#f59e0b 70%,#b45309);`+
            `border-radius:50%;box-shadow:0 0 22px 8px rgba(251,191,36,.95),0 0 40px 14px rgba(245,158,11,.5);`+
            `left:${x1}px;top:${y1}px;transform:translate(-50%,-50%);`;
        document.body.appendChild(star);
        // Animate along parabola via JS frames
        let frame=0, total=26;
        const arc=()=>{
            frame++;
            const t=frame/total;
            const bx=(1-t)*(1-t)*x1 + 2*(1-t)*t*((x1+x2)/2) + t*t*x2;
            const by=(1-t)*(1-t)*y1 + 2*(1-t)*t*midY + t*t*y2;
            star.style.left=`${bx}px`; star.style.top=`${by}px`;
            star.style.transform=`translate(-50%,-50%) scale(${1-t*0.55}) rotate(${frame*14}deg)`;
            // stardust along path
            if(frame%2===0){
                const d=document.createElement('div');
                const hue=40+Math.random()*30;
                d.style.cssText=`position:fixed;width:${3+Math.random()*5}px;height:${3+Math.random()*5}px;border-radius:50%;`+
                    `pointer-events:none;z-index:8887;background:hsl(${hue},100%,75%);box-shadow:0 0 6px 2px hsl(${hue},100%,65%);`+
                    `left:${bx+(Math.random()-0.5)*14}px;top:${by+(Math.random()-0.5)*14}px;transform:translate(-50%,-50%);`;
                document.body.appendChild(d);
                d.animate([{opacity:.9},{opacity:0,transform:'translate(-50%,-50%) scale(0)'}],
                    {duration:300+Math.random()*150,easing:'ease-out'}).onfinish=()=>d.remove();
            }
            if(frame<total) requestAnimationFrame(arc);
            else {
                // NOVA burst at impact
                star.remove();
                for(let i=0;i<16;i++){
                    const ray=document.createElement('div');
                    const ang=(i/16)*Math.PI*2, spd=60+Math.random()*80, sz=4+Math.random()*6;
                    const hue=38+Math.random()*28;
                    ray.style.cssText=`position:fixed;width:${sz}px;height:${sz}px;border-radius:50%;`+
                        `pointer-events:none;z-index:8888;`+
                        `background:radial-gradient(circle at 35% 35%,#fffde0,hsl(${hue},100%,60%));`+
                        `box-shadow:0 0 10px 3px hsl(${hue},100%,60%);`+
                        `left:${x2}px;top:${y2}px;transform:translate(-50%,-50%);`;
                    document.body.appendChild(ray);
                    ray.animate([
                        {transform:'translate(-50%,-50%) scale(1.4)',opacity:1},
                        {transform:`translate(calc(-50% + ${(Math.cos(ang)*spd).toFixed(0)}px),`+
                                   `calc(-50% + ${(Math.sin(ang)*spd).toFixed(0)}px)) scale(0.1)`,opacity:0}
                    ],{duration:480+Math.random()*200,easing:'cubic-bezier(.2,.9,.2,1)'}).onfinish=()=>ray.remove();
                }
            }
        };
        requestAnimationFrame(arc);
        doImpact(251,191,36, total*16+60);
        return;
    }

    // ══════════════════════════════════════════════════
    // SOULFIRE — blue-white ghost flame with echo afterimages
    // ══════════════════════════════════════════════════
    if(name==='soulfire'){
        const pal={a:'#c8f0ff',b:'#60c8ff',glow:'rgba(80,180,255,.95)',sh:'rgba(40,120,220,.6)'};
        const soul=document.createElement('div');
        soul.style.cssText=`position:fixed;width:20px;height:28px;border-radius:50% 50% 35% 35%;pointer-events:none;z-index:8888;`+
            `background:radial-gradient(ellipse at 40% 20%,#ffffff,${pal.a} 35%,${pal.b} 70%);`+
            `box-shadow:0 0 24px 9px ${pal.glow};`+
            `transform:translate(-50%,-50%) rotate(${deg+90}deg);`+
            `left:${x1}px;top:${y1}px;transition:left .30s cubic-bezier(.4,0,.2,1),top .30s cubic-bezier(.4,0,.2,1);`;
        document.body.appendChild(soul);
        // ghostly echo copies — spawn 3 with delay
        for(let e=0;e<3;e++){
            setTimeout(()=>{
                const echo=soul.cloneNode();
                echo.style.opacity=`${0.4-e*0.1}`;
                echo.style.filter=`blur(${e+1}px)`;
                echo.style.transition='none';
                echo.style.left=`${x1+(dx*(e*0.08))}px`;
                echo.style.top =`${y1+(dy*(e*0.08))}px`;
                document.body.appendChild(echo);
                echo.animate([{opacity:0.4-e*0.1},{opacity:0}],{duration:380,easing:'ease-out'}).onfinish=()=>echo.remove();
            },e*40);
        }
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
            soul.style.left=`${x2}px`; soul.style.top=`${y2}px`;
            soul.style.width='11px'; soul.style.height='15px';
        }));
        // Blue soul sparks along path
        const cnt=Math.min(10,4+Math.floor(level/5));
        for(let i=0;i<cnt;i++) setTimeout(()=>{
            const f=(i+1)/(cnt+1), sz=3+Math.random()*5;
            const sp=document.createElement('div');
            sp.style.cssText=`position:fixed;width:${sz}px;height:${sz*1.5}px;border-radius:50%;pointer-events:none;z-index:8887;`+
                `background:radial-gradient(circle,white,${pal.a} 40%,${pal.b});box-shadow:0 0 8px 2px ${pal.glow};`+
                `left:${x1+dx*f+(Math.random()-0.5)*10}px;top:${y1+dy*f+(Math.random()-0.5)*10}px;`+
                `transform:translate(-50%,-50%);`;
            document.body.appendChild(sp);
            sp.animate([{opacity:.9,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:'translate(-50%,-50%) scale(0.1)'}],
                {duration:300+Math.random()*160,easing:'ease-out'}).onfinish=()=>sp.remove();
        },i*26);
        setTimeout(()=>soul.remove(),340);
        doImpact(80,200,255);
        return;
    }

    // ══════════════════════════════════════════════════
    // SHADOW BLADE — vanish → shadow clones → triple slash
    // ══════════════════════════════════════════════════
    if(name==='shadowblade'){
        // Phase 1: spawn 3 purple shadow clones that dash toward gem
        const cloneCount = Math.min(3, 1 + Math.floor(level/10));
        for(let c=0;c<cloneCount;c++){
            setTimeout(()=>{
                const offX=(Math.random()-0.5)*30, offY=(Math.random()-0.5)*20;
                const clone=document.createElement('div');
                clone.style.cssText=`position:fixed;width:14px;height:20px;border-radius:3px;pointer-events:none;z-index:8888;`+
                    `background:linear-gradient(180deg,#4c1d95,#7c3aed);`+
                    `box-shadow:0 0 16px 6px rgba(139,92,246,.8);`+
                    `left:${x1+offX}px;top:${y1+offY}px;`+
                    `opacity:0.7;`+
                    `transition:left .22s cubic-bezier(.4,0,.2,1),top .22s cubic-bezier(.4,0,.2,1),opacity .22s;`;
                document.body.appendChild(clone);
                // leave shadow ghost at spawn
                const ghost=document.createElement('div');
                ghost.style.cssText=`position:fixed;width:14px;height:20px;border-radius:3px;pointer-events:none;z-index:8886;`+
                    `background:rgba(139,92,246,.25);left:${x1+offX}px;top:${y1+offY}px;`;
                document.body.appendChild(ghost);
                ghost.animate([{opacity:.4},{opacity:0}],{duration:300,easing:'ease-out'}).onfinish=()=>ghost.remove();

                requestAnimationFrame(()=>requestAnimationFrame(()=>{
                    clone.style.left=`${x2+offX*0.3}px`;
                    clone.style.top=`${y2+offY*0.3}px`;
                    clone.style.opacity='0';
                }));
                setTimeout(()=>clone.remove(),280);
            },c*60);
        }
        // Phase 2: Multi-slash lines radiating from gem
        for(let s=0;s<3;s++){
            setTimeout(()=>{
                const slashAngle=deg-30+s*30;
                const slash=document.createElement('div');
                slash.style.cssText=`position:fixed;left:${x2}px;top:${y2}px;width:0px;height:3px;`+
                    `background:linear-gradient(90deg,#a78bfa,#fff,transparent);border-radius:2px;`+
                    `transform-origin:left center;transform:rotate(${slashAngle}deg);`+
                    `box-shadow:0 0 12px rgba(167,139,250,.9);pointer-events:none;z-index:8889;`;
                document.body.appendChild(slash);
                slash.animate([
                    {width:'0px',opacity:1},
                    {width:'80px',opacity:0.9,offset:.3},
                    {width:'80px',opacity:0}
                ],{duration:220,easing:'ease-out'}).onfinish=()=>slash.remove();
                if(s===0) hitGemFlash(x2,y2,139,92,246,0.95);
            },100+s*70);
        }
        doImpact(139,92,246,80);
        return;
    }

    // ══════════════════════════════════════════════════
    // PRISM CORE — fractures into 7 rainbow beams
    // ══════════════════════════════════════════════════
    if(name==='prismcore'){
        const prismColors=[[255,50,100],[255,150,0],[255,230,0],[50,230,50],[30,160,255],[140,60,255],[255,60,220]];
        // Central orb shoots out
        const orb=document.createElement('div');
        orb.style.cssText=`position:fixed;width:16px;height:16px;border-radius:50%;pointer-events:none;z-index:8888;`+
            `background:radial-gradient(circle,#fff,#93c5fd 40%,#3b82f6);`+
            `box-shadow:0 0 24px 10px rgba(147,197,253,.9);`+
            `left:${x1}px;top:${y1}px;transform:translate(-50%,-50%);`+
            `transition:left .18s ease-in,top .18s ease-in;`;
        document.body.appendChild(orb);
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
            orb.style.left=`${x2}px`; orb.style.top=`${y2}px`;
        }));
        setTimeout(()=>{
            orb.remove();
            // Prism split — 7 beams fan out from gem
            prismColors.forEach(([r,g,b],i)=>{
                const spreadAngle=deg+160+(i*(360/7));
                const beam=document.createElement('div');
                beam.style.cssText=`position:fixed;left:${x2}px;top:${y2}px;width:0px;height:2px;`+
                    `background:linear-gradient(90deg,rgba(${r},${g},${b},1),transparent);border-radius:2px;`+
                    `transform-origin:left center;transform:rotate(${spreadAngle}deg);`+
                    `box-shadow:0 0 8px rgba(${r},${g},${b},.8);pointer-events:none;z-index:8889;`;
                document.body.appendChild(beam);
                beam.animate([
                    {width:'0px',opacity:1},
                    {width:'90px',opacity:.8,offset:.4},
                    {width:'90px',opacity:0}
                ],{duration:280,easing:'ease-out'}).onfinish=()=>beam.remove();
                // Fragment shard
                const shard=document.createElement('div');
                const sx=x2+Math.cos(spreadAngle*Math.PI/180)*60;
                const sy=y2+Math.sin(spreadAngle*Math.PI/180)*60;
                shard.style.cssText=`position:fixed;width:6px;height:6px;pointer-events:none;z-index:8888;`+
                    `background:rgba(${r},${g},${b},.9);transform:rotate(45deg) translate(-50%,-50%);`+
                    `left:${x2}px;top:${y2}px;box-shadow:0 0 6px rgba(${r},${g},${b},.8);`+
                    `transition:left .3s ease-out,top .3s ease-out,opacity .3s;`;
                document.body.appendChild(shard);
                requestAnimationFrame(()=>requestAnimationFrame(()=>{
                    shard.style.left=`${sx}px`; shard.style.top=`${sy}px`; shard.style.opacity='0';
                }));
                setTimeout(()=>shard.remove(),350);
            });
            hitGemFlash(x2,y2,147,197,253,1);
        },200);
        doImpact(80,180,255,200);
        return;
    }

    // ══════════════════════════════════════════════════
    // VOID LORD — black hole tendril pulls gem energy
    // ══════════════════════════════════════════════════
    if(name==='voidlord'){
        // Void portal at midpoint
        const mx=x1+dx*0.5, my=y1+dy*0.5;
        const portal=document.createElement('div');
        portal.style.cssText=`position:fixed;width:0px;height:0px;border-radius:50%;pointer-events:none;z-index:8887;`+
            `border:2px solid #ef4444;box-shadow:0 0 20px rgba(239,68,68,.5),inset 0 0 15px rgba(0,0,0,.9);`+
            `background:radial-gradient(circle,#000,rgba(50,0,0,.8));`+
            `left:${mx}px;top:${my}px;transform:translate(-50%,-50%);`+
            `transition:width .25s ease-out,height .25s ease-out;`;
        document.body.appendChild(portal);
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
            portal.style.width='50px'; portal.style.height='50px';
        }));
        // Void tendrils shoot out then retract toward gem
        const tendrilCount=Math.min(6,3+Math.floor(level/12));
        for(let t=0;t<tendrilCount;t++){
            setTimeout(()=>{
                const angle=deg+(t/tendrilCount)*360;
                const tentacle=document.createElement('div');
                tentacle.style.cssText=`position:fixed;left:${mx}px;top:${my}px;width:2px;height:0px;`+
                    `background:linear-gradient(to bottom,#ef4444,rgba(100,0,0,.3));`+
                    `transform-origin:top center;transform:rotate(${angle}deg) translateX(-50%);`+
                    `box-shadow:0 0 6px rgba(239,68,68,.6);pointer-events:none;z-index:8888;border-radius:2px;`+
                    `transition:height .2s ease-out;`;
                document.body.appendChild(tentacle);
                requestAnimationFrame(()=>requestAnimationFrame(()=>{ tentacle.style.height='35px'; }));
                // Retract and fire toward gem
                setTimeout(()=>{
                    tentacle.style.height='0px';
                    setTimeout(()=>tentacle.remove(),220);
                },300);
            },t*45);
        }
        // Main void bolt to gem
        setTimeout(()=>{
            portal.animate([{opacity:1,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:'translate(-50%,-50%) scale(0)'}],
                {duration:250}).onfinish=()=>portal.remove();
            const bolt=document.createElement('div');
            bolt.style.cssText=`position:fixed;left:${mx}px;top:${my-1}px;width:${len*0.5+4}px;height:4px;`+
                `transform-origin:0 50%;transform:rotate(${deg}deg) scaleX(0);pointer-events:none;z-index:8889;border-radius:4px;`+
                `background:linear-gradient(90deg,#ef4444,#7f1d1d,#000);`+
                `box-shadow:0 0 16px 4px rgba(239,68,68,.85);`;
            document.body.appendChild(bolt);
            bolt.animate([
                {transform:`rotate(${deg}deg) scaleX(0)`,opacity:0},
                {transform:`rotate(${deg}deg) scaleX(1)`,opacity:1,offset:.15},
                {transform:`rotate(${deg}deg) scaleX(1)`,opacity:0}
            ],{duration:360,easing:'ease-out'}).onfinish=()=>bolt.remove();
            hitGemFlash(x2,y2,239,68,68,1);
        },450);
        doImpact(200,20,20,560);
        return;
    }

    // ══════════════════════════════════════════════════
    // STORM WEAVER — zigzag lightning chain
    // ══════════════════════════════════════════════════
    if(name==='stormweaver'){
        // Build SVG lightning bolt that travels x1→x2
        function spawnLightning(sx,sy,ex,ey,color,width,delay){
            setTimeout(()=>{
                const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
                svg.style.cssText=`position:fixed;top:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:8888;overflow:visible;`;
                svg.setAttribute('width','100%'); svg.setAttribute('height','100%');
                const polyline=document.createElementNS('http://www.w3.org/2000/svg','polyline');
                const pts=[]; const segs=8; const jitter=18;
                for(let i=0;i<=segs;i++){
                    const t=i/segs;
                    pts.push(`${sx+(ex-sx)*t+(i>0&&i<segs?(Math.random()-.5)*jitter:0)},${sy+(ey-sy)*t+(i>0&&i<segs?(Math.random()-.5)*jitter:0)}`);
                }
                polyline.setAttribute('points',pts.join(' '));
                polyline.setAttribute('fill','none'); polyline.setAttribute('stroke',color);
                polyline.setAttribute('stroke-width',width); polyline.setAttribute('stroke-linecap','round');
                polyline.style.filter=`drop-shadow(0 0 6px ${color})`;
                svg.appendChild(polyline);
                // white core
                const core=polyline.cloneNode();core.setAttribute('stroke','#fff');core.setAttribute('stroke-width',width*0.4);svg.appendChild(core);
                document.body.appendChild(svg);
                svg.animate([{opacity:0},{opacity:1,offset:.05},{opacity:.8,offset:.4},{opacity:0}],{duration:280,easing:'ease-out'}).onfinish=()=>svg.remove();
            },delay);
        }
        const chainCount=Math.min(4,2+Math.floor(level/15));
        for(let c=0;c<chainCount;c++){
            spawnLightning(x1,y1,x2,y2,'#22d3ee',2.5,c*80);
            // Branch bolts
            setTimeout(()=>{
                const bx=x1+dx*0.4+(Math.random()-.5)*30, by=y1+dy*0.4+(Math.random()-.5)*30;
                spawnLightning(bx,by,bx+(Math.random()-.5)*50,by+30+Math.random()*20,'#67e8f9',1.5,0);
            },c*80+30);
        }
        // Thunderbolt from above
        setTimeout(()=>{
            spawnLightning(x2+(Math.random()-.5)*20,-20,x2,y2,'#fff',4,0);
            hitGemFlash(x2,y2,34,211,238,1);
            // Shockwave ring
            const ring=document.createElement('div');
            ring.style.cssText=`position:fixed;left:${x2}px;top:${y2}px;width:8px;height:8px;border-radius:50%;pointer-events:none;z-index:8887;`+
                `border:3px solid rgba(34,211,238,.9);box-shadow:0 0 20px rgba(34,211,238,.6);transform:translate(-50%,-50%)`;
            document.body.appendChild(ring);
            ring.animate([
                {transform:'translate(-50%,-50%) scale(0)',opacity:1},
                {transform:'translate(-50%,-50%) scale(10)',opacity:0}
            ],{duration:400,easing:'ease-out'}).onfinish=()=>ring.remove();
        },chainCount*80+60);
        doImpact(34,211,238,chainCount*80+100);
        return;
    }

    // ══════════════════════════════════════════════════
    // CELESTIAL CORE — golden star descends from above
    // ══════════════════════════════════════════════════
    if(name==='celestialcore'){
        const starCount=Math.min(5,2+Math.floor(level/12));
        const goldColors=['#fbbf24','#fde68a','#f59e0b','#fef3c7','#fffbeb'];
        // Stars rain from above
        for(let s=0;s<starCount;s++){
            setTimeout(()=>{
                const sx=x2+(Math.random()-.5)*60;
                const star=document.createElement('div');
                star.style.cssText=`position:fixed;width:12px;height:12px;pointer-events:none;z-index:8889;`+
                    `background:${goldColors[s%5]};`+
                    `clip-path:polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);`+
                    `box-shadow:0 0 14px 5px rgba(251,191,36,.9);`+
                    `left:${sx}px;top:-20px;transform:translate(-50%,-50%) rotate(0deg);`+
                    `transition:top .4s cubic-bezier(.4,0,.2,1),left .4s ease;`;
                document.body.appendChild(star);
                // Trail
                const trail=document.createElement('div');
                trail.style.cssText=`position:fixed;width:2px;height:0px;background:linear-gradient(to bottom,rgba(251,191,36,.6),transparent);`+
                    `left:${sx}px;top:-20px;pointer-events:none;z-index:8887;transition:height .4s,top .4s,opacity .4s;`;
                document.body.appendChild(trail);
                requestAnimationFrame(()=>requestAnimationFrame(()=>{
                    star.style.top=`${y2+(Math.random()-.5)*20}px`; star.style.left=`${x2+(Math.random()-.5)*30}px`;
                    trail.style.height='40px'; trail.style.top=`${y2-60}px`; trail.style.opacity='0';
                }));
                star.animate([{transform:'translate(-50%,-50%) rotate(0deg)'},{transform:'translate(-50%,-50%) rotate(360deg)'}],
                    {duration:400,easing:'linear'});
                setTimeout(()=>{
                    // Impact sparkles
                    for(let p=0;p<5;p++){
                        const sp=document.createElement('div');
                        const ang=Math.random()*360;
                        sp.style.cssText=`position:fixed;width:4px;height:4px;border-radius:50%;pointer-events:none;z-index:8888;`+
                            `background:#fde68a;box-shadow:0 0 8px #fbbf24;left:${x2}px;top:${y2}px;transform:translate(-50%,-50%);`;
                        document.body.appendChild(sp);
                        sp.animate([
                            {transform:'translate(-50%,-50%) translate(0,0)',opacity:1},
                            {transform:`translate(-50%,-50%) translate(${Math.cos(ang*Math.PI/180)*25}px,${Math.sin(ang*Math.PI/180)*25}px)`,opacity:0}
                        ],{duration:300,easing:'ease-out'}).onfinish=()=>sp.remove();
                    }
                    star.remove(); trail.remove();
                },420);
                if(s===starCount-1){
                    setTimeout(()=>hitGemFlash(x2,y2,251,191,36,1),420);
                }
            },s*90);
        }
        // Holy nova rings
        setTimeout(()=>{
            for(let r=0;r<3;r++){
                setTimeout(()=>{
                    const ring=document.createElement('div');
                    ring.style.cssText=`position:fixed;left:${x2}px;top:${y2}px;width:10px;height:10px;border-radius:50%;pointer-events:none;z-index:8887;`+
                        `border:2px solid rgba(251,191,36,${0.8-r*0.2});box-shadow:0 0 12px rgba(251,191,36,.4);transform:translate(-50%,-50%);`;
                    document.body.appendChild(ring);
                    ring.animate([
                        {transform:'translate(-50%,-50%) scale(0)',opacity:.9},
                        {transform:`translate(-50%,-50%) scale(${8+r*3})`,opacity:0}
                    ],{duration:450,easing:'ease-out'}).onfinish=()=>ring.remove();
                },r*80);
            }
        },starCount*90+300);
        doImpact(251,191,36,starCount*90+350);
        return;
    }

    // ══════════════════════════════════════════════════
    // OMNI SHARD — 6-color shards orbit then converge
    // ══════════════════════════════════════════════════
    if(name==='omnishard'){
        const omniCols=[[244,114,182],[167,139,250],[96,165,250],[52,211,153],[251,191,36],[248,113,113]];
        const shardEls=[];
        const centerX=x1, centerY=y1;
        // Spawn orbiting shards
        for(let i=0;i<6;i++){
            const [r,g,b]=omniCols[i];
            const shard=document.createElement('div');
            shard.style.cssText=`position:fixed;width:9px;height:9px;pointer-events:none;z-index:8889;`+
                `background:rgba(${r},${g},${b},.95);transform:rotate(45deg) translate(-50%,-50%);border-radius:2px;`+
                `box-shadow:0 0 12px rgba(${r},${g},${b},.9);left:${centerX}px;top:${centerY}px;`;
            document.body.appendChild(shard);
            shardEls.push({el:shard,angle:(i/6)*Math.PI*2,col:[r,g,b]});
        }
        // Orbit animation
        let frame=0; const totalFrames=24; let radius=55; const speed=0.22;
        const orbitLoop=()=>{
            frame++;
            const t=frame/totalFrames;
            radius=55*(1-t*0.7); // spiral inward
            shardEls.forEach((s,i)=>{
                s.angle+=speed*(1+t*2);
                s.el.style.left=`${centerX+Math.cos(s.angle)*radius}px`;
                s.el.style.top =`${centerY+Math.sin(s.angle)*radius*0.6}px`;
                s.el.style.transform=`rotate(${frame*15+i*60}deg) translate(-50%,-50%)`;
            });
            if(frame<totalFrames) requestAnimationFrame(orbitLoop);
            else {
                // Converge: all shards fly to gem
                shardEls.forEach((s,i)=>{
                    s.el.style.transition=`left .18s ease-in,top .18s ease-in,opacity .18s`;
                    s.el.style.left=`${x2}px`; s.el.style.top=`${y2}px`; s.el.style.opacity='0';
                    setTimeout(()=>s.el.remove(),220);
                });
                // Reality-break: all 6 color beams fan out from gem
                setTimeout(()=>{
                    omniCols.forEach(([r,g,b],i)=>{
                        const spreadAngle=i*(360/6)+deg;
                        const beam=document.createElement('div');
                        beam.style.cssText=`position:fixed;left:${x2}px;top:${y2}px;width:0px;height:3px;`+
                            `background:linear-gradient(90deg,rgba(${r},${g},${b},1),transparent);`+
                            `transform-origin:left center;transform:rotate(${spreadAngle}deg);`+
                            `box-shadow:0 0 10px rgba(${r},${g},${b},.8);pointer-events:none;z-index:8889;border-radius:2px;`;
                        document.body.appendChild(beam);
                        beam.animate([
                            {width:'0px',opacity:1},
                            {width:'100px',opacity:.8,offset:.35},
                            {width:'100px',opacity:0}
                        ],{duration:320,easing:'ease-out'}).onfinish=()=>beam.remove();
                    });
                    // Multi-ring explosion
                    for(let ring=0;ring<3;ring++){
                        const rd=document.createElement('div');
                        const [r,g,b]=omniCols[ring*2];
                        rd.style.cssText=`position:fixed;left:${x2}px;top:${y2}px;width:10px;height:10px;`+
                            `border-radius:50%;border:2px solid rgba(${r},${g},${b},.9);pointer-events:none;z-index:8887;`+
                            `box-shadow:0 0 12px rgba(${r},${g},${b},.5);transform:translate(-50%,-50%);`;
                        document.body.appendChild(rd);
                        rd.animate([
                            {transform:'translate(-50%,-50%) scale(0)',opacity:1},
                            {transform:`translate(-50%,-50%) scale(${9+ring*3})`,opacity:0}
                        ],{duration:500,easing:'ease-out'}).onfinish=()=>rd.remove();
                    }
                    hitGemFlash(x2,y2,255,255,255,1);
                    doImpact(200,200,255,0);
                },220);
            }
        };
        requestAnimationFrame(orbitLoop);
        return;
    }

    // ══════════════════════════════════════════════════
    // FALLBACK — coloured beam for any other upgrade
    // ══════════════════════════════════════════════════
    const themes={clicker:{r:255,g:160,b:60},glitch:{r:0,g:255,b:180},crazy:{r:255,g:80,b:220},kityee:{r:80,g:200,b:255}};
    const t=themes[name]||themes.clicker;
    const thick=Math.min(8,3+Math.floor(level/15));
    const beam=document.createElement('div');
    beam.style.cssText=`position:fixed;left:${x1}px;top:${y1-thick/2}px;width:${Math.ceil(len)}px;height:${thick}px;`+
        `transform-origin:0 50%;transform:rotate(${deg}deg) scaleX(0);pointer-events:none;z-index:8888;border-radius:${thick}px;`+
        `background:linear-gradient(90deg,transparent,rgba(${t.r},${t.g},${t.b},.9) 30%,rgba(255,255,255,.98) 50%,rgba(${t.r},${t.g},${t.b},.9) 70%,transparent);`+
        `box-shadow:0 0 ${thick*3}px ${thick+2}px rgba(${t.r},${t.g},${t.b},.75);`;
    document.body.appendChild(beam);
    beam.animate([
        {transform:`rotate(${deg}deg) scaleX(0)`,opacity:0},
        {transform:`rotate(${deg}deg) scaleX(1.05)`,opacity:1,offset:.12},
        {transform:`rotate(${deg}deg) scaleX(1)`,opacity:0}
    ],{duration:340,easing:'ease-out'}).onfinish=()=>beam.remove();
    doImpact(t.r,t.g,t.b);
}

// Artifact cost: flat within each 5-level tier, big jump between tiers
// tier = floor(level / 5), cost = baseCost * costMultiplier^tier * (tier+1)
function _artifactNextCost(artDef, currentLevel){
    const base = Number(artDef.cost || 1);
    const mult = Number(artDef.costMultiplier || 2);
    const tier = Math.floor(currentLevel / 5);
    return Math.max(1, Math.round(base * Math.pow(mult, tier) * (tier + 1)));
}

function buyArtifact(artifactId){
    const list = defaultArtifactValues.concat((typeof extraArtifactValues !== 'undefined' && Array.isArray(extraArtifactValues)) ? extraArtifactValues :[]);
    const artDef = list.find(a => a.id === artifactId || a.title === artifactId);
    if(!artDef) return;

    // Read purchase multiplier (same button as upgrades)
    let qty = (typeof window._getPurchaseMult === 'function') ? window._getPurchaseMult() : 1;
    if(qty === 'max') qty = 999;

    const baseCost = Number(artDef.cost || 0);
    const costMult = Number(artDef.costMultiplier || 2);
    const card = document.getElementById(`${artifactId}-upgrade`);

    let bought = 0;
    for(let q = 0; q < qty; q++){
        const lvl = parseInt(purchasedArtifactsLevels[artifactId] || 0, 10);
        const nextCost = _artifactNextCost(artDef, lvl);

        const relicText = (relic && relic.textContent) ? relic.textContent : (relic && relic.innerHTML) || '0';
        const currentRelic = _parseFormattedNum(relicText);

        if(currentRelic < nextCost){ break; }

        relic.innerHTML = formatNum(Math.max(0, currentRelic - nextCost));
        purchasedArtifactsLevels[artifactId] = lvl + 1;
        bought++;

        if(card){
            const lvlEl = card.querySelector(`.${artifactId}-level`);
            if(lvlEl) lvlEl.innerHTML = lvl + 1;
            const nextCostForDisplay = _artifactNextCost(artDef, lvl + 1);
            const costEl = card.querySelector(`.${artifactId}-cost`);
            if(costEl) costEl.innerHTML = formatNum(nextCostForDisplay);
        }
    }

    if(bought === 0){
        try{
            const costEl = card ? card.querySelector(`.${artifactId}-cost`) : null;
            showCantAffordFeedback(card, { costEl, message: 'Not enough Relics' });
        }catch(e){}
        const old = relic.style.opacity;
        relic.style.opacity = '0.5';
        setTimeout(() => { relic.style.opacity = old; }, 300);
        return;
    }
    recomputeArtifactMultiplierAndApply();

    const upgradeSound = new Audio('./assets/audio/upgrade.mp3');
    upgradeSound.volume = 0.05;
    upgradeSound.play();

    try{ playArtifactPurchaseAnim(card, artifactId); }catch(e){}

    // ── Artifact Rarity — roll on first purchase ──────────────────────────
    let rarityKey;
    if (window._stRarityBoost) {
        // Increase chance of higher rarity by reducing common chance
        const r = Math.random();
        if (r < 0.02) rarityKey = 'LEGENDARY';
        else if (r < 0.08) rarityKey = 'EPIC';
        else if (r < 0.20) rarityKey = 'RARE';
        else if (r < 0.45) rarityKey = 'UNCOMMON';
        else rarityKey = 'COMMON';
    } else {
        // Use original _rollRarity()
        rarityKey = _rollRarity();
    }
    // ── Update artifact aura rings on gem ─────────────────────────────────
    setTimeout(()=>{ try{ _updateArtifactAura(); }catch(e){} }, 150);
    try{ _checkArtifactAchievement(); }catch(e){}
}

function recomputeArtifactMultiplierAndApply(){
    let gpcTotal = 1;
    let gpsTotal = 1;
    artifactCritBonus = 0;
    const list = defaultArtifactValues.concat((typeof extraArtifactValues !== 'undefined' && Array.isArray(extraArtifactValues)) ? extraArtifactValues :[]);
    const patches = window._artPatches || {};

    // First, compute base artifact multipliers
    list.forEach(a => {
        const lvl = parseInt(purchasedArtifactsLevels[a.id] || 0, 10) || 0;
        if(lvl <= 0) return;

        // GPC multiplier
        const gpcAdd = parseFloat(a.perLevelMultiplierAdd || 0);
        const _rar = (typeof _getArtifactRarityBonus !== "undefined") ? _getArtifactRarityBonus(a.id) : 1;
        gpcTotal *= (1 + gpcAdd * _rar * lvl);

        // GPS multiplier
        const p = patches[a.id];
        const gpsAdd = (p && p.gpsMultAdd !== undefined) ? parseFloat(p.gpsMultAdd) : gpcAdd * 0.4;
        gpsTotal *= (1 + gpsAdd * _rar * lvl);

        // Crit chance from artifacts
        const critPer = parseFloat(a.critChancePerLevel || 0) || 0;
        if(critPer > 0) artifactCritBonus += critPer * lvl;
    });

    // Apply skill tree: Artifact Affinity
    if (window._stArtifactEff) {
        gpcTotal *= window._stArtifactEff;
        gpsTotal *= window._stArtifactEff;
    }

    // Apply skill tree: Eternal Legacy (square the multipliers)
    if (window._stEternalLegacy) {
        gpcTotal = Math.pow(gpcTotal, 2);
        gpsTotal = Math.pow(gpsTotal, 2);
    }

    artifactMultiplier = gpcTotal;
    const artifactGpsMult = gpsTotal;

    // Apply skill tree: Ancient Catalyst (extra GPS from artifacts)
    if (window._stAncientCatalyst) {
        // For each artifact level, add +0.2% GPS per level
        let extraGps = 0;
        list.forEach(a => {
            const lvl = parseInt(purchasedArtifactsLevels[a.id] || 0, 10) || 0;
            if(lvl > 0) extraGps += lvl * 0.002;
        });
        gpsTotal += extraGps;
    }

    // Apply skill tree: Soul Bound (extra crit chance from artifacts)
    if (window._stSoulBound) {
        let extraCrit = 0;
        list.forEach(a => {
            const lvl = parseInt(purchasedArtifactsLevels[a.id] || 0, 10) || 0;
            if(lvl > 0) extraCrit += lvl * 0.005;
        });
        artifactCritBonus += extraCrit;
    }

    critChance = (artifactCritBonus || 0) + (skillCritBonus || 0) + (window._stCritBonus || 0);
    updateCritDisplay();

    // Echo multipliers and prestige bonuses (keep your existing code)
    let echoFactor = 1;
    if (window._echoGlobalMult) echoFactor *= window._echoGlobalMult;
    if (window._echoGrowthMult) echoFactor *= window._echoGrowthMult;
    if (window._echoArtifactEff) echoFactor *= window._echoArtifactEff;

    const _evGpc = (window._eventGpcMult||1) * (window._eventGlobalMult||1) * (window._stClickMult||1);
    const _evGps = (window._eventGpsMult||1) * (window._eventGlobalMult||1) * (window._stGpsMult||1);
    const _echoB = 1 + ((window._stEchoBonus||0) * (typeof prestigeCount!=='undefined'?prestigeCount:0));
    gpc = baseGpc * gpcTotal * _evGpc * _echoB * echoFactor;
    gps = baseGps * artifactGpsMult * _evGps * _echoB * echoFactor;

    // Apply skill tree: Legacy of Power
    if (window._stLegacyPower && prestigeCount > 0) {
        const legacyMult = 1 + (Math.floor(prestigeCount / 10) * 0.2);
        gpc *= legacyMult;
        gps *= legacyMult;
    }

    // Apply skill tree: Omnipresence (clicks get extra GPS)
    if (window._stOmnipresence) {
        window._stOmnipresenceActive = true;
        // This will be used in incrementGem
    } else {
        window._stOmnipresenceActive = false;
    }

    window._artifactGpsMult = artifactGpsMult;
    updateStatsDisplay();
    refreshArtifactStatusUI();
}

function updateStatsDisplay(){
    const mgpc = Math.round(baseGpc);
    const mgps = Math.round(baseGps);
    const gpcMult = artifactMultiplier;
    const gpsMult = window._artifactGpsMult || 1;
    const fmtMult = (m) => m >= 1000 ? formatNum(m) : m.toFixed(2);
    gpcText.innerHTML = `${formatNum(mgpc)} <span style="opacity:.6;font-size:12px">(x${fmtMult(gpcMult)})</span>`;
    gpsText.innerHTML = `${formatNum(mgps)} <span style="opacity:.6;font-size:12px">(x${fmtMult(gpsMult)})</span>`;
    // Prestige counter
    const prestEl = document.getElementById('prestige-count-stat');
    if(prestEl) prestEl.textContent = formatNum(prestigeCount);
    // Prestige threshold + progress bar
    const threshold = _prestigeThreshold(prestigeCount);
    const threshEl = document.getElementById('prestige-threshold');
    if(threshEl) threshEl.textContent = formatNum(threshold);
    const prestigeProg = document.getElementById('prestige-progress');
    if(prestigeProg){
        const pct = Math.min(1, parseGem / threshold);
        prestigeProg.style.width = (pct * 100) + '%';
        prestigeProg.style.background = pct >= 1
            ? 'linear-gradient(90deg,#fbbf24,#f59e0b)'
            : 'linear-gradient(90deg,#7c3aed,#c084fc)';
    }
    // Upgrade cap — show current and what next prestige unlocks
    const currentCap = 20 + prestigeCount * 10;
    const capEl = document.getElementById('upgrade-cap-stat');
    if(capEl) capEl.textContent = `Lv${currentCap} → Lv${currentCap + 10} after ✦`;
    // Prestige button glow + auto-prestige
    const prestigeArea = document.getElementById('prestige-area');
    if(prestigeButton){
        if(parseGem >= threshold){
            prestigeButton.classList.add('prestige-ready');
            if(prestigeArea) prestigeArea.style.display = 'flex';
            // Auto-prestige: skip confirmation, use debounce flag
            if(window._autoPrestigeEnabled && !_gamePaused && _gameStarted && !prestigeLocked){
                prestigeLocked = true;
                setTimeout(()=>{ prestigeLocked = false; }, 3500);
                playPrestigeAnim(_doPrestige);
            }
        } else {
            prestigeButton.style.display = '';
            prestigeButton.classList.remove('prestige-ready');
            if(prestigeArea) prestigeArea.style.display = 'none';
        }
    }
}


function refreshArtifactStatusUI(){
    const container = document.getElementById('artifact-status');
    const emptyMsg   = document.getElementById('abp-empty');
    const countBadge = document.getElementById('abp-count');
    if(!container) return;

    const list = defaultArtifactValues.concat(
        (typeof extraArtifactValues !== 'undefined' && Array.isArray(extraArtifactValues)) ? extraArtifactValues : []
    );
    let count = 0;

    list.forEach((a, idx) => {
        const lvl = parseInt(purchasedArtifactsLevels[a.id] || 0, 10) || 0;
        if(lvl <= 0){
            // Remove chip if it exists (artifact was reset)
            const old = container.querySelector(`[data-art-id="${a.id}"]`);
            if(old) old.remove();
            return;
        }
        count++;
        const perAdd   = parseFloat(a.perLevelMultiplierAdd || 0);
        const critPer  = parseFloat(a.critChancePerLevel || 0);
        const mult     = 1 + perAdd * lvl;
        const critBonus = critPer * lvl * 100;

        // Update existing chip OR create new one
        let chip = container.querySelector(`[data-art-id="${a.id}"]`);
        if(!chip){
            chip = document.createElement('div');
            chip.className = 'artifact-chip';
            chip.dataset.artId = a.id;
            chip.style.animationDelay = `${idx * 55}ms`;
            chip.innerHTML =
                `<img src="${a.image}" alt="" draggable="false">`+
                `<div class="chip-info">`+
                    `<div class="chip-name">${a.title || a.id}</div>`+
                    `<div class="chip-stats">`+
                        `<span class="ac-lv">Lv${lvl}</span>`+
                        `<span class="ac-mult">×${mult.toFixed(2)}</span>`+
                    `</div>`+
                `</div>`+
                `<div class="chip-tooltip">`+
                    `<div class="ct-title">${a.title || a.id}</div>`+
                    `<div class="ct-row"><span>Level</span><span class="ct-lvl">${lvl}</span></div>`+
                    `<div class="ct-row"><span>Multiplier</span><span class="ct-mult">×${mult.toFixed(3)}</span></div>`+
                    (critBonus > 0 ? `<div class="ct-row"><span>Crit Bonus</span><span class="ct-crit">+${critBonus.toFixed(1)}%</span></div>` : '')+
                    (a.description ? `<div class="ct-desc">${a.description}</div>` : '')+
                `</div>`;
            container.appendChild(chip);
        } else {
            // Just update the numbers, no re-render
            const lvlEl  = chip.querySelector('.ac-lv');
            const multEl = chip.querySelector('.ac-mult');
            const ctLvl  = chip.querySelector('.ct-lvl');
            const ctMult = chip.querySelector('.ct-mult');
            const ctCrit = chip.querySelector('.ct-crit');
            if(lvlEl)  lvlEl.textContent  = `Lv${lvl}`;
            if(multEl) multEl.textContent = `×${mult.toFixed(2)}`;
            if(ctLvl)  ctLvl.textContent  = lvl;
            if(ctMult) ctMult.textContent = `×${mult.toFixed(3)}`;
            if(ctCrit) ctCrit.textContent = `+${critBonus.toFixed(1)}%`;
        }
    });

    if(emptyMsg)   emptyMsg.style.display  = count > 0 ? 'none' : '';
    if(countBadge) countBadge.textContent  = count;
}

const _wasUnlocked = {};  // { [id]: true } — tracks cards that have already shown unlock toast

function _fireUnlockToast(title, id){
    if(_wasUnlocked[id]) return;
    _wasUnlocked[id] = true;
    try{ showToast({text:`🔓 ${title} unlocked!`, type:'success', duration:2400}); }catch(e){}
}
// (i.e. when its level-requirement was first met). Prestige requirement
// counts FROM that moment, not from game start.
const _upgradeRevealedAt = {};  // { [id]: prestigeCount }

function updateUpgradeLocks(){
    try{
        const defs = defaultUpgradeValues || [];
        let lastVisibleIdx = -1;

        // ── Pass 1: determine visibility state for each upgrade ──────────
        let _prevFullyUnlocked = true; // first upgrade has no predecessor
        const states = defs.map((def, i) => {
            if(!def) return { visible: false, locked: false, ghost: false };
            const card = document.getElementById(`${def.id}-upgrade`);
            if(!card) return { visible: false, locked: false, ghost: false };

            // Level requirement check — predecessor must itself be unlocked first
            let levelMet = true;
            if(def.requires){
                const reqEl = document.querySelector(`.${def.requires.name}-level`);
                const reqLevel = reqEl ? parseInt(reqEl.textContent || reqEl.innerText || '0', 10) : 0;
                levelMet = reqLevel >= (def.requires.level || 0);
                // Also require predecessor in sequence to be fully unlocked (tracked below)
                if(levelMet && !_prevFullyUnlocked) levelMet = false;
            }

            // Record when this upgrade was first revealed
            if(levelMet && _upgradeRevealedAt[def.id] === undefined){
                _upgradeRevealedAt[def.id] = prestigeCount;
            }
            // If level req is no longer met (after prestige reset), keep old reveal time
            const wasRevealed = _upgradeRevealedAt[def.id] !== undefined;

            // Relative prestige check — counted from when this upgrade was revealed
            let prestigeMet = true;
            if(wasRevealed && (def.requiresPrestige || 0) > 0){
                const prestigeAtReveal = _upgradeRevealedAt[def.id];
                const prestigesSinceReveal = prestigeCount - prestigeAtReveal;
                prestigeMet = prestigesSinceReveal >= (def.requiresPrestige || 0);
            } else if(!wasRevealed && (def.requiresPrestige || 0) > 0){
                prestigeMet = false;
            }

            const fullyUnlocked = levelMet && prestigeMet;
            const revealed = wasRevealed || (i === 0);  // first is always revealed

            _prevFullyUnlocked = fullyUnlocked;
            return { def, card, fullyUnlocked, revealed, levelMet, prestigeMet, wasRevealed };
        });

        // ── Pass 2: find last fully unlocked index ───────────────────────
        let lastUnlockedIdx = -1;
        states.forEach((s, i) => { if(s.fullyUnlocked) lastUnlockedIdx = i; });

        // ── Pass 3: apply visibility + lock states ───────────────────────
        states.forEach((s, i) => {
            if(!s.def || !s.card) return;
            const { def, card, fullyUnlocked, revealed, levelMet, prestigeMet } = s;

            // Show: all fully unlocked + ONE preview card after them (always)
            const isNextPreview = (i === lastUnlockedIdx + 1);
            const shouldShow = fullyUnlocked || isNextPreview;

            if(!shouldShow){
                card.style.display = 'none';
                return;
            }
            card.style.display = 'flex';

            if(fullyUnlocked){
                // Remove all lock styling
                card.classList.remove('locked', 'upgrade-ghost', 'upgrade-mystery');
                card.style.filter = '';
                card.style.opacity = '';
                card.style.pointerEvents = '';
                const badge = card.querySelector('.upgrade-locked-badge');
                if(badge){
                    badge.remove();
                    try{
                        const burst = document.createElement('div');
                        burst.className = 'unlock-burst';
                        card.appendChild(burst);
                        setTimeout(()=>{ try{ burst.remove(); }catch(e){} }, 900);
                    }catch(e){}
                    try{ const s2=new Audio('./assets/audio/upgrade.mp3'); s2.volume=0.06; s2.play(); }catch(e){}
                    _fireUnlockToast(def.title||def.id, def.id);
                }
            } else {
                // Preview card — blurred ghost or full mystery box
                card.style.pointerEvents = 'none';

                if(revealed){
                    // Level requirement met but prestige-gated: show blurred real card
                    card.classList.add('locked', 'upgrade-ghost');
                    card.classList.remove('upgrade-mystery');
                    let badge = card.querySelector('.upgrade-locked-badge');
                    if(!badge){ badge = document.createElement('div'); badge.className='upgrade-locked-badge'; card.appendChild(badge); }
                    if(!prestigeMet && def.requiresPrestige){
                        const prestigeAtReveal = _upgradeRevealedAt[def.id] ?? prestigeCount;
                        const needed = (def.requiresPrestige||0) - (prestigeCount - prestigeAtReveal);
                        badge.innerText = `✦ Prestige ${needed}x more to unlock`;
                    } else if(!levelMet && def.requires){
                        const reqEl = document.querySelector(`.${def.requires.name}-level`);
                        const cur = reqEl ? parseInt(reqEl.textContent||'0',10) : 0;
                        badge.innerText = `🔒 ${def.requires.name} Lv${cur}/${def.requires.level}`;
                    }
                } else {
                    // Not yet revealed: full mystery box — hide all content, show ???
                    card.classList.add('locked', 'upgrade-mystery');
                    card.classList.remove('upgrade-ghost');
                    let badge = card.querySelector('.upgrade-locked-badge');
                    if(!badge){ badge = document.createElement('div'); badge.className='upgrade-locked-badge'; card.appendChild(badge); }
                    if(def.requires){
                        const reqEl = document.querySelector(`.${def.requires.name}-level`);
                        const cur = reqEl ? parseInt(reqEl.textContent||'0',10) : 0;
                        badge.innerText = `🔒 ${def.requires.name} Lv${cur}/${def.requires.level}`;
                    } else {
                        badge.innerText = '🔒 ???';
                    }
                }
            }
        });
    }catch(e){ console.warn('updateUpgradeLocks error:', e); }
}

// ── Shared reveal-at tracker for skills & artifacts ─────────────────────────
const _skillRevealedAt    = {};
const _artifactRevealedAt = {};

function _applySequentialLocks(defs, revealedAt, cardIdFn, freeCount, tabType){
    const free = freeCount !== undefined ? freeCount : 2;
    try{
        let lastUnlockedIdx = -1;
        const states = defs.map((def, i) => {
            if(!def) return {};
            const card = document.getElementById(cardIdFn(def));
            if(!card) return {};

            // First `free` entries are always unlocked
            if(i < free){
                if(revealedAt[def.id] === undefined) revealedAt[def.id] = 0;
                lastUnlockedIdx = i;
                return { def, card, fullyUnlocked: true, wasRevealed: true, prestigeMet: true };
            }

            // For entries beyond free: prestige requirement is relative to when revealed
            const reqP = def.requiresPrestige || 0;

            // Mark revealed when predecessor was unlocked (i.e. lastUnlockedIdx >= i-1)
            const predUnlocked = lastUnlockedIdx >= i - 1;
            if(predUnlocked && revealedAt[def.id] === undefined){
                revealedAt[def.id] = prestigeCount;
            }
            const wasRevealed = revealedAt[def.id] !== undefined;

            let prestigeMet = false;
            if(wasRevealed){
                if(reqP <= 0){
                    prestigeMet = true;
                } else {
                    prestigeMet = (prestigeCount - revealedAt[def.id]) >= reqP;
                }
            }

            const fullyUnlocked = prestigeMet;
            if(fullyUnlocked) lastUnlockedIdx = i;
            return { def, card, fullyUnlocked, wasRevealed, prestigeMet };
        });

        states.forEach((s, i) => {
            if(!s.def || !s.card) return;
            const { def, card, fullyUnlocked, wasRevealed } = s;
            const isNextPreview = (i === lastUnlockedIdx + 1);
            const shouldShow = fullyUnlocked || isNextPreview;

            if(!shouldShow){
                card.style.display = 'none'; return;
            }
            // Respect current right panel tab - don't show wrong type
            const _cardInRightPanel = card.closest('#upgrades-container');
            if(_cardInRightPanel){
                const isSkill = card.classList.contains('type-skill');
                const isArt   = card.classList.contains('type-artifact');
                if(isSkill && _rightPanelTab !== 'skills'){ card.style.display='none'; return; }
                if(isArt   && _rightPanelTab !== 'artifacts'){ card.style.display='none'; return; }
            }
            card.style.display = 'flex';

            if(fullyUnlocked){
                card.classList.remove('locked','upgrade-ghost','upgrade-mystery');
                card.style.filter=''; card.style.opacity=''; card.style.pointerEvents='';
                const badge = card.querySelector('.upgrade-locked-badge');
                if(badge){ badge.remove();
                    if(i >= free){
                        _fireUnlockToast(def.title||def.id, def.id);
                    }
                }
            } else {
                card.style.pointerEvents = 'none';
                if(wasRevealed){
                    card.classList.add('locked','upgrade-ghost');
                    card.classList.remove('upgrade-mystery');
                } else {
                    card.classList.add('locked','upgrade-mystery');
                    card.classList.remove('upgrade-ghost');
                }
                let badge = card.querySelector('.upgrade-locked-badge');
                if(!badge){ badge = document.createElement('div'); badge.className='upgrade-locked-badge'; card.appendChild(badge); }
                const reqP = def.requiresPrestige || 0;
                if(reqP > 0 && wasRevealed){
                    const base = revealedAt[def.id] ?? prestigeCount;
                    const need = reqP - (prestigeCount - base);
                    badge.innerText = `✦ Prestige ${Math.max(1,need)}x more to unlock`;
                } else if(reqP > 0){
                    badge.innerText = `✦ Prestige ${reqP}x to unlock`;
                } else {
                    badge.innerText = '🔒 ???';
                }
            }
        });
    }catch(e){ console.warn('_applySequentialLocks error:',e); }
}

function updateSkillLocks(){
    try{
        try{ _migrateCardsToRightPanel(); }catch(e){}
        // Staggered prestige gates: skill 3=P5, 4=P10, 5=P15...
        const skillPrestigeGates = [0,0,5,10,15,20,25];
        skills.forEach((s, i) => {
            const reqP = skillPrestigeGates[i] !== undefined ? skillPrestigeGates[i] : (i * 5);
            if(i < 2) delete s.requiresPrestige;
            else s.requiresPrestige = reqP;
        });
        _applySequentialLocks(skills, _skillRevealedAt, def => `${def.id}-upgrade`, 2, 'skill');
        // Re-apply current tab visibility so artifacts don't bleed into skills panel
        _reapplyTabFilter();
    }catch(e){ console.warn('updateSkillLocks error:',e); }
}

function updateArtifactLocks(){
    try{
        try{ _migrateCardsToRightPanel(); }catch(e){}
        const allArts = defaultArtifactValues.concat(
            typeof extraArtifactValues !== 'undefined' ? extraArtifactValues : []
        );
        // Staggered artifact prestige gates: art 3=P3, 4=P8, 5=P15, 6=P25
        const artPrestigeGates = [0,0,3,8,15,25];
        allArts.forEach((a, i) => {
            const reqP = artPrestigeGates[i] !== undefined ? artPrestigeGates[i] : (i * 5);
            if(i < 2) delete a.requiresPrestige;
            else a.requiresPrestige = reqP;
        });
        _applySequentialLocks(allArts, _artifactRevealedAt, def => `${def.id}-upgrade`, 2, 'artifact');
        // Re-apply current tab visibility
        _reapplyTabFilter();
    }catch(e){ console.warn('updateArtifactLocks error:',e); }
}

// Re-apply tab visibility after any lock update
function _reapplyTabFilter(){
    // Nothing to do - rp-skills/rp-artifacts visibility is toggled by showRightPanel
    // Lock functions only affect cards within their own panel
}


function newGame(){
    // Clear all game-specific localStorage keys for a true fresh start
    ['clicker','glitch','crazy','kityee','voidrift','starflare','soulfire',
     'baseGpc','baseGps','gem','prestigeCount','upgradeRevealedAt','skillRevealedAt',
     'artifactRevealedAt','purchasedArtifactsLevels',
     '_stUnlocked','_artRarities','_achDone','_relicCount',
     '_totalClicks','_totalGems','_skillUses','_artBuys','_superCrits',
     'prestigeEchoes', 'echoUpgrades'   // <-- add these keys
    ].forEach(k => localStorage.removeItem(k));

    // Reset in-memory state
    _skillTreeUnlocked.clear();
    _achievementsDone.clear();
    Object.keys(_artifactRarities).forEach(k => delete _artifactRarities[k]);
    window._stClickMult = 1; window._stGpsMult = 1; window._stCritBonus = 0;
    window._stOverflowTap = false; window._stSlowCostScaling = false;
    window._stPrestigeDiscount = 0; window._stBonusRelics = 0; window._stEchoBonus = 0;

    // Reset Echo system
    prestigeEchoes = 0;
    echoUpgrades.globalIncome = 0;
    echoUpgrades.critPower = 0;
    echoUpgrades.artifactEff = 0;
    echoUpgrades.costReduction = 0;
    echoUpgrades.prestigeBonus = 0;
    echoUpgrades.echoGrowth = 0;

    applyEchoEffects();
    recomputeArtifactMultiplierAndApply();
    updateEchoButtonDisplay();
    const echoBtn = document.querySelector('#echo-button .stat-value');
    if (echoBtn) echoBtn.innerText = prestigeEchoes;
}
function save(){
    // Write all save data (no localStorage.clear to avoid wiping rarities/skill tree)
    upgrades.map((upgrade) => {
        const obj = JSON.stringify({
            parseLevel: parseFloat(upgrade.level.innerHTML),
            parseCost: upgrade.parseCost,
            parseIncrease: upgrade.parseIncrease
        })
        localStorage.setItem(upgrade.name, obj)
    })
    localStorage.setItem('baseGpc', JSON.stringify(baseGpc));
    localStorage.setItem('baseGps', JSON.stringify(baseGps));
    localStorage.setItem('gem',JSON.stringify(parseGem))
    localStorage.setItem('prestigeCount', JSON.stringify(prestigeCount));
    localStorage.setItem('upgradeRevealedAt',  JSON.stringify(_upgradeRevealedAt));
    localStorage.setItem('skillRevealedAt',    JSON.stringify(_skillRevealedAt));
    localStorage.setItem('artifactRevealedAt', JSON.stringify(_artifactRevealedAt));
    localStorage.setItem('purchasedArtifactsLevels', JSON.stringify(purchasedArtifactsLevels));
    localStorage.setItem('_stUnlocked',   JSON.stringify([..._skillTreeUnlocked]));
    localStorage.setItem('_artRarities',  JSON.stringify(typeof _artifactRarities !== 'undefined' ? _artifactRarities : {}));
    localStorage.setItem('_achDone',      JSON.stringify([..._achievementsDone]));
    localStorage.setItem('_relicCount',   document.getElementById('relic')?.innerHTML || '0');
}
function load(){
    upgrades.map((upgrade) => {
        try{
            const raw = localStorage.getItem(upgrade.name);
            if(!raw) return; // skip upgrades not in save
            const saveValues = JSON.parse(raw);
            if(!saveValues) return;
            if(saveValues.parseCost !== undefined) upgrade.parseCost = saveValues.parseCost;
            if(saveValues.parseIncrease !== undefined) upgrade.parseIncrease = saveValues.parseIncrease;
            if(upgrade.level && saveValues.parseLevel !== undefined) upgrade.level.innerHTML = saveValues.parseLevel;
            if(upgrade.cost) upgrade.cost.innerHTML = formatNum(Math.round(upgrade.parseCost));
            if(upgrade.increase) upgrade.increase.innerHTML = formatNum(upgrade.parseIncrease);
        }catch(e){ console.warn('load upgrade error:', upgrade.name, e); }
    })
    baseGpc = JSON.parse(localStorage.getItem('baseGpc')) || baseGpc;
    baseGps = JSON.parse(localStorage.getItem('baseGps')) || baseGps;
    parseGem = JSON.parse(localStorage.getItem('gem'))
    prestigeCount = JSON.parse(localStorage.getItem('prestigeCount') || '0');
    try{
        const saved = JSON.parse(localStorage.getItem('upgradeRevealedAt') || '{}');
        Object.assign(_upgradeRevealedAt, saved);
    }catch(e){}
    try{
        const saved = JSON.parse(localStorage.getItem('skillRevealedAt') || '{}');
        Object.assign(_skillRevealedAt, saved);
    }catch(e){}
    try{
        const saved = JSON.parse(localStorage.getItem('artifactRevealedAt') || '{}');
        Object.assign(_artifactRevealedAt, saved);
    }catch(e){}

    gem.innerHTML = formatNum(parseGem)
    applyPrestigeTheme(prestigeCount);

    try{
        const map = JSON.parse(localStorage.getItem('purchasedArtifactsLevels') || '{}');
        Object.keys(map).forEach(id => {
            purchasedArtifactsLevels[id] = map[id];
            const card = document.getElementById(`${id}-upgrade`);
            if(card){
                const lvlEl = card.querySelector(`.${id}-level`);
                if(lvlEl) lvlEl.innerHTML = map[id];
                const artDef = defaultArtifactValues.find(a => a.id === id);
                if(artDef){
                    const nextCost = _artifactNextCost(artDef, map[id]);
                    const costEl = card.querySelector(`.${id}-cost`);
                    if(costEl) costEl.innerHTML = formatNum(nextCost);
                }
            }
        })
    }catch(e){
    }

    recomputeArtifactMultiplierAndApply();
    try{ updateUpgradeLocks(); }catch(e){}
    try{ updateSkillLocks(); }catch(e){}
    try{ updateArtifactLocks(); }catch(e){}
    try{ updateSkillLocks(); }catch(e){}
    try{ updateArtifactLocks(); }catch(e){}
    try{ updateAvatars(); }catch(e){}
    // Restore skill tree
    try{
        const st = JSON.parse(localStorage.getItem('_stUnlocked')||'[]');
        st.forEach(id => _skillTreeUnlocked.add(id));
        _applySkillTreeEffects();
    }catch(e){}
    // Restore artifact rarities
    try{
        const ar = JSON.parse(localStorage.getItem('_artRarities')||'{}');
        if(typeof _artifactRarities !== 'undefined') Object.assign(_artifactRarities, ar);
    }catch(e){}
    // Restore prestige income bonuses
    try{
        const gpcB = window._prestigeGpcBonus || 0.15;
        const gpsB = window._prestigeGpsMult  || 0.12;
        window._prestigeGpcMult = 1 + gpcB * prestigeCount;
        window._prestigeGpsMult = 1 + gpsB * prestigeCount;
    }catch(e){}
    // Restore relic count
    try{
        const savedRelic = localStorage.getItem('_relicCount');
        if(savedRelic){ const rel = document.getElementById('relic'); if(rel) rel.innerHTML = savedRelic; }
    }catch(e){}
    // Update aura after load
    setTimeout(()=>{ try{ _updateArtifactAura(); }catch(e){} }, 400);
}

function applyPrestigeTheme(count){
    // Sweeping wipe effect before changing background
    if(count > 0){
        const wipe = document.createElement('div');
        wipe.style.cssText = 'position:fixed;inset:0;z-index:99990;pointer-events:none;'+
            'background:linear-gradient(135deg,transparent 0%,rgba(255,255,255,0.18) 50%,transparent 100%);'+
            'transform:translateX(-110%) skewX(-12deg);';
        document.body.appendChild(wipe);
        wipe.animate([
            {transform:'translateX(-110%) skewX(-12deg)'},
            {transform:'translateX(110%) skewX(-12deg)'}
        ],{duration:700,easing:'cubic-bezier(.4,0,.2,1)'}).onfinish=()=>wipe.remove();
    }

    // Clear old overlays and inline styles
    document.querySelectorAll('.prestige-bg-particle,.prestige-bg-overlay').forEach(e=>e.remove());
    document.body.classList.remove('prestige-theme-1','prestige-theme-2','prestige-theme-3','prestige-theme-4');
    document.body.style.background = '';
    if(count <= 0) return;

    // Generate unique hue trio for any prestige count — 53 is prime, avoids repeats
    const hue  = (count * 53 + 240) % 360;
    const hue2 = (hue + 150) % 360;
    const hue3 = (hue + 275) % 360;
    const sat  = 70 + (count % 4) * 8;

    // Animate positions drift per count so each prestige feels unique
    const posX1 = 55 + Math.sin(count * 1.1) * 22;
    const posY1 = 18 + Math.cos(count * 0.9) * 12;
    const posX2 = 14 + Math.cos(count * 1.3) * 14;

    document.body.style.background = [
        `radial-gradient(800px 580px at ${posX1}% ${posY1}%, hsla(${hue},${sat}%,65%,0.22), transparent 55%)`,
        `radial-gradient(600px 420px at ${posX2}% 82%, hsla(${hue2},${sat-5}%,58%,0.16), transparent 50%)`,
        `radial-gradient(420px 320px at 50% 48%, hsla(${hue3},60%,42%,0.10), transparent 60%)`,
        `linear-gradient(180deg, hsl(${hue},22%,${5+Math.min(count,7)}%) 0%, hsl(${hue2},18%,${7+Math.min(count,5)}%) 100%)`
    ].join(', ');

    _spawnPrestigeParticles(count, hue, hue2);
    if(count >= 5) _addPrestigeStars(count, hue);
    if(count >= 10) _addPrestigeGrid(count, hue);
    if(count >= 15) _addPrestigeAurora(count, hue, hue2);
}

function _spawnPrestigeParticles(count, hue, hue2){
    const cnt = Math.min(14 + count * 5, 70);
    for(let i=0;i<cnt;i++){
        const p = document.createElement('div');
        p.className = 'prestige-bg-particle';
        const sz = 1.5 + Math.random()*3.5;
        const x = Math.random()*100;
        const delay = Math.random()*10;
        const dur = 7 + Math.random()*12;
        const h = (hue + Math.random()*90 - 45 + (Math.random()>.5 ? hue2-hue : 0)) % 360;
        const col = `hsl(${h},90%,68%)`;
        const drift = (Math.random()-0.5)*50;
        p.style.cssText = `position:fixed;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;`+
            `z-index:0;background:${col};box-shadow:0 0 6px 2px ${col};`+
            `left:${x}%;bottom:-8px;opacity:0;--drift:${drift}px;`+
            `animation:_bgParticleRise ${dur}s ${delay}s ease-in-out infinite;`;
        document.body.appendChild(p);
    }
}

function _addPrestigeStars(count, hue){
    const overlay = document.createElement('div');
    overlay.className = 'prestige-bg-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;';
    const starCount = Math.min(25 + count * 4, 90);
    for(let i=0;i<starCount;i++){
        const star = document.createElement('div');
        const sz = Math.random() > 0.75 ? 2.5 : 1.5;
        const h = (hue + Math.random()*120) % 360;
        star.style.cssText = `position:absolute;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;`+
            `background:hsl(${h},80%,92%);box-shadow:0 0 ${sz*2.5}px hsl(${h},80%,80%);`+
            `left:${Math.random()*100}%;top:${Math.random()*100}%;`+
            `animation:_starTwinkle ${2+Math.random()*5}s ${Math.random()*5}s ease-in-out infinite;`;
        overlay.appendChild(star);
    }
    document.body.appendChild(overlay);
}

function _addPrestigeGrid(count, hue){
    const grid = document.createElement('div');
    grid.className = 'prestige-bg-overlay';
    const sz = Math.max(28, 70 - count * 2);
    grid.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:0;`+
        `background-image:linear-gradient(hsla(${hue},80%,65%,0.05) 1px, transparent 1px),`+
        `linear-gradient(90deg, hsla(${hue},80%,65%,0.05) 1px, transparent 1px);`+
        `background-size:${sz}px ${sz}px;animation:_gridPulse 5s ease-in-out infinite;`;
    document.body.appendChild(grid);
}

function _addPrestigeAurora(count, hue, hue2){
    const aurora = document.createElement('div');
    aurora.className = 'prestige-bg-overlay';
    aurora.style.cssText = `position:fixed;top:0;left:0;right:0;height:35vh;pointer-events:none;z-index:0;`+
        `background:linear-gradient(180deg,`+
        `hsla(${hue},90%,65%,0.18) 0%,`+
        `hsla(${hue2},85%,60%,0.12) 30%,`+
        `hsla(${(hue+hue2)/2|0},80%,55%,0.06) 60%,`+
        `transparent 100%);`+
        `animation:_auroraSway ${8+count%6}s ease-in-out infinite;`;
    document.body.appendChild(aurora);
}

// Relic rewards per prestige: 10, 25, 50, 90, 150, 240, 380, 600...
// Formula: floor(10 * 1.6^n) gives a nice exponential curve
// Relic rewards: start at 3, grow slowly. P1=3, P2=5, P3=8, P4=12, P5=18...
// Idle game best practice: relics should feel hard-earned, not given freely
// Relic rewards: P1=5, P2=8, P3=12, P4=18, P5=27... (×1.5 each, rounded)
// Balanced so players can afford 1–2 artifact levels per prestige early on
function _relicsForPrestige(n){
    let base = Math.max(1, Math.round(5 * Math.pow(1.5, n - 1)));
    if (window._stRelicPerArtifact) {
        // Sum of all artifact levels
        let totalArtLevels = 0;
        const list = defaultArtifactValues.concat((typeof extraArtifactValues !== 'undefined' && Array.isArray(extraArtifactValues)) ? extraArtifactValues : []);
        list.forEach(a => {
            totalArtLevels += parseInt(purchasedArtifactsLevels[a.id] || 0, 10);
        });
        base += totalArtLevels;
    }
    return base;
}

function _rescaleSkillCosts(){
    try{
        const patches = window._skillPatches || {};
        const mult = window._skillPrestigeCostMult || 1.8;
        Object.entries(patches).forEach(([id, p]) => {
            if(p.cost === undefined) return;
            const scaledCost = Math.round(p.cost * Math.pow(mult, prestigeCount));
            const s = (typeof skills !== 'undefined' ? skills : []).find(s => s.id === id);
            if(s) s.cost = scaledCost;
            const card = document.getElementById(`${id}-upgrade`);
            if(card){
                const costEl = card.querySelector(`[class$="-cost"]`) || document.getElementById(`${id}-cost`);
                if(costEl) costEl.innerHTML = formatNum(scaledCost);
            }
        });
    }catch(e){ console.warn('_rescaleSkillCosts error:',e); }
}

// Prestige thresholds — designed for 10-15 min first prestige with Lv20 cap
// P0→P1: 25K  P1→P2: 80K  P2→P3: 250K  P3→P4: 750K  P4→P5: 2.2M ... (×3 each)
function _prestigeThreshold(count){
    const discount = window._stPrestigeDiscount || 0;

    const base = 25_000;
    const growth = 3;

    // exponent softening
    const effectivePower = count * (0.9 + 0.1 * Math.exp(-count / 10));

    return Math.round(base * Math.pow(growth, effectivePower) * (1 - discount));
}

function _buildUnlockPreview(){
    const nextP = prestigeCount + 1;
    const lines = [];

    // Check upgrades
    (defaultUpgradeValues || []).forEach(def => {
        if(!def) return;
        const reqP = def.requiresPrestige || 0;
        if(reqP <= 0) return;
        const revealed = _upgradeRevealedAt[def.id] !== undefined;
        if(revealed){
            const sinceReveal = nextP - (_upgradeRevealedAt[def.id] ?? 0);
            if(sinceReveal === reqP) lines.push(`⚔️ <b>${def.title||def.id}</b> upgrade`);
        }
    });

    // Check skills
    skills.forEach((s, i) => {
        if(i < 2) return;
        const reqP = s.requiresPrestige || (i - 1);
        const base = _skillRevealedAt[s.id] ?? 0;
        const sinceReveal = nextP - base;
        if(_skillRevealedAt[s.id] !== undefined && sinceReveal === reqP)
            lines.push(`🔮 <b>${s.title||s.id}</b> skill`);
        else if(_skillRevealedAt[s.id] === undefined && nextP - 0 === reqP)
            lines.push(`🔮 <b>${s.title||s.id}</b> skill`);
    });

    // Check artifacts
    const allArts = defaultArtifactValues.concat(
        typeof extraArtifactValues !== 'undefined' ? extraArtifactValues : []
    );
    allArts.forEach((a, i) => {
        if(i < 2) return;
        const reqP = a.requiresPrestige || (i - 1);
        const base = _artifactRevealedAt[a.id] ?? 0;
        const sinceReveal = nextP - base;
        if(_artifactRevealedAt[a.id] !== undefined && sinceReveal === reqP)
            lines.push(`🏺 <b>${a.title||a.id}</b> artifact`);
        else if(_artifactRevealedAt[a.id] === undefined && nextP - 0 === reqP)
            lines.push(`🏺 <b>${a.title||a.id}</b> artifact`);
    });

    if(lines.length === 0) return '';
    return `<div class="prestige-confirm-unlocks"><div class="pcu-title">🔓 Unlocks this prestige:</div>${lines.map(l=>`<div class="pcu-item">${l}</div>`).join('')}</div>`;
}

function prestige(){
    if(prestigeLocked) return;
    // Calculate relics earned
    const relicsEarned = _relicsForPrestige(prestigeCount + 1);
    // Show confirmation modal
    const overlay = document.createElement('div');
    overlay.className = 'prestige-confirm-overlay';
    overlay.innerHTML = `
        <div class="prestige-confirm-box">
            <div class="prestige-confirm-icon">✦</div>
            <div class="prestige-confirm-title">Prestige ${prestigeCount + 1}?</div>
            <div class="prestige-confirm-body">
                All upgrades reset. Upgrade cap: Lv${20 + prestigeCount * 10} → Lv${30 + prestigeCount * 10}.<br>
                Artifacts &amp; relics are kept forever.<br>
                <span style="color:#4ade80;font-weight:700;">✦ +8% click power &amp; +6% passive income permanently</span>
            </div>
            ${_buildUnlockPreview()}
            <div class="prestige-confirm-relics">+${formatNum(relicsEarned)} Relics earned</div>
            <div class="prestige-confirm-actions">
                <button class="prestige-confirm-yes" id="pconf-yes">✦ Prestige!</button>
                <button class="prestige-confirm-no" id="pconf-no">Cancel</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    document.getElementById('pconf-no').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if(e.target === overlay) overlay.remove(); };
    document.getElementById('pconf-yes').onclick = () => {
        overlay.remove();
        prestigeLocked = true;
        setTimeout(()=>{ prestigeLocked = false; }, 3500);
        playPrestigeAnim(_doPrestige);
    };
}
function _doPrestige(){
    let keepLevels = window._stTranscend === true;
    upgrades.map((upgrade) => {
        const mu = defaultUpgradeValues.find((u) => upgrade.name === (u.name || u.id));
        if(!mu){ console.warn(`prestige: no default found for upgrade ${upgrade.name}`); return; }

        upgrade.parseCost = mu.cost;
        upgrade.parseIncrease = mu.increase;

        const costEl = document.querySelector(`.${upgrade.name}-cost`) || upgrade.cost;
        const incEl  = document.querySelector(`.${upgrade.name}-increase`) || upgrade.increase;
        const lvlEl  = document.querySelector(`.${upgrade.name}-level`) || upgrade.level;

        if(lvlEl) lvlEl.innerHTML = keepLevels ? (parseInt(lvlEl.innerHTML) || 0) : 0;
        if(costEl) costEl.innerHTML = formatNum(mu.cost);
        if(incEl)  incEl.innerHTML  = formatNum(mu.increase);

        upgrade.cost      = costEl || upgrade.cost;
        upgrade.increase  = incEl  || upgrade.increase;
        upgrade.level     = lvlEl  || upgrade.level;
        if('power' in upgrade) upgrade.power = 0;

        const upgradediv   = document.getElementById(`${mu.id || mu.name}-upgrade`);
        const nextLeveldiv = document.getElementById(`${mu.id || mu.name}-next-level`);
        const nextLevelP   = document.getElementById(`${mu.id || mu.name}-next-p`);
        if(upgradediv)   upgradediv.classList.remove('powerup-active');
        if(nextLeveldiv) nextLeveldiv.classList.remove('next-level-powerup');
        if(nextLevelP)   nextLevelP.innerHTML = upgrade.name === 'clicker'
            ? `+<span class="${mu.name}-increase">${formatNum(mu.increase)}</span> gems per click`
            : `+<span class="${mu.name}-increase">${formatNum(mu.increase)}</span> gems per second`;
    });

    // Reset unlock toast tracker so new unlocks after prestige show again
    Object.keys(_wasUnlocked).forEach(k => delete _wasUnlocked[k]);
    try{
        // Stop all cooldown timers
        Object.keys(skillCooldownTimers).forEach(k => {
            clearInterval(skillCooldownTimers[k]);
            delete skillCooldownTimers[k];
        });
        Object.keys(skillCooldowns).forEach(k => delete skillCooldowns[k]);

        // Remove cooldown overlay DOM elements from skill cards (correct class names)
        document.querySelectorAll('.cd-frost-overlay, .cd-frost-label').forEach(el => {
            try{ el.remove(); }catch(e){}
        });
        // Restore all skill cards to clickable state
        document.querySelectorAll('.upgrade.type-skill').forEach(card => {
            card.style.opacity = '';
            card.style.pointerEvents = '';
        });

        // Clear active skill buffs
        Object.keys(activeBuffTimers).forEach(k => clearSkillBuffIndicator(k));

        // Reset CD text to "Ready"
        skills.forEach(s => {
            const cdEl = document.getElementById(`${s.id}-cd`);
            if(cdEl) cdEl.innerHTML = 'Ready';
        });
        skillCritBonus = 0;
        critChance = artifactCritBonus;
    }catch(e){ console.warn('prestige reset error:',e); }

    // Reset base stats fully
    baseGpc = 1;
    // Perpetual Flow: keep 30% of GPS on prestige (not full reset)
    baseGps = 0;

    // Apply cumulative prestige income bonus AFTER incrementing count
    // Each prestige: +8% GPC bonus, +6% GPS bonus (compounds)
    // Applied as a permanent multiplier baked into baseGpc/baseGps at prestige time
    // The actual bonus is applied when upgrades are re-bought — this seeds the base
    const gpcBonus  = window._prestigeGpcBonus  || 0.08;
    const gpsBonus  = window._prestigeGpsBonus  || 0.06;
    window._prestigeGpcMult = 1 + gpcBonus * prestigeCount; // e.g. P3 = 1.24x
    window._prestigeGpsMult = 1 + gpsBonus * prestigeCount; // e.g. P3 = 1.18x

    const newRelics = _relicsForPrestige(prestigeCount + 1) + (window._stBonusRelics || 0);
    const currentRelicVal = _parseFormattedNum(relic.innerHTML || '0');
    relic.innerHTML = formatNum(currentRelicVal + newRelics);
    prestigeCount++;
    // In _doPrestige, after prestigeCount++ and before recomputeArtifact...
upgrades.map((upgrade) => {
    const mu = defaultUpgradeValues.find((u) => upgrade.name === (u.name || u.id));
    if(!mu){ console.warn(`prestige: no default found for upgrade ${upgrade.name}`); return; }

    if (!window._stTranscend) {
        // Normal prestige: reset to base values
        upgrade.parseCost = mu.cost;
        upgrade.parseIncrease = mu.increase;
        const costEl = document.querySelector(`.${upgrade.name}-cost`) || upgrade.cost;
        const incEl  = document.querySelector(`.${upgrade.name}-increase`) || upgrade.increase;
        const lvlEl  = document.querySelector(`.${upgrade.name}-level`) || upgrade.level;
        if(lvlEl) lvlEl.innerHTML = 0;
        if(costEl) costEl.innerHTML = formatNum(mu.cost);
        if(incEl)  incEl.innerHTML  = formatNum(mu.increase);
        upgrade.cost      = costEl || upgrade.cost;
        upgrade.increase  = incEl  || upgrade.increase;
        upgrade.level     = lvlEl  || upgrade.level;
        if('power' in upgrade) upgrade.power = 0;
    } else {
        // Transcendence: keep current levels, but still reset the cost/increase to base?
        // Actually, the formulas use level, so we only need to keep level display; cost and increase will be recalculated later.
        // We'll just keep the level as is, and let the game recompute.
        const lvlEl = document.querySelector(`.${upgrade.name}-level`) || upgrade.level;
        const currentLevel = parseInt(lvlEl?.innerHTML || '0', 10);
        // Reset base values to default but keep level
        upgrade.parseCost = mu.cost;
        upgrade.parseIncrease = mu.increase;
        const costEl = document.querySelector(`.${upgrade.name}-cost`) || upgrade.cost;
        const incEl  = document.querySelector(`.${upgrade.name}-increase`) || upgrade.increase;
        if(costEl) costEl.innerHTML = formatNum(mu.cost);
        if(incEl)  incEl.innerHTML  = formatNum(mu.increase);
        // Keep level
        if(lvlEl) lvlEl.innerHTML = currentLevel;
        // Recalculate parseCost/parseIncrease based on level (since they are per-level)
        // This part is complex; better to let the game recalc after recompute.
    }

    const upgradediv   = document.getElementById(`${mu.id || mu.name}-upgrade`);
    const nextLeveldiv = document.getElementById(`${mu.id || mu.name}-next-level`);
    const nextLevelP   = document.getElementById(`${mu.id || mu.name}-next-p`);
    if(upgradediv)   upgradediv.classList.remove('powerup-active');
    if(nextLeveldiv) nextLeveldiv.classList.remove('next-level-powerup');
    if(nextLevelP)   nextLevelP.innerHTML = upgrade.name === 'clicker'
        ? `+<span class="${mu.name}-increase">${formatNum(mu.increase)}</span> gems per click`
        : `+<span class="${mu.name}-increase">${formatNum(mu.increase)}</span> gems per second`;
});
    try{ _checkPrestigeAchievements(); }catch(e){}
    try{ _rescaleSkillCosts(); }catch(e){}
    recomputeArtifactMultiplierAndApply();
    applyPrestigeTheme(prestigeCount);
    try{ updateUpgradeLocks(); }catch(e){}
    try{ updateSkillLocks(); }catch(e){}
    try{ updateArtifactLocks(); }catch(e){}
    if(avatarPanel) avatarPanel.innerHTML = '';
    parseGem = 0;
    gem.innerHTML = 0;
}

setInterval(() =>{
    // Passive income
    parseGem += gps /10;
    gem.innerHTML = formatNum(parseGem);
    updateStatsDisplay();
    bgm.play();
    try{ _checkGemAchievements(parseGem); }catch(e){}

    // Wealth Fountain: gain 2% of current gems every second
    if(window._stWealthFountain && parseGem > 0){
        const wealthGain = parseGem * 0.02;
        parseGem += wealthGain;
        gem.innerHTML = formatNum(parseGem);
        // Optional small visual
        if(Math.random() < 0.05) showToast({text:`💧 +${formatNum(wealthGain)} Wealth Fountain`, type:'info', duration:800});
    }

    // Godslayer also checked in click, not here

    try{ _checkGemAchievements(parseGem); }catch(e){}
    // Update skill tree badge with relic count
    try{
        const relicBadge = document.getElementById('st-relic-badge');
        if(relicBadge){
            const rel = _parseFormattedNum(document.getElementById('relic')?.innerHTML||'0');
            if(rel >= 3){
                relicBadge.classList.add('visible');
            } else {
                relicBadge.classList.remove('visible');
            }
        }
    }catch(e){}
},100);

// ═══════════════════════════════════════════════════════════════════════════
// AVATAR ATTACK PANEL — floating character icons left of the gem
// ═══════════════════════════════════════════════════════════════════════════
const AVATAR_META = {
    glitch:    { label: 'Glitch',    color: '#00ffe0' },
    crazy:     { label: 'Nyaqii',    color: '#ee82ee' },
    kityee:    { label: 'Kityee',    color: '#80c8ff' },
    voidrift:  { label: 'Voidrift',  color: '#7c3aed' },
    starflare: { label: 'Starflare', color: '#fbbf24' },
    soulfire:  { label: 'Soulfire',  color: '#60c8ff' },
};

let avatarPanel = null;
let _avatarAttackIdx = 0;

function initAvatarPanel(){
    let existing = document.getElementById('avatar-panel');
    if(existing){ avatarPanel = existing; return; }

    avatarPanel = document.createElement('div');
    avatarPanel.id = 'avatar-panel';
    // Dock inside fighters-dock in left sidebar
    const dock = document.getElementById('fighters-dock');
    if(dock) dock.appendChild(avatarPanel);
    else document.body.appendChild(avatarPanel);
}

function _repositionAvatarPanel(){
    // No repositioning needed — panel is docked in bottom bar
}

function updateAvatars(){
    if(!avatarPanel) return;
    const hadAvatars = avatarPanel.querySelectorAll('.upgrade-avatar').length;

    upgrades.filter(u => u.name !== 'clicker').forEach(u => {
        const lvlEl = u.level || document.querySelector(`.${u.name}-level`);
        const lvl = parseInt((lvlEl && (lvlEl.innerHTML || lvlEl.textContent)) || '0', 10);
        const avId = `avatar-${u.name}`;
        let av = document.getElementById(avId);
        if(lvl > 0){
            if(!av){
                av = document.createElement('div');
                av.id = avId;
                av.className = 'upgrade-avatar';
                av.dataset.upgradeName = u.name;
                const def = (typeof defaultUpgradeValues !== 'undefined')
                    ? defaultUpgradeValues.find(d => (d.id || d.name) === u.name) : null;
                const meta = AVATAR_META[u.name] || {};

                const img = document.createElement('img');
                img.src = def ? (def.image || '') : '';
                img.draggable = false;
                img.alt = '';

                const lbl = document.createElement('div');
                lbl.className = 'avatar-label';
                lbl.textContent = meta.label || u.name;

                av.appendChild(img);
                av.appendChild(lbl);
                if(meta.color) av.style.setProperty('--av-glow', meta.color);

                // Entrance animation
                av.style.opacity = '0';
                av.style.transform = 'scale(0.6)';
                avatarPanel.appendChild(av);
                requestAnimationFrame(()=>{
                    av.style.transition = 'opacity 350ms ease, transform 350ms cubic-bezier(.22,.99,.32,1)';
                    av.style.opacity = '1';
                    av.style.transform = 'scale(1)';
                    setTimeout(()=>{ av.style.transition = ''; }, 400);
                });
            }
            // Update level badge
            let badge = av.querySelector('.avatar-lvl');
            if(!badge){ badge = document.createElement('div'); badge.className='avatar-lvl'; av.insertBefore(badge, av.querySelector('.avatar-label')); }
            badge.textContent = `Lv${lvl}`;
        } else if(av) {
            av.style.transition = 'opacity 200ms ease, transform 200ms ease';
            av.style.opacity = '0'; av.style.transform = 'scale(0.6)';
            setTimeout(()=>av.remove(), 220);
        }
    });

    _repositionAvatarPanel();
}

function triggerAvatarAttack(avatarEl){
    if(_gamePaused) return;
    if(!avatarEl) return;
    const gemImg = document.querySelector('.gem-image');
    if(!gemImg) return;

    // Pulse the border glow via CSS class
    avatarEl.classList.remove('avatar-attacking');
    void avatarEl.offsetWidth; // reflow to retrigger
    avatarEl.classList.add('avatar-attacking');
    setTimeout(()=>avatarEl.classList.remove('avatar-attacking'), 280);

    // Subtle gem glow pulse (no bounce/shake)
    gemImg.style.filter = 'brightness(1.08) saturate(1.1)';
    setTimeout(()=>{ gemImg.style.filter = ''; }, 120);

    try{ animateUpgradeToGem(avatarEl, avatarEl); }catch(e){}
}

function avatarAttackTick(){
    if(_gamePaused) return;  // completely stop while paused
    if(!avatarPanel) return;
    _repositionAvatarPanel();
    const avatars = Array.from(avatarPanel.querySelectorAll('.upgrade-avatar'));
    if(!avatars.length) return;
    // Pick a random avatar — never the same one twice in a row if >1 exists
    let idx;
    do { idx = Math.floor(Math.random() * avatars.length); }
    while(avatars.length > 1 && idx === _avatarAttackIdx);
    _avatarAttackIdx = idx;
    triggerAvatarAttack(avatars[idx]);
    // If 3+ avatars, occasionally fire a second random one after a short offset
    if(avatars.length >= 3 && Math.random() < 0.45){
        const idx2 = (idx + 1 + Math.floor(Math.random()*(avatars.length-1))) % avatars.length;
        setTimeout(()=>triggerAvatarAttack(avatars[idx2]), 180 + Math.random()*220);
    }
}
// Variable attack speed: base 900ms, gets faster with more avatars
function _avatarInterval(){
    const n = avatarPanel ? avatarPanel.querySelectorAll('.upgrade-avatar').length : 0;
    return Math.max(500, 950 - n * 55);
}
let _avatarTimer = null;
function _restartAvatarTimer(){
    if(_avatarTimer) clearInterval(_avatarTimer);
    _avatarTimer = setInterval(()=>{
        avatarAttackTick();
        // Re-schedule dynamically so speed adjusts as avatars are added
        _restartAvatarTimer();
    }, _avatarInterval());
}
_restartAvatarTimer();
window.addEventListener('resize', ()=>{ _repositionAvatarPanel(); _repositionBuffContainer(); });

// Init on load — run lock functions to show correct cards
try{ initAvatarPanel(); }catch(e){}
try{ updateUpgradeLocks(); }catch(e){}
try{ showRightPanel('skills'); }catch(e){} // sets tab + shows skill cards

// Format initial cost displays (template renders raw numbers from defaultValues)
try{
    upgrades.forEach(u => {
        if(u.cost && u.cost.innerHTML){
            const raw = parseFloat(String(u.cost.innerHTML).replace(/[^\d.]/g,''));
            if(!isNaN(raw)) u.cost.innerHTML = formatNum(raw);
        }
    });
}catch(e){}

// ── Right panel tab switching (Skills / Artifacts) ─────────────────────
// ── Tab system: show/hide cards by type in #upgrades-container ──
// Cards stay in #upgrades-container always. We just show/hide by class.
let _rightPanelTab = 'skills'; // tracks which right tab is active

function showRightPanel(tab){
    _rightPanelTab = tab;
    const skillsPanel    = document.getElementById('rp-skills');
    const artifactsPanel = document.getElementById('rp-artifacts');
    const tabSkills      = document.getElementById('rp-tab-skills');
    const tabArtifacts   = document.getElementById('rp-tab-artifacts');

    // Always migrate artifact cards out of upgrades-container into rp-artifacts
    try{ _migrateCardsToRightPanel(); }catch(e){}

    if(tab === 'skills'){
        if(skillsPanel) skillsPanel.style.display = 'flex';
        if(artifactsPanel) artifactsPanel.style.display = 'none';
        tabSkills?.classList.add('rp-tab--active');
        tabArtifacts?.classList.remove('rp-tab--active');
        try{ updateSkillLocks(); }catch(e){}
    } else {
        if(skillsPanel) skillsPanel.style.display = 'none';
        if(artifactsPanel){ artifactsPanel.style.display = 'flex'; artifactsPanel.style.flexDirection = 'column'; }
        tabSkills?.classList.remove('rp-tab--active');
        tabArtifacts?.classList.add('rp-tab--active');
        try{ updateArtifactLocks(); }catch(e){}
    }
}

function _migrateCardsToRightPanel(){
    // Skill cards stay in #upgrades-container (inside #rp-skills)
    // Artifact cards move to #rp-artifacts
    const rpArtifacts = document.getElementById('rp-artifacts');
    if(!rpArtifacts) return;
    document.querySelectorAll('.type-artifact').forEach(c => {
        if(!rpArtifacts.contains(c)) rpArtifacts.appendChild(c);
    });
}

window.showRightPanel = showRightPanel;

try{
    const upgradesContainerEl = document.getElementById('upgrade-list') || document.getElementById('upgrades-container');
    if(upgradesContainerEl){
        upgradesContainerEl.addEventListener('keydown', (e) => {
            if(e.key === 'Enter' || e.key === ' '){
                const active = document.activeElement;
                if(active && active.classList && active.classList.contains('upgrade')){
                    try{ active.click(); }catch(err){}
                    e.preventDefault();
                }
            }
        });
    }
}catch(e){}

// ── Purchase multiplier — 4 always-visible buttons ──────────────────────
try{
    let _currentMult = 'x1';

    function _getMultiplierValue(){
        if(_currentMult === 'Max') return 'max';
        return parseInt(_currentMult.replace('x',''), 10) || 1;
    }

    // Wire each button
    ['x1','x5','x10','Max'].forEach(opt => {
        const id = 'mult-' + opt.toLowerCase().replace('x','x');
        const btn = document.getElementById(`mult-${opt === 'Max' ? 'max' : opt.replace('x','x')}`);
        if(!btn) return;
        btn.addEventListener('click', e => {
            e.stopPropagation();
            _currentMult = opt;
            document.querySelectorAll('.mult-btn').forEach(b => b.classList.remove('mult-btn--active'));
            btn.classList.add('mult-btn--active');
        });
    });

    // Patch buyUpgrade and buyArtifact to read from new system
    const _origMultReader = () => {
        const multEl = document.getElementById('purchase-mult');
        if(multEl) return multEl.innerText || 'x1';
        return _currentMult;
    };

    // Override the global mult getter used in buyUpgrade/buyArtifact
    window._getPurchaseMult = _getMultiplierValue;
}catch(e){}

// ═══════════════════════════════════════════════════════════════════════════
// INTRO & PAUSE SYSTEM
// ═══════════════════════════════════════════════════════════════════════════
let _gamePaused = false;
let _gameStarted = false;

function startGame(){
    const intro = document.getElementById('intro-screen');
    if(!intro) return;
    intro.classList.add('fade-out');
    setTimeout(()=>{
        try{ intro.style.display='none'; }catch(e){}
        try{ _repositionAvatarPanel(); }catch(e){}
        try{ _repositionBuffContainer(); }catch(e){}
        try{ updateUpgradeLocks(); }catch(e){}
        try{ showRightPanel(_rightPanelTab || 'skills'); }catch(e){}
        // Show auto-clicker
        const ac = document.getElementById('auto-clicker-card');
        if(ac) ac.style.display = 'flex';
    }, 660);
    _gameStarted = true;
    try{ formatAllCostDisplays(); }catch(e){}
    try{ updateAvatars(); }catch(e){}
    setTimeout(()=>{ try{ _updateArtifactAura(); }catch(e){} }, 900);
}

let _pauseTimestamp = 0;

function pauseGame(){
    if(!_gameStarted) return;
    _gamePaused = true;
    _pauseTimestamp = Date.now();
    localStorage.setItem('_pauseTime', _pauseTimestamp);

    document.body.classList.add('game-paused');

    try{
        document.getAnimations().forEach(a => {
            const el = a.effect && a.effect.target;
            if(el && (el.closest('#pause-screen') || el.closest('#achievements-overlay') ||
               el.closest('#patchnotes-overlay') || el.closest('#tutorial-overlay'))) return;
            a.pause();
        });
    }catch(e){}

    const ps = document.getElementById('pause-screen');
    if(ps){
        ps.style.display = 'flex';
        ps.style.zIndex  = '2147483647'; // max possible z-index, always on top
    }
}

// Clear only STUCK visual effects (projectile dots, lasers, floating text, banners)
// Does NOT touch prestige theme background or particles
function _clearStuckEffects(){
    // Remove stuck banners (NOT _ac-orbit — that's the auto-clicker which should persist)
    const banner = document.getElementById('_event-banner');
    if(banner) banner.remove();
    document.querySelectorAll(
        '.fade-up,.crit-popup,.skill-buff-indicator,.cd-frost-label,.cd-frost-bar,'+
        '.upgrade-fly-dot,.attack-trail,.impact-burst,.projectile-orb,.projectile-lightning,'+
        '._offline-close,#_offline-overlay,.gem-rain-drop'
    ).forEach(e=>{ try{ e.remove(); }catch(_){} });
    // Resume all paused web animations
    try{ document.getAnimations().forEach(a=>{ if(a.playState==='paused') a.play(); }); }catch(e){}
}

// Clear ALL effects including theme (used for offline earnings dismiss)
function _clearAllEffects(){
    _clearStuckEffects();
    document.querySelectorAll(
        '.prestige-bg-particle,.prestige-bg-overlay,.prestige-theme-fx'
    ).forEach(e=>{ try{ e.remove(); }catch(_){} });
    // Re-apply prestige theme so background stays correct after clearing particles
    try{ applyPrestigeTheme(prestigeCount, true); }catch(e){}
}

function resumeGame(){
    _gamePaused = false;
    document.body.classList.remove('game-paused');

    // Only clear STUCK effects — preserve prestige theme background & particles
    try{ _clearStuckEffects(); }catch(e){}

    const ps = document.getElementById('pause-screen');
    if(ps) ps.style.display = 'none';

    // Restart auto-clicker if it was running (pausing kills the interval)
    try{ if(_autoClickLevel > 0) _startAutoClicker(); }catch(e){}

    // Offline earnings
    const now = Date.now();
    const pauseStart = _pauseTimestamp || parseInt(localStorage.getItem('_pauseTime')||'0',10);
    const awayMs = pauseStart > 0 ? (now - pauseStart) : 0;
    _pauseTimestamp = 0;
    localStorage.removeItem('_pauseTime');

    if(awayMs > 10_000 && gps > 0 && _gameStarted){
        const awaySecs = awayMs / 1000;
        const earned = gps * awaySecs;
        parseGem += earned;
        gem.innerHTML = formatNum(parseGem);
        _showOfflineEarnings(earned, awaySecs);
    }
}

function _showOfflineEarnings(earned, secs){
    const body = document.body;
    const overlay = document.createElement('div');
    overlay.id = '_offline-overlay';
    overlay.style.cssText =
        'position:fixed;inset:0;z-index:100003;display:flex;align-items:center;justify-content:center;'+
        'background:rgba(4,2,14,0.85);backdrop-filter:blur(16px);'+
        'animation:_tutIn 300ms ease forwards;';

    const timeStr = secs >= 3600
        ? `${Math.floor(secs/3600)}h ${Math.floor((secs%3600)/60)}m`
        : secs >= 60
        ? `${Math.floor(secs/60)}m ${Math.floor(secs%60)}s`
        : `${Math.floor(secs)}s`;

    overlay.innerHTML = `
        <div style="background:linear-gradient(160deg,rgba(22,10,48,0.98),rgba(10,5,24,0.99));
            border:1px solid rgba(192,132,252,0.25);border-radius:22px;padding:36px 44px;
            text-align:center;color:white;max-width:360px;width:90%;
            box-shadow:0 30px 80px rgba(0,0,0,0.7);animation:_tutBoxIn 380ms cubic-bezier(.22,.99,.32,1) forwards;">
            <div style="font-size:48px;margin-bottom:12px;">💎</div>
            <div style="font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:#c084fc;font-weight:900;margin-bottom:8px;">Welcome Back!</div>
            <div style="font-size:14px;opacity:0.65;margin-bottom:16px;">You were away for <b style="color:#fff;">${timeStr}</b></div>
            <div style="font-size:32px;font-weight:900;color:#fbbf24;text-shadow:0 0 20px rgba(251,191,36,0.5);margin-bottom:6px;">+${formatNum(earned)}</div>
            <div style="font-size:13px;opacity:0.5;margin-bottom:28px;">gems earned while you were gone</div>
            <button id="_offline-close" style="width:100%;padding:14px;background:linear-gradient(135deg,#7c3aed,#c084fc);
                border:none;border-radius:14px;color:white;font-size:16px;font-weight:900;
                font-family:inherit;cursor:pointer;box-shadow:0 10px 28px rgba(124,58,237,0.4);">
                Claim &amp; Continue ✨
            </button>
        </div>`;

    body.appendChild(overlay);

    // Gem rain animation
    for(let i=0;i<18;i++){
        setTimeout(()=>{
            const gem = document.createElement('div');
            gem.textContent = '💎';
            gem.style.cssText =
                `position:fixed;left:${10+Math.random()*80}%;top:-40px;font-size:${14+Math.random()*18}px;`+
                `pointer-events:none;z-index:100004;opacity:0.85;`+
                `animation:_gemRain ${1.5+Math.random()*2}s ease-in forwards;`;
            body.appendChild(gem);
            setTimeout(()=>gem.remove(), 3500);
        }, i*120);
    }

    document.getElementById('_offline-close').onclick = () => {
        overlay.style.transition='opacity 250ms'; overlay.style.opacity='0';
        setTimeout(()=>{ overlay.remove(); try{ _clearAllEffects(); }catch(e){} }, 260);
    };
    overlay.onclick = e => { if(e.target===overlay) document.getElementById('_offline-close')?.click(); };
}

function formatAllCostDisplays(){
    upgrades.forEach(u => {
        if(u.cost && u.cost.innerHTML){
            const raw = _parseFormattedNum(u.cost.innerHTML);
            if(!isNaN(raw) && raw > 0) u.cost.innerHTML = formatNum(Math.round(raw));
        }
    });
    // Format artifact and skill cost spans — use _parseFormattedNum to preserve K/M/B
    document.querySelectorAll('[class$="-cost"], [class*="-cost "]').forEach(el => {
        const txt = (el.innerHTML || '').trim();
        if(txt === 'MAX LEVEL' || txt === '') return;
        const raw = _parseFormattedNum(txt);
        if(!isNaN(raw) && raw > 0) el.innerHTML = formatNum(Math.round(raw));
    });
}

// Spawn floating stars on intro screen
(function spawnIntroStars(){
    try{
        const p = document.querySelector('.intro-particles');
        if(!p) return;
        for(let i=0;i<28;i++){
            const s=document.createElement('div');
            s.className='intro-star';
            const sz=1.5+Math.random()*3.5;
            const left=Math.random()*100;
            const dur=8+Math.random()*14;
            const delay=Math.random()*10;
            s.style.cssText=`width:${sz}px;height:${sz}px;left:${left}%;bottom:-10px;`+
                `animation-duration:${dur}s;animation-delay:${delay}s;`+
                `opacity:${0.2+Math.random()*0.6};`;
            p.appendChild(s);
        }
    }catch(e){}
})();

// ── Save indicator ─────────────────────────────────────────────────────────
function _flashSaveIndicator(){
    const ind = document.getElementById('save-indicator');
    if(!ind) return;
    const now = new Date();
    const t = now.getHours().toString().padStart(2,'0') + ':' + now.getMinutes().toString().padStart(2,'0');
    ind.textContent = `✓ Saved ${t}`;
    ind.classList.add('flash');
    clearTimeout(ind._fadeTimer);
    ind._fadeTimer = setTimeout(() => ind.classList.remove('flash'), 2500);
}
// Autosave every 60 seconds when game is running
setInterval(() => {
    if(_gameStarted && !_gamePaused){
        try{ save(); _flashSaveIndicator(); }catch(e){}
    }
}, 60_000);
// ── Auto-pause on alt-tab / window blur ───────────────────────────────────
document.addEventListener('visibilitychange', () => {
    if(document.hidden && _gameStarted && !_gamePaused) pauseGame();
});
window.addEventListener('blur', () => {
    if(_gameStarted && !_gamePaused) pauseGame();
});

// ── Patch notes ────────────────────────────────────────────────────────────
function showPatchNotes(){
    const el = document.getElementById('patchnotes-overlay');
    if(el){ el.style.display='flex'; }
}
function closePatchNotes(){
    const el = document.getElementById('patchnotes-overlay');
    if(!el) return;
    el.style.opacity='0'; el.style.transition='opacity 200ms ease';
    setTimeout(()=>{ el.style.display='none'; el.style.opacity=''; el.style.transition=''; },220);
}

function showTutorial(){
    const el = document.getElementById('tutorial-overlay');
    if(el){ el.style.display='flex'; el.style.animation='_tutIn 280ms ease forwards'; }
}
function closeTutorial(){
    const el = document.getElementById('tutorial-overlay');
    if(!el) return;
    el.style.transition='opacity 220ms ease';
    el.style.opacity='0';
    setTimeout(()=>{ el.style.display='none'; el.style.opacity=''; el.style.transition=''; },240);
}

// Wire up intro & pause buttons
try{
    document.getElementById('intro-play-btn')?.addEventListener('click', ()=>{ newGame(); startGame(); });
    document.getElementById('intro-load-btn')?.addEventListener('click', ()=>{ load(); startGame(); });
    document.getElementById('intro-tutorial-btn')?.addEventListener('click', showTutorial);
    document.getElementById('intro-patchnotes-btn')?.addEventListener('click', showPatchNotes);
    // Show patch notes automatically when the intro screen first appears
    setTimeout(()=>{ try{ showPatchNotes(); }catch(e){} }, 600);
    document.getElementById('tut-close-btn')?.addEventListener('click', closeTutorial);
    document.getElementById('tutorial-overlay')?.addEventListener('click', (e)=>{ if(e.target.id==='tutorial-overlay') closeTutorial(); });
    document.getElementById('pause-patchnotes-btn')?.addEventListener('click', showPatchNotes);
    document.getElementById('patchnotes-close-btn')?.addEventListener('click', closePatchNotes);
    document.getElementById('patchnotes-overlay')?.addEventListener('click', (e)=>{ if(e.target.id==='patchnotes-overlay') closePatchNotes(); });
    document.getElementById('pause-resume-btn')?.addEventListener('click', resumeGame);
    document.getElementById('pause-save-btn')?.addEventListener('click', ()=>{
        save();
        showToast({text:'✅ Game saved!', type:'success', duration:1800});
        _flashSaveIndicator();
        // Show checkmark in pause screen
        const status = document.getElementById('pause-save-status');
        if(status){ status.style.display='flex'; clearTimeout(status._t); status._t=setTimeout(()=>{ status.style.display='none'; },3000); }
    });
    document.getElementById('pause-load-btn')?.addEventListener('click', ()=>{ load(); resumeGame(); showToast({text:'📂 Save loaded!',type:'success',duration:1200}); });
}catch(e){}

// ── Achievements overlay ───────────────────────────────────────────────────
function showAchievements(){
    const overlay = document.getElementById('achievements-overlay');
    if(!overlay) return;
    const grid = document.getElementById('ach-grid');
    const prog = document.getElementById('ach-progress-text');
    if(!grid) return;
    grid.innerHTML = '';
    let done = 0;
    _achievements.forEach(a => {
        const unlocked = _achievementsDone.has(a.id);
        if(unlocked) done++;
        const card = document.createElement('div');
        card.style.cssText =
            `background:${unlocked?'rgba(251,191,36,0.08)':'rgba(255,255,255,0.03)'};`+
            `border:1px solid ${unlocked?'rgba(251,191,36,0.3)':'rgba(255,255,255,0.07)'};`+
            'border-radius:12px;padding:12px 14px;display:flex;gap:10px;align-items:flex-start;'+
            `opacity:${unlocked?1:0.45};transition:opacity 200ms;`;
        card.innerHTML =
            `<div style="font-size:22px;flex-shrink:0;line-height:1.2;">${unlocked?a.icon:'🔒'}</div>`+
            `<div>`+
                `<div style="font-size:13px;font-weight:900;color:${unlocked?'#fbbf24':'rgba(255,255,255,0.6)'};">${unlocked?a.title:'???'}</div>`+
                `<div style="font-size:11px;opacity:0.6;margin-top:2px;line-height:1.4;">${unlocked?a.desc:'Keep playing to unlock'}</div>`+
            `</div>`;
        grid.appendChild(card);
    });
    if(prog) prog.textContent = `${done} / ${_achievements.length} unlocked`;
    overlay.style.display = 'flex';
}

// Wire achievements nav button
try{
    const achBtn = document.getElementById('achievements-nav-button');
    if(achBtn) achBtn.addEventListener('click', showAchievements);
    document.getElementById('ach-close-btn')?.addEventListener('click', ()=>{
        const o = document.getElementById('achievements-overlay');
        if(o){ o.style.opacity='0'; o.style.transition='opacity 200ms'; setTimeout(()=>{ o.style.display='none'; o.style.opacity=''; o.style.transition=''; },220); }
    });
    document.getElementById('achievements-overlay')?.addEventListener('click', e=>{
        if(e.target.id==='achievements-overlay'){
            const o=e.target; o.style.opacity='0'; o.style.transition='opacity 200ms';
            setTimeout(()=>{ o.style.display='none'; o.style.opacity=''; o.style.transition=''; },220);
        }
    });
}catch(e){}
window.showAchievements = showAchievements;
window.closeTutorial = closeTutorial;
window.showPatchNotes = showPatchNotes;
window.closePatchNotes = closePatchNotes;

// ═══════════════════════════════════════════════════════════════════════════
// PRESTIGE THEMES — named themes cycling every few prestiges
// ═══════════════════════════════════════════════════════════════════════════
const _PRESTIGE_THEMES = [
    null, // 0 = default
    { name:'Ember',     hue:15,  hue2:350, sat:85, desc:'The world ignites.' },
    { name:'Forest',    hue:130, hue2:80,  sat:70, desc:'Nature reclaims all.' },
    { name:'Ocean',     hue:200, hue2:175, sat:80, desc:'Depths unknown.' },
    { name:'Demon',     hue:0,   hue2:285, sat:90, desc:'Hell opens its gates.' },
    { name:'Galaxy',    hue:260, hue2:180, sat:75, desc:'Stars bow to you.' },
    { name:'Cursed',    hue:80,  hue2:120, sat:65, desc:'Something is wrong here.' },
    { name:'Aurora',    hue:165, hue2:300, sat:80, desc:'Northern lights awaken.' },
    { name:'Inferno',   hue:20,  hue2:5,   sat:95, desc:'Nothing survives.' },
    { name:'Void',      hue:270, hue2:230, sat:60, desc:'Beyond the abyss.' },
    { name:'Divine',    hue:55,  hue2:40,  sat:90, desc:'You have ascended.' },   // P10
    { name:'Crimson',   hue:5,   hue2:340, sat:92, desc:'Blood fills the sky.' },
    { name:'Tundra',    hue:195, hue2:210, sat:55, desc:'Frozen in time.' },
    { name:'Plague',    hue:95,  hue2:60,  sat:70, desc:'Sickness spreads.' },
    { name:'Solar',     hue:45,  hue2:30,  sat:95, desc:'Sun burns bright.' },
    { name:'Cinder',    hue:28,  hue2:10,  sat:88, desc:'Ash rains down.' },
    { name:'Mirage',    hue:185, hue2:160, sat:60, desc:'Nothing is real.' },
    { name:'Tempest',   hue:220, hue2:240, sat:70, desc:'Storms gather.' },
    { name:'Ruin',      hue:35,  hue2:20,  sat:50, desc:'All things end.' },
    { name:'Specter',   hue:250, hue2:290, sat:45, desc:'Ghosts walk here.' },
    { name:'Prism',     hue:300, hue2:60,  sat:80, desc:'Light fractures.' },     // P20
    { name:'Leviathan', hue:215, hue2:180, sat:85, desc:'The deep stirs.' },
    { name:'Pestilence',hue:100, hue2:50,  sat:75, desc:'Rot touches all.' },
    { name:'Seraph',    hue:60,  hue2:30,  sat:85, desc:'Wings of fire.' },
    { name:'Abyss',     hue:245, hue2:260, sat:50, desc:'Endless nothing.' },
    { name:'Jade',      hue:155, hue2:120, sat:65, desc:'Ancient and still.' },
    { name:'Magma',     hue:18,  hue2:0,   sat:95, desc:'Earth breaks open.' },
    { name:'Frost',     hue:200, hue2:220, sat:60, desc:'Cold without mercy.' },
    { name:'Wrath',     hue:2,   hue2:30,  sat:95, desc:'Fury unleashed.' },
    { name:'Celestial', hue:230, hue2:270, sat:70, desc:'Between the stars.' },
    { name:'Blight',    hue:75,  hue2:100, sat:60, desc:'Withered and dead.' },   // P30
    { name:'Phoenix',   hue:22,  hue2:50,  sat:95, desc:'Born from ashes.' },
    { name:'Templar',   hue:50,  hue2:25,  sat:80, desc:'Holy war begins.' },
    { name:'Nightmare', hue:280, hue2:320, sat:55, desc:'Fear made real.' },
    { name:'Tornado',   hue:195, hue2:230, sat:65, desc:'Sky tears apart.' },
    { name:'Venom',     hue:110, hue2:85,  sat:80, desc:'Poison in the air.' },
    { name:'Eclipse',   hue:240, hue2:20,  sat:70, desc:'Sun goes dark.' },
    { name:'Scarlet',   hue:8,   hue2:350, sat:90, desc:'Painted in red.' },
    { name:'Obsidian',  hue:255, hue2:240, sat:40, desc:'Black as nothing.' },
    { name:'Requiem',   hue:285, hue2:260, sat:50, desc:'A song for the dead.' },
    { name:'Titan',     hue:35,  hue2:60,  sat:75, desc:'Mountains tremble.' },   // P40
    { name:'Hellfire',  hue:12,  hue2:290, sat:95, desc:'The pit opens.' },
    { name:'Wraith',    hue:260, hue2:300, sat:45, desc:'Unseen and hungry.' },
    { name:'Tsunami',   hue:205, hue2:185, sat:85, desc:'Wave of reckoning.' },
    { name:'Dusk',      hue:30,  hue2:280, sat:55, desc:'Day bleeds away.' },
    { name:'Arcane',    hue:290, hue2:200, sat:80, desc:'Magic gone wrong.' },
    { name:'Lament',    hue:240, hue2:200, sat:45, desc:'Mourning the old.' },
    { name:'Spore',     hue:90,  hue2:130, sat:65, desc:'Mushrooms everywhere.' },
    { name:'Sunken',    hue:210, hue2:190, sat:70, desc:'Below the waves.' },
    { name:'Raven',     hue:250, hue2:280, sat:30, desc:'Dark omens circle.' },
    { name:'Wyvern',    hue:140, hue2:30,  sat:75, desc:'Wings block the sun.' },  // P50
    { name:'Amber',     hue:38,  hue2:50,  sat:88, desc:'Trapped in time.' },
    { name:'Cataclysm', hue:10,  hue2:240, sat:90, desc:'The end of things.' },
    { name:'Rift',      hue:200, hue2:260, sat:70, desc:'Space tears open.' },
    { name:'Basilisk',  hue:100, hue2:60,  sat:70, desc:'One look, all stone.' },
    { name:'Ethereal',  hue:270, hue2:180, sat:50, desc:'Neither here nor there.' },
    { name:'Ravager',   hue:5,   hue2:350, sat:90, desc:'Destruction follows.' },
    { name:'Verdant',   hue:145, hue2:90,  sat:75, desc:'Life overflows.' },
    { name:'Stormcall', hue:220, hue2:260, sat:75, desc:'Thunder answers.' },
    { name:'Desolate',  hue:35,  hue2:30,  sat:30, desc:'Nothing left.' },
    { name:'Nexus',     hue:290, hue2:60,  sat:75, desc:'All paths converge.' },   // P60
    { name:'Glacier',   hue:198, hue2:215, sat:50, desc:'Slow and crushing.' },
    { name:'Behemoth',  hue:50,  hue2:30,  sat:65, desc:'Ancient and vast.' },
    { name:'Revenant',  hue:275, hue2:310, sat:55, desc:'The dead walk back.' },
    { name:'Scorched',  hue:25,  hue2:5,   sat:88, desc:'Earth burned clean.' },
    { name:'Abyssal',   hue:240, hue2:270, sat:50, desc:'Deeper than dark.' },
    { name:'Tempestus', hue:210, hue2:250, sat:80, desc:'Storm made flesh.' },
    { name:'Verdure',   hue:155, hue2:100, sat:80, desc:'Spring eternal.' },
    { name:'Perdition', hue:0,   hue2:300, sat:85, desc:'Lost forever.' },
    { name:'Stellar',   hue:250, hue2:180, sat:75, desc:'Born of starlight.' },
    { name:'Malice',    hue:5,   hue2:280, sat:85, desc:'Hatred given form.' },    // P70
    { name:'Solstice',  hue:45,  hue2:200, sat:80, desc:'Longest night.' },
    { name:'Drakon',    hue:15,  hue2:130, sat:85, desc:'Dragon age returns.' },
    { name:'Hollow',    hue:245, hue2:260, sat:35, desc:'Empty inside.' },
    { name:'Miasma',    hue:95,  hue2:45,  sat:55, desc:'Sickness in the mist.' },
    { name:'Sovereign', hue:50,  hue2:35,  sat:90, desc:'None stand above.' },
    { name:'Crestfall', hue:205, hue2:175, sat:65, desc:'Hope sinks at last.' },
    { name:'Exalted',   hue:55,  hue2:280, sat:85, desc:'Lifted beyond.' },
    { name:'Entropy',   hue:270, hue2:170, sat:50, desc:'Order falls apart.' },
    { name:'Blaze',     hue:18,  hue2:45,  sat:95, desc:'Bright and consuming.' },
    { name:'Silence',   hue:220, hue2:200, sat:30, desc:'Hear nothing.' },         // P80
    { name:'Harbinger', hue:5,   hue2:250, sat:80, desc:'End days are here.' },
    { name:'Nebula',    hue:290, hue2:200, sat:70, desc:'Born between stars.' },
    { name:'Torrent',   hue:205, hue2:225, sat:80, desc:'Cannot be stopped.' },
    { name:'Deathmark', hue:0,   hue2:270, sat:85, desc:'All are chosen.' },
    { name:'Solaris',   hue:50,  hue2:30,  sat:95, desc:'Blinding glory.' },
    { name:'Fracture',  hue:215, hue2:290, sat:65, desc:'Everything breaks.' },
    { name:'Hellborn',  hue:8,   hue2:295, sat:95, desc:'No escape from below.' },
    { name:'Primordial',hue:140, hue2:50,  sat:60, desc:'Before time began.' },
    { name:'Oblivion',  hue:255, hue2:230, sat:45, desc:'Beyond forgotten.' },
    { name:'Apex',      hue:45,  hue2:260, sat:90, desc:'The absolute peak.' },    // P90
    { name:'Transcend', hue:280, hue2:55,  sat:85, desc:'Gone beyond limits.' },
    { name:'Omega',     hue:220, hue2:350, sat:80, desc:'Final form achieved.' },
    { name:'Ruinous',   hue:5,   hue2:240, sat:90, desc:'You are the end.' },
    { name:'Eternal',   hue:260, hue2:160, sat:70, desc:'Time means nothing.' },
    { name:'Godslayer', hue:30,  hue2:290, sat:95, desc:'Even gods fall.' },
    { name:'Singularity',hue:270,hue2:90,  sat:75, desc:'All collapses here.' },
    { name:'Absolute',  hue:240, hue2:40,  sat:85, desc:'Cannot be undone.' },
    { name:'Infinite',  hue:200, hue2:300, sat:80, desc:'No end in sight.' },
    { name:'Ascendant', hue:55,  hue2:280, sat:90, desc:'Higher than highest.' },
    { name:'∞ Legend',  hue:50,  hue2:300, sat:95, desc:'You are the game.' },     // P100
];

function _getTheme(count){
    if(count <= 0) return null;
    const themes = _PRESTIGE_THEMES.filter(Boolean); // non-null
    const idx = Math.min(count, themes.length); // cap at last theme index
    return _PRESTIGE_THEMES[idx] || themes[themes.length - 1];
}

// Override applyPrestigeTheme to use named themes with dramatic effects
applyPrestigeTheme = function(count, _silent){
    const theme = _getTheme(count);
    document.querySelectorAll('.prestige-bg-particle,.prestige-bg-overlay,.prestige-theme-fx').forEach(e=>e.remove());
    document.body.classList.remove(...Array.from({length:20},(_,i)=>`prestige-theme-${i+1}`));
    document.body.style.background = '';
    document.body.style.cssText = document.body.style.cssText.replace(/animation[^;]*;/g,'');
    if(!theme || count <= 0) return;

    // Only show wipe and toast for real prestige events, not re-applies
    if(!_silent){
        const wipe = document.createElement('div');
        wipe.style.cssText = 'position:fixed;inset:0;z-index:99990;pointer-events:none;'+
            'background:linear-gradient(135deg,transparent 0%,rgba(255,255,255,0.18) 50%,transparent 100%);'+
            'transform:translateX(-110%) skewX(-12deg);';
        document.body.appendChild(wipe);
        wipe.animate([{transform:'translateX(-110%) skewX(-12deg)'},{transform:'translateX(110%) skewX(-12deg)'}],
            {duration:700,easing:'cubic-bezier(.4,0,.2,1)'}).onfinish=()=>wipe.remove();
    }

    const {hue, hue2, sat, name} = theme;

    // === THEME-SPECIFIC BACKGROUNDS ===
    const themeEffects = {
        'Ember': {
            bg: `radial-gradient(ellipse 900px 500px at 50% 100%, rgba(255,80,0,0.35), transparent 60%),
                 radial-gradient(ellipse 600px 400px at 20% 80%, rgba(255,40,0,0.2), transparent 55%),
                 radial-gradient(ellipse 500px 300px at 80% 90%, rgba(255,120,0,0.15), transparent 50%),
                 linear-gradient(180deg, #0f0503 0%, #1a0800 60%, #2d0e00 100%)`,
            extra: ()=>_spawnFireEmbers(count)
        },
        'Forest': {
            bg: `radial-gradient(ellipse 800px 600px at 50% 0%, rgba(0,80,20,0.3), transparent 60%),
                 radial-gradient(ellipse 600px 400px at 0% 50%, rgba(10,100,30,0.2), transparent 55%),
                 radial-gradient(ellipse 400px 500px at 100% 70%, rgba(0,60,10,0.2), transparent 50%),
                 linear-gradient(180deg, #020d04 0%, #051508 60%, #0a1f0d 100%)`,
            extra: ()=>_spawnLeafParticles(count)
        },
        'Ocean': {
            bg: `radial-gradient(ellipse 900px 400px at 50% 100%, rgba(0,100,180,0.4), transparent 60%),
                 radial-gradient(ellipse 600px 600px at 30% 50%, rgba(0,60,140,0.25), transparent 55%),
                 radial-gradient(ellipse 400px 300px at 80% 20%, rgba(0,150,200,0.15), transparent 50%),
                 linear-gradient(180deg, #020810 0%, #040f1c 50%, #061528 100%)`,
            extra: ()=>_spawnOceanWave(count)
        },
        'Demon': {
            bg: `radial-gradient(ellipse 1000px 500px at 50% 110%, rgba(200,0,0,0.5), transparent 55%),
                 radial-gradient(ellipse 600px 400px at 10% 90%, rgba(180,0,40,0.3), transparent 50%),
                 radial-gradient(ellipse 500px 300px at 90% 80%, rgba(120,0,200,0.2), transparent 50%),
                 linear-gradient(180deg, #100005 0%, #1a0008 50%, #280010 100%)`,
            extra: ()=>_spawnHellFire(count)
        },
        'Galaxy': {
            bg: `radial-gradient(ellipse 800px 800px at 50% 50%, rgba(60,0,140,0.3), transparent 60%),
                 radial-gradient(ellipse 400px 400px at 80% 20%, rgba(0,100,200,0.2), transparent 50%),
                 radial-gradient(ellipse 300px 300px at 20% 80%, rgba(140,0,200,0.2), transparent 50%),
                 linear-gradient(180deg, #03000f 0%, #06001a 50%, #0a0020 100%)`,
            extra: ()=>_spawnGalaxyStars(count)
        },
        'Cursed': {
            bg: `radial-gradient(ellipse 700px 500px at 30% 30%, rgba(80,120,0,0.3), transparent 55%),
                 radial-gradient(ellipse 500px 400px at 70% 70%, rgba(0,100,40,0.25), transparent 50%),
                 linear-gradient(180deg, #050800 0%, #0a0f00 60%, #081200 100%)`,
            extra: ()=>_spawnCursedOrbs(count)
        },
        'Aurora': {
            bg: `radial-gradient(ellipse 900px 400px at 50% 0%, rgba(0,200,180,0.3), transparent 60%),
                 radial-gradient(ellipse 600px 300px at 0% 30%, rgba(140,0,200,0.2), transparent 50%),
                 radial-gradient(ellipse 600px 300px at 100% 30%, rgba(0,180,120,0.2), transparent 50%),
                 linear-gradient(180deg, #020c10 0%, #040f18 60%, #050f15 100%)`,
            extra: ()=>_addPrestigeAurora(count, hue, hue2)
        },
        'Inferno': {
            bg: `radial-gradient(ellipse 1200px 600px at 50% 100%, rgba(255,60,0,0.55), transparent 55%),
                 radial-gradient(ellipse 700px 400px at 20% 100%, rgba(255,20,0,0.3), transparent 50%),
                 radial-gradient(ellipse 700px 400px at 80% 100%, rgba(200,0,0,0.3), transparent 50%),
                 linear-gradient(180deg, #100000 0%, #200000 60%, #350000 100%)`,
            extra: ()=>_spawnHellFire(count * 1.5)
        },
        'Void': {
            bg: `radial-gradient(ellipse 600px 600px at 50% 50%, rgba(80,0,160,0.25), transparent 60%),
                 radial-gradient(ellipse 300px 300px at 30% 30%, rgba(0,0,80,0.3), transparent 50%),
                 radial-gradient(ellipse 300px 300px at 70% 70%, rgba(60,0,120,0.2), transparent 50%),
                 linear-gradient(180deg, #020005 0%, #050010 60%, #080018 100%)`,
            extra: ()=>_spawnVoidCracks(count)
        },
        'Divine': {
            bg: `radial-gradient(ellipse 1000px 800px at 50% 0%, rgba(255,220,60,0.35), transparent 60%),
                 radial-gradient(ellipse 600px 400px at 20% 50%, rgba(255,180,0,0.2), transparent 50%),
                 radial-gradient(ellipse 600px 400px at 80% 50%, rgba(255,240,100,0.15), transparent 50%),
                 linear-gradient(180deg, #100e00 0%, #1a1600 60%, #221c00 100%)`,
            extra: ()=>_spawnDivineRays(count)
        },
    };

    // Get theme fx — fallback generates background from hue/sat for unlisted themes
    const fx = themeEffects[name] || {
        bg: [
            `radial-gradient(ellipse 900px 500px at 50% 100%, hsla(${hue},${sat}%,55%,0.35), transparent 60%)`,
            `radial-gradient(ellipse 700px 500px at 20% 80%, hsla(${hue2},${Math.max(sat-15,30)}%,45%,0.22), transparent 55%)`,
            `radial-gradient(ellipse 500px 400px at 80% 20%, hsla(${(hue+180)%360},${sat}%,40%,0.15), transparent 50%)`,
            `linear-gradient(180deg, hsl(${hue},${Math.round(sat*0.25)}%,4%) 0%, hsl(${hue2},${Math.round(sat*0.2)}%,7%) 60%, hsl(${hue},${Math.round(sat*0.22)}%,5%) 100%)`
        ].join(', '),
        extra: null
    };

    document.body.style.background = fx.bg;

    if(!_silent) try{ showToast({text:`✦ ${name} Theme — ${theme.desc}`, type:'success', duration:2500}); }catch(e){}
    _spawnPrestigeParticles(count, hue, hue2);
    if(count >= 3) _addPrestigeStars(count, hue);
    if(fx.extra) try{ fx.extra(); }catch(e){}
};

// ── Theme extra effect helpers ────────────────────────────────────────────
function _spawnFireEmbers(count){
    const cnt = Math.min(20 + count * 3, 50);
    for(let i=0;i<cnt;i++){
        const p = document.createElement('div');
        p.className = 'prestige-bg-particle';
        const sz = 2 + Math.random()*4;
        const x = Math.random()*100;
        const delay = Math.random()*6;
        const dur = 3+Math.random()*4;
        const drift = (Math.random()-0.5)*80;
        const col = `hsl(${10+Math.random()*30},100%,${50+Math.random()*30}%)`;
        p.style.cssText = `position:fixed;width:${sz}px;height:${sz*2}px;border-radius:50% 50% 50% 50%;pointer-events:none;`+
            `z-index:0;background:${col};filter:blur(${sz*0.3}px);`+
            `left:${x}%;bottom:-10px;opacity:0;--drift:${drift}px;`+
            `animation:_bgParticleRise ${dur}s ${delay}s ease-in-out infinite;`;
        document.body.appendChild(p);
    }
}

function _spawnHellFire(count){
    const cnt = Math.min(30 + count * 4, 80);
    for(let i=0;i<cnt;i++){
        const p = document.createElement('div');
        p.className = 'prestige-bg-particle';
        const sz = 3 + Math.random()*8;
        const x = Math.random()*100;
        const delay = Math.random()*4;
        const dur = 1.5+Math.random()*3;
        const drift = (Math.random()-0.5)*60;
        const hue = Math.random() < 0.7 ? 10+Math.random()*20 : 280+Math.random()*20;
        const col = `hsl(${hue},100%,${40+Math.random()*40}%)`;
        p.style.cssText = `position:fixed;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;`+
            `z-index:0;background:${col};box-shadow:0 0 ${sz*2}px ${col};`+
            `left:${x}%;bottom:-10px;opacity:0;--drift:${drift}px;`+
            `animation:_bgParticleRise ${dur}s ${delay}s ease-in-out infinite;`;
        document.body.appendChild(p);
    }
    // Animated lava cracks overlay
    const overlay = document.createElement('div');
    overlay.className = 'prestige-bg-overlay prestige-theme-fx';
    overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;opacity:0.12;'+
        'background:repeating-linear-gradient(45deg,transparent,transparent 60px,rgba(255,40,0,0.4) 61px,transparent 62px),'+
        'repeating-linear-gradient(-45deg,transparent,transparent 80px,rgba(200,0,0,0.3) 81px,transparent 82px);'+
        'animation:_gridPulse 3s ease-in-out infinite;';
    document.body.appendChild(overlay);
}

function _spawnLeafParticles(count){
    const cnt = Math.min(15 + count * 2, 40);
    for(let i=0;i<cnt;i++){
        const p = document.createElement('div');
        p.className = 'prestige-bg-particle';
        const sz = 4 + Math.random()*6;
        const x = Math.random()*100;
        const col = `hsl(${100+Math.random()*60},70%,${30+Math.random()*40}%)`;
        p.style.cssText = `position:fixed;width:${sz}px;height:${sz}px;border-radius:50% 0;pointer-events:none;`+
            `z-index:0;background:${col};left:${x}%;bottom:-10px;opacity:0;--drift:${(Math.random()-0.5)*120}px;`+
            `animation:_bgParticleRise ${4+Math.random()*6}s ${Math.random()*8}s ease-in-out infinite;`;
        document.body.appendChild(p);
    }
}

function _spawnOceanWave(count){
    const wave = document.createElement('div');
    wave.className = 'prestige-bg-overlay prestige-theme-fx';
    wave.style.cssText = 'position:fixed;bottom:0;left:0;right:0;height:30%;pointer-events:none;z-index:0;opacity:0.15;'+
        'background:linear-gradient(0deg,rgba(0,120,200,0.6) 0%,rgba(0,80,160,0.2) 60%,transparent 100%);'+
        'animation:_auroraSway 6s ease-in-out infinite;';
    document.body.appendChild(wave);
}

function _spawnGalaxyStars(count){
    const cnt = Math.min(40 + count * 5, 120);
    for(let i=0;i<cnt;i++){
        const s = document.createElement('div');
        s.className = 'prestige-bg-particle';
        const sz = 0.5 + Math.random()*2.5;
        s.style.cssText = `position:fixed;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;z-index:0;`+
            `background:hsl(${200+Math.random()*160},80%,90%);`+
            `left:${Math.random()*100}%;top:${Math.random()*100}%;`+
            `animation:_starTwinkle ${2+Math.random()*4}s ${Math.random()*5}s ease-in-out infinite;`;
        document.body.appendChild(s);
    }
}

function _spawnCursedOrbs(count){
    const cnt = Math.min(10 + count, 25);
    for(let i=0;i<cnt;i++){
        const orb = document.createElement('div');
        orb.className = 'prestige-bg-particle';
        const sz = 8 + Math.random()*16;
        orb.style.cssText = `position:fixed;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;z-index:0;`+
            `background:radial-gradient(circle,rgba(80,200,0,0.6),transparent 70%);`+
            `left:${Math.random()*100}%;top:${Math.random()*100}%;`+
            `animation:_starTwinkle ${3+Math.random()*5}s ${Math.random()*6}s ease-in-out infinite;`;
        document.body.appendChild(orb);
    }
}

function _spawnVoidCracks(count){
    const overlay = document.createElement('div');
    overlay.className = 'prestige-bg-overlay prestige-theme-fx';
    overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;'+
        'background:radial-gradient(ellipse 200px 200px at 50% 50%,rgba(80,0,160,0.4),transparent 70%);'+
        'animation:_starTwinkle 4s ease-in-out infinite;';
    document.body.appendChild(overlay);
    // Void particles
    for(let i=0;i<20+count;i++){
        const p = document.createElement('div');
        p.className = 'prestige-bg-particle';
        const sz = 1+Math.random()*3;
        p.style.cssText = `position:fixed;width:${sz}px;height:${sz}px;border-radius:50%;pointer-events:none;z-index:0;`+
            `background:rgba(${120+Math.random()*80},0,255,0.8);box-shadow:0 0 ${sz*3}px rgba(140,0,255,0.6);`+
            `left:${Math.random()*100}%;top:${Math.random()*100}%;`+
            `animation:_starTwinkle ${1+Math.random()*3}s ${Math.random()*4}s ease-in-out infinite;`;
        document.body.appendChild(p);
    }
}

function _spawnDivineRays(count){
    for(let i=0;i<6;i++){
        const ray = document.createElement('div');
        ray.className = 'prestige-bg-overlay prestige-theme-fx';
        const angle = i * 30 + Math.random()*15;
        ray.style.cssText = `position:fixed;top:0;left:50%;width:3px;height:100%;pointer-events:none;z-index:0;`+
            `background:linear-gradient(180deg,rgba(255,220,60,0.25),transparent 70%);`+
            `transform-origin:top center;transform:rotate(${angle}deg);`+
            `animation:_starTwinkle ${2+Math.random()*3}s ${Math.random()*2}s ease-in-out infinite;`;
        document.body.appendChild(ray);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// ACHIEVEMENTS
// ═══════════════════════════════════════════════════════════════════════════
const _achievements = [
    // Prestige milestones
    { id:'prest1',   trigger:'prestige',  count:1,   title:'First Step',        desc:'Complete your first Prestige.',               icon:'✦' },
    { id:'prest5',   trigger:'prestige',  count:5,   title:'Getting Warmed Up', desc:"You're just getting started, aren't you?",    icon:'🔥' },
    { id:'prest10',  trigger:'prestige',  count:10,  title:'Addicted Already?', desc:'10 prestiges. Seek help.',                    icon:'💊' },
    { id:'prest20',  trigger:'prestige',  count:20,  title:'I\'m Concerned Bro',desc:'50 would say... I\'m concerned about you bro.',icon:'😰' },
    { id:'prest50',  trigger:'prestige',  count:50,  title:'Touch Grass',       desc:'Please go touch grass or swim in the ocean.',  icon:'🌊' },
    { id:'prest100', trigger:'prestige',  count:100, title:'How Did We Get Here',desc:'How did we get here?!',                      icon:'😱' },
    { id:'prest150', trigger:'prestige',  count:150, title:'Fever Dream',       desc:"150 prestiges. This is a fever dream at this point.", icon:'💫' },
    { id:'prest200', trigger:'prestige',  count:200, title:'Mouse Killer',      desc:"Bro let your mouse rest — it's already heating up like crazy.", icon:'🖱️' },
    // Gem milestones
    { id:'gem1m',    trigger:'gems',      count:1e6,    title:'Millionaire',     desc:'Earn 1 Million gems.',              icon:'💎' },
    { id:'gem1b',    trigger:'gems',      count:1e9,    title:'Billionaire',     desc:'Earn 1 Billion gems.',              icon:'💎' },
    { id:'gem1t',    trigger:'gems',      count:1e12,   title:'Trillionaire',    desc:'Earn 1 Trillion gems.',             icon:'💎' },
    { id:'gem1qa',   trigger:'gems',      count:1e15,   title:'Quadrillionaire', desc:'Earn 1 Quadrillion gems.',          icon:'💎' },
    // Total gems ever (not current)
    { id:'click100', trigger:'clicks',    count:100,    title:'Clicking Machine','desc':'Click 100 times.',               icon:'👆' },
    { id:'click1k',  trigger:'clicks',    count:1000,   title:'Clicker Champion','desc':'Click 1,000 times.',             icon:'👆' },
    { id:'click10k', trigger:'clicks',    count:10000,  title:'No Life Detected', desc:'Click 10,000 times.',             icon:'💀' },
    // Skill & artifact
    { id:'skill1',   trigger:'skills',    count:1,      title:'Power Up',        desc:'Use a skill for the first time.',  icon:'🔮' },
    { id:'art1',     trigger:'artifacts', count:1,      title:'Relic Hunter',    desc:'Buy your first artifact.',         icon:'🏺' },
    { id:'crit1',    trigger:'supercrit', count:1,      title:'SUPER!',          desc:'Land a Super Crit.',               icon:'★' },
];

const _achievementsDone = new Set(JSON.parse(localStorage.getItem('_achDone')||'[]'));
let _totalClicks = parseInt(localStorage.getItem('_totalClicks')||'0',10);
let _totalGems   = parseInt(localStorage.getItem('_totalGems')||'0',10);
let _skillUses   = parseInt(localStorage.getItem('_skillUses')||'0',10);
let _artifactBuys= parseInt(localStorage.getItem('_artBuys')||'0',10);
let _superCrits  = parseInt(localStorage.getItem('_superCrits')||'0',10);

function _checkAchievements(trigger, value){
    _achievements.forEach(a => {
        if(a.trigger !== trigger) return;
        if(_achievementsDone.has(a.id)) return;
        if(value >= a.count){
            _achievementsDone.add(a.id);
            localStorage.setItem('_achDone', JSON.stringify([..._achievementsDone]));
            // Show achievement toast
            const box = document.createElement('div');
            box.style.cssText =
                'position:fixed;bottom:80px;right:20px;z-index:99999;'+
                'background:linear-gradient(135deg,rgba(20,10,50,0.97),rgba(10,5,24,0.98));'+
                'border:1px solid rgba(251,191,36,0.4);border-radius:16px;padding:14px 18px;'+
                'max-width:280px;box-shadow:0 12px 40px rgba(0,0,0,0.6),0 0 0 1px rgba(255,255,255,0.04);'+
                'animation:_tutBoxIn 350ms cubic-bezier(.22,.99,.32,1) forwards;color:white;';
            box.innerHTML =
                `<div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:#fbbf24;font-weight:900;margin-bottom:4px;">🏆 Achievement Unlocked</div>`+
                `<div style="font-size:16px;font-weight:900;">${a.icon} ${a.title}</div>`+
                `<div style="font-size:12px;opacity:0.65;margin-top:3px;">${a.desc}</div>`;
            document.body.appendChild(box);
            setTimeout(()=>{
                box.style.transition='opacity 500ms,transform 500ms';
                box.style.opacity='0'; box.style.transform='translateX(20px)';
                setTimeout(()=>box.remove(),520);
            }, 3500);
            try{ const s=new Audio('./assets/audio/upgrade.mp3'); s.volume=0.12; s.play(); }catch(e){}
        }
    });
}

// Hook into game events
const _origIncrementGem = incrementGem;
window.incrementGem = function(event){
    _totalClicks++;
    localStorage.setItem('_totalClicks', _totalClicks);
    _checkAchievements('clicks', _totalClicks);
    _origIncrementGem(event);
};

// Hook prestige count
function _checkPrestigeAchievements(){ _checkAchievements('prestige', prestigeCount); }
function _checkGemAchievements(g){ _totalGems = Math.max(_totalGems, g); localStorage.setItem('_totalGems',_totalGems); _checkAchievements('gems',_totalGems); }
function _checkSuperCritAchievement(){ _superCrits++; localStorage.setItem('_superCrits',_superCrits); _checkAchievements('supercrit',_superCrits); }
function _checkSkillAchievement(){ _skillUses++; localStorage.setItem('_skillUses',_skillUses); _checkAchievements('skills',_skillUses); }
function _checkArtifactAchievement(){ _artifactBuys++; localStorage.setItem('_artBuys',_artifactBuys); _checkAchievements('artifacts',_artifactBuys); }

// ═══════════════════════════════════════════════════════════════════════════
// AUTO-CLICKER — super slow passive gem clicking, speed upgradeable
// ═══════════════════════════════════════════════════════════════════════════
let _autoClickLevel = 0;
let _autoClickInterval = null;

function _autoClickRate(){ return _autoClickLevel <= 0 ? 0 : Math.max(200, 8000 - (_autoClickLevel - 1) * 300); }

function _startAutoClicker(){
    if(_autoClickInterval) clearInterval(_autoClickInterval);
    const oldOrbit = document.getElementById('_ac-orbit');
    if(oldOrbit) oldOrbit.remove();

    if(_autoClickLevel <= 0) return;
    const rate = _autoClickRate();

    // Build orbit element around gem
    const gemBox = document.querySelector('.gem-image-container');
    if(gemBox){
        const orbit = document.createElement('div');
        orbit.id = '_ac-orbit';
        orbit.style.cssText = 'position:absolute;width:100%;height:100%;top:0;left:0;pointer-events:none;z-index:15;';

        const bot = document.createElement('div');
        bot.id = '_ac-bot';
        // Scale size and emoji with level
        const size = Math.min(14 + _autoClickLevel * 2, 32);
        const emote = _autoClickLevel >= 15 ? '🤖' : _autoClickLevel >= 8 ? '⚙️' : '🤖';
        bot.textContent = emote;
        bot.style.cssText =
            `position:absolute;font-size:${size}px;left:50%;top:50%;`+
            `transform-origin:0 0;`+
            `filter:drop-shadow(0 0 ${4 + _autoClickLevel}px rgba(167,139,250,${0.4 + Math.min(_autoClickLevel*0.04,0.5)}));`+
            `animation:_acOrbit ${(rate/1000).toFixed(1)}s linear infinite;`;
        orbit.appendChild(bot);

        // Add trailing particles for higher levels
        if(_autoClickLevel >= 5){
            const trailCount = Math.min(Math.floor(_autoClickLevel / 3), 5);
            for(let i=0;i<trailCount;i++){
                const trail = document.createElement('div');
                const delay = (i / trailCount) * (rate / 1000);
                trail.style.cssText =
                    `position:absolute;width:${3+i}px;height:${3+i}px;border-radius:50%;left:50%;top:50%;`+
                    `transform-origin:0 0;opacity:${0.6 - i*0.1};`+
                    `background:rgba(167,139,250,${0.6-i*0.1});`+
                    `box-shadow:0 0 ${4+i*2}px rgba(167,139,250,0.8);`+
                    `animation:_acOrbit ${(rate/1000).toFixed(1)}s linear ${delay}s infinite;`;
                orbit.appendChild(trail);
            }
        }
        gemBox.appendChild(orbit);
    }

    _autoClickInterval = setInterval(()=>{
        if(_gamePaused) return;

        // Flash the bot icon only (no screen shake)
        const bot = document.getElementById('_ac-bot');
        if(bot){
            const flashColor = _autoClickLevel >= 10 ? '#e0c3fc' : '#c4b5fd';
            bot.style.filter = `drop-shadow(0 0 ${6+_autoClickLevel}px ${flashColor}) brightness(1.8)`;
            setTimeout(()=>{
                bot.style.filter = `drop-shadow(0 0 ${4+_autoClickLevel}px rgba(167,139,250,${0.4+Math.min(_autoClickLevel*0.04,0.5)}))`;
            }, 180);
        }

        // Gem subtle pulse — no bounce, just a glow ring expand from gem center
        const gemBox2 = document.querySelector('.gem-image-container');
        const gemImg2 = document.querySelector('.gem-image');
        if(gemBox2 && gemImg2){
            const cx = gemImg2.offsetLeft + gemImg2.offsetWidth/2;
            const cy = gemImg2.offsetTop  + gemImg2.offsetHeight/2;
            const ring = document.createElement('div');
            const sz = 24 + _autoClickLevel * 3;
            ring.style.cssText =
                `position:absolute;left:${cx}px;top:${cy}px;width:${sz}px;height:${sz}px;`+
                `border-radius:50%;border:2px solid rgba(167,139,250,0.65);pointer-events:none;z-index:16;`+
                `transform:translate(-50%,-50%) scale(0.2);`;
            gemBox2.appendChild(ring);
            ring.animate([
                {transform:'translate(-50%,-50%) scale(0.2)',opacity:0.8},
                {transform:`translate(-50%,-50%) scale(${1.5+_autoClickLevel*0.08})`,opacity:0}
            ],{duration:380,easing:'ease-out'}).onfinish=()=>ring.remove();
        }

        // Compact floating label
        try{
            const gb = document.querySelector('.gem-image-container');
            if(gb){
                const pop = document.createElement('div');
                pop.style.cssText =
                    'position:absolute;left:50%;top:26%;transform:translateX(-50%);'+
                    `color:#c4b5fd;font-size:${10+Math.min(_autoClickLevel,6)}px;font-weight:900;`+
                    'pointer-events:none;z-index:20;white-space:nowrap;'+
                    'text-shadow:0 0 6px rgba(167,139,250,0.7);';
                pop.textContent = '🤖+'+formatNum(gpc);
                pop.classList.add('fade-up');
                gb.appendChild(pop);
                setTimeout(()=>pop.remove(), 600);
            }
        }catch(e){}

        parseGem += gpc;
        gem.innerHTML = formatNum(parseGem);
        try{ _checkGemAchievements(parseGem); }catch(e){}

        const ind = document.getElementById('auto-click-indicator');
        if(ind){ ind.style.animation='none'; void ind.offsetWidth; ind.style.animation='_acPulse 0.45s ease-out forwards'; }
    }, rate);
}

// Auto-clicker appears as a special upgrade card
function _initAutoClicker(){
    try{
        const container = document.getElementById('upgrade-list') || document.getElementById('upgrades-container');
        if(!container) return;
        const card = document.createElement('div');
        card.id = 'auto-clicker-card';
        card.className = 'upgrade type-upgrade auto-clicker-upgrade';
        card.style.cssText = 'display:none;border:1px solid rgba(167,139,250,0.25);background:rgba(167,139,250,0.04);';
        card.innerHTML =
            `<div class="left-section" style="position:relative;">`+
                `<div style="font-size:28px;line-height:1;filter:drop-shadow(0 0 8px rgba(167,139,250,0.6));">🤖</div>`+
                `<div id="auto-click-indicator" style="position:absolute;bottom:-2px;right:-2px;width:9px;height:9px;`+
                    `border-radius:50%;background:#a78bfa;box-shadow:0 0 6px #a78bfa;`+
                    `animation:${_autoClickLevel>0?'_acIdlePulse 2s ease-in-out infinite':'none'};"></div>`+
            `</div>`+
            `<div class="mid-section">`+
                `<h4 style="color:#c4b5fd;">Auto Clicker</h4>`+
                `<div class="cost-info">`+
                    `<p class="cost-text"><span id="auto-click-cost">${formatNum(_autoClickCost())}</span></p>`+
                    `<img src="assets/gem.png" alt="" class="gem-img" draggable="false">`+
                `</div>`+
            `</div>`+
            `<div class="right-section" id="auto-click-level-display">`+
                `<div style="font-weight:900;">Lv ${_autoClickLevel}</div>`+
                `<div style="font-size:10px;opacity:0.65;margin-top:2px;">`+
                    ((_autoClickLevel>0)?`⚡ ${(_autoClickRate()/1000).toFixed(1)}s/click`:'Inactive')+
                `</div>`+
            `</div>`+
            `<div class="next-level-info"><p style="opacity:0.7;font-size:12px;">Passive auto-click 🤖<br>`+
                `<span style="opacity:0.55;font-size:10px;">Levels up speed each buy</span></p></div>`;
        card.onclick = _buyAutoClicker;
        container.prepend(card);
    }catch(e){}
}

function _autoClickCost(){
    // 500K base, doubles each level
    return Math.round(500_000 * Math.pow(2, _autoClickLevel));
}

function _buyAutoClicker(){
    const qty = (typeof window._getPurchaseMult === 'function') ? window._getPurchaseMult() : 1;
    const levels = qty === 'max' ? 20 : Math.max(1, parseInt(qty) || 1);
    let bought = 0;
    for(let i = 0; i < levels; i++){
        const cost = _autoClickCost();
        if(parseGem < cost) break;
        parseGem -= cost;
        _autoClickLevel++;
        bought++;
    }
    if(bought === 0){
        showToast({text:'Not enough Gems for Auto Clicker!',type:'warn',duration:1400}); return;
    }
    gem.innerHTML = formatNum(parseGem);
    _startAutoClicker();
    const costEl = document.getElementById('auto-click-cost');
    if(costEl) costEl.innerHTML = formatNum(_autoClickCost());
    const lvlEl = document.getElementById('auto-click-level-display');
    if(lvlEl) lvlEl.innerHTML = `<div style="font-weight:900;">Lv ${_autoClickLevel}</div><div style="font-size:10px;opacity:0.65;margin-top:2px;">⚡ ${(_autoClickRate()/1000).toFixed(1)}s/click</div>`;
    const ind = document.getElementById('auto-click-indicator');
    if(ind) ind.style.animation = '_acIdlePulse 2s ease-in-out infinite';
    showToast({text:`Auto Clicker Lv${_autoClickLevel} (+${bought}) — clicks every ${(_autoClickRate()/1000).toFixed(1)}s`,type:'success',duration:2000});
}

setTimeout(_initAutoClicker, 500);

// ═══════════════════════════════════════════════════════════════════════════
// ARTIFACT AURA SYSTEM — glowing rings/aura around the gem per artifact
// ═══════════════════════════════════════════════════════════════════════════
const ARTIFACT_AURA = {
    'gem-of-fortune': { color:'#fbbf24', color2:'#f59e0b', label:'Fortune' },
    'relic-amplifier':{ color:'#818cf8', color2:'#6366f1', label:'Amplifier' },
    'lucky-gem':      { color:'#34d399', color2:'#10b981', label:'Lucky' },
    'void-crystal':   { color:'#c084fc', color2:'#7c3aed', label:'Void' },
    'star-shard':     { color:'#60a5fa', color2:'#3b82f6', label:'Star' },
    'soul-ember':     { color:'#fb7185', color2:'#e11d48', label:'Soul' },
};

function _updateArtifactAura(){
    const gemBox = document.querySelector('.gem-image-container');
    const gemImg = document.querySelector('.gem-image');
    if(!gemBox || !gemImg) return;
    gemBox.querySelectorAll('.artifact-aura-ring').forEach(e=>e.remove());

    // Get gem center in container-relative coords
    const gemRect  = gemImg.getBoundingClientRect();
    const boxRect  = gemBox.getBoundingClientRect();
    const cx = gemRect.left - boxRect.left + gemRect.width  / 2;  // center x
    const cy = gemRect.top  - boxRect.top  + gemRect.height / 2;  // center y
    const baseR = gemRect.width / 2;  // radius of gem image

    const list = defaultArtifactValues.concat(typeof extraArtifactValues!=='undefined'?extraArtifactValues:[]);
    let ringIdx = 0;
    list.forEach(a => {
        const lvl = parseInt(purchasedArtifactsLevels[a.id]||0,10);
        if(lvl <= 0) return;
        const aura = ARTIFACT_AURA[a.id];
        if(!aura) return;

        const intensity = Math.min(1, lvl / 8);
        const px = (baseR + 18 + ringIdx * 22) * 2;   // diameter
        const glow = 4 + lvl * 1.5;
        const borderW = (0.8 + Math.min(lvl * 0.15, 2)).toFixed(1);
        const alpha = Math.round(35 + intensity * 70).toString(16).padStart(2,'0');
        const opacity = (0.3 + intensity * 0.35).toFixed(2);

        const ring = document.createElement('div');
        ring.className = 'artifact-aura-ring';
        // Position centered on gem, not on container
        ring.style.cssText =
            `position:absolute;`+
            `left:${cx - px/2}px;top:${cy - px/2}px;`+
            `width:${px}px;height:${px}px;`+
            `border-radius:50%;pointer-events:none;z-index:${2+ringIdx};`+
            `box-shadow:0 0 ${glow}px ${aura.color}88,0 0 ${glow*1.8}px ${aura.color}33;`+
            `border:${borderW}px solid ${aura.color}${alpha};`+
            `animation:_auraRing${ringIdx%2===0?'CW':'CCW'} ${6+ringIdx}s linear infinite;`+
            `opacity:${opacity};`;
        gemBox.appendChild(ring);
        ringIdx++;
    });
}

// Inject aura CSS keyframe once
(function(){
    if(document.getElementById('_aura-style')) return;
    const s = document.createElement('style');
    s.id = '_aura-style';
    s.textContent = `
@keyframes _auraRingCW  { 0%{ transform:translate(-50%,-50%) rotate(0deg)   } 100%{ transform:translate(-50%,-50%) rotate(360deg)  } }
@keyframes _auraRingCCW { 0%{ transform:translate(-50%,-50%) rotate(0deg)   } 100%{ transform:translate(-50%,-50%) rotate(-360deg) } }
.artifact-aura-ring{ transition:opacity 600ms ease; }
`;
    document.head.appendChild(s);
})();

// Aura and rarity are hooked directly into the buyArtifact function (below)
setTimeout(_updateArtifactAura, 800);

// ═══════════════════════════════════════════════════════════════════════════
// SKILL TREE — branching passive choices unlocked by prestige
// ═══════════════════════════════════════════════════════════════════════════
const SKILL_TREE = {
    // === Branch A: Click Power ===
    'click-mastery': {
        name: 'Click Mastery', desc: '+20% click damage permanently.',
        cost: 3, branch: 'A', tier: 1, icon: '⚡',
        effect: () => { window._stClickMult = (window._stClickMult || 1) * 1.20; recomputeArtifactMultiplierAndApply(); }
    },
    'crit-precision': {
        name: 'Crit Precision', desc: '+5% crit chance permanently.',
        cost: 5, branch: 'A', tier: 2, req: 'click-mastery', icon: '🎯',
        effect: () => { window._stCritBonus = (window._stCritBonus || 0) + 0.05; artifactCritBonus += 0.05; critChance = artifactCritBonus + skillCritBonus; updateCritDisplay(); }
    },
    'lethal-blow': {
        name: 'Lethal Blow', desc: 'Crits deal 3× instead of 2×.',
        cost: 6, branch: 'A', tier: 3, req: 'crit-precision', icon: '💥',
        effect: () => { window._stLethalBlow = true; critMultiplier = Math.max(critMultiplier, 3); }
    },
    'devastating-strike': {
        name: 'Devastating Strike', desc: 'Super Crits deal 5× damage (instead of 3×).',
        cost: 9, branch: 'A', tier: 4, req: 'lethal-blow', icon: '💢',
        effect: () => { window._stSuperCritMult = 5; }
    },
    'shatter-point': {
        name: 'Shatter Point', desc: '+10% crit chance and super crits have 15% chance to chain.',
        cost: 12, branch: 'A', tier: 5, req: 'devastating-strike', icon: '⚔️',
        effect: () => { window._stCritBonus = (window._stCritBonus || 0) + 0.10; window._stChainSuper = 0.15; artifactCritBonus += 0.10; critChance = artifactCritBonus + skillCritBonus; updateCritDisplay(); }
    },
    'godslayer': {
        name: 'Godslayer', desc: 'Clicks have a 2% chance to instantly earn 10× GPS.',
        cost: 15, branch: 'A', tier: 6, req: 'shatter-point', icon: '👑',
        effect: () => { window._stGodslayer = true; }
    },

    // === Branch B: Passive Income ===
    'idle-engine': {
        name: 'Idle Engine', desc: '+25% Money/s permanently.',
        cost: 3, branch: 'B', tier: 1, icon: '⚙️',
        effect: () => { window._stGpsMult = (window._stGpsMult || 1) * 1.25; recomputeArtifactMultiplierAndApply(); }
    },
    'overflow-tap': {
        name: 'Overflow Tap', desc: 'Each click also gains 8% of Money/s.',
        cost: 4, branch: 'B', tier: 2, req: 'idle-engine', icon: '🌊',
        effect: () => { window._stOverflowTap = true; }
    },
    'perpetual-flow': {
        name: 'Perpetual Flow', desc: 'Unlock cost multiplier grows 10% slower each prestige.',
        cost: 8, branch: 'B', tier: 3, req: 'overflow-tap', icon: '♾️',
        effect: () => { window._stSlowCostScaling = true; }
    },
    'golden-touch': {
        name: 'Golden Touch', desc: '+50% GPS and each click gives an extra 1% of current GPS.',
        cost: 10, branch: 'B', tier: 4, req: 'perpetual-flow', icon: '🪙',
        effect: () => { window._stGpsMult = (window._stGpsMult || 1) * 1.50; window._stGoldenTouch = true; recomputeArtifactMultiplierAndApply(); }
    },
    'wealth-fountain': {
        name: 'Wealth Fountain', desc: 'Every second, gain 2% of your current Gems as bonus.',
        cost: 12, branch: 'B', tier: 5, req: 'golden-touch', icon: '💧',
        effect: () => { window._stWealthFountain = true; }
    },
    'omnipresence': {
        name: 'Omnipresence', desc: 'Passive income also applies to clicks (clicks deal +25% of GPS).',
        cost: 18, branch: 'B', tier: 6, req: 'wealth-fountain', icon: '🌀',
        effect: () => { window._stOmnipresence = true; }
    },

    // === Branch C: Prestige ===
    'fast-ascend': {
        name: 'Fast Ascend', desc: 'Prestige threshold −15%.',
        cost: 3, branch: 'C', tier: 1, icon: '✦',
        effect: () => { window._stPrestigeDiscount = (window._stPrestigeDiscount || 0) + 0.15; }
    },
    'relic-finder': {
        name: 'Relic Finder', desc: '+2 bonus relics per prestige.',
        cost: 5, branch: 'C', tier: 2, req: 'fast-ascend', icon: '💎',
        effect: () => { window._stBonusRelics = (window._stBonusRelics || 0) + 2; }
    },
    'echo-cycle': {
        name: 'Echo Cycle', desc: '+5% all income per prestige count.',
        cost: 7, branch: 'C', tier: 3, req: 'relic-finder', icon: '🔄',
        effect: () => { window._stEchoBonus = (window._stEchoBonus || 0) + 0.05; recomputeArtifactMultiplierAndApply(); }
    },
    'prestige-mastery': {
        name: 'Prestige Mastery', desc: 'Gain +1 Echo on each prestige (even before P15).',
        cost: 10, branch: 'C', tier: 4, req: 'echo-cycle', icon: '🌟',
        effect: () => { window._stExtraEcho = true; }
    },
    'legacy-of-power': {
        name: 'Legacy of Power', desc: '+20% all income per 10 prestiges (multiplicative).',
        cost: 14, branch: 'C', tier: 5, req: 'prestige-mastery', icon: '🏛️',
        effect: () => { window._stLegacyPower = true; }
    },
    'transcendence': {
        name: 'Transcendence', desc: 'Prestige no longer resets upgrade levels (keeps them).',
        cost: 20, branch: 'C', tier: 6, req: 'legacy-of-power', icon: '✨',
        effect: () => { window._stTranscend = true; }
    },

    // === Branch D: Artifact Synergy ===
    'artifact-affinity': {
        name: 'Artifact Affinity', desc: '+15% artifact effect.',
        cost: 3, branch: 'D', tier: 1, icon: '🏺',
        effect: () => { window._stArtifactEff = (window._stArtifactEff || 1) * 1.15; recomputeArtifactMultiplierAndApply(); }
    },
    'rarity-embrace': {
        name: 'Rarity Embrace', desc: '+5% chance for higher rarity artifacts.',
        cost: 5, branch: 'D', tier: 2, req: 'artifact-affinity', icon: '⭐',
        effect: () => { window._stRarityBoost = true; }
    },
    'relic-empowerment': {
        name: 'Relic Empowerment', desc: '+1 relic per prestige per artifact level (sum).',
        cost: 7, branch: 'D', tier: 3, req: 'rarity-embrace', icon: '💠',
        effect: () => { window._stRelicPerArtifact = true; }
    },
    'ancient-catalyst': {
        name: 'Ancient Catalyst', desc: 'Artifacts give +0.2% GPS per level (global).',
        cost: 10, branch: 'D', tier: 4, req: 'relic-empowerment', icon: '🔮',
        effect: () => { window._stAncientCatalyst = true; recomputeArtifactMultiplierAndApply(); }
    },
    'soul-bound': {
        name: 'Soul Bound', desc: 'Artifacts provide 0.5% crit chance per level.',
        cost: 12, branch: 'D', tier: 5, req: 'ancient-catalyst', icon: '🔗',
        effect: () => { window._stSoulBound = true; recomputeArtifactMultiplierAndApply(); }
    },
    'eternal-legacy': {
        name: 'Eternal Legacy', desc: 'Artifact multipliers are squared (x²).',
        cost: 18, branch: 'D', tier: 6, req: 'soul-bound', icon: '♾️',
        effect: () => { window._stEternalLegacy = true; recomputeArtifactMultiplierAndApply(); }
    },

    // === Branch E: Echo Mastery (requires Echo system) ===
    'echo-awareness': {
        name: 'Echo Awareness', desc: 'Start with 1 free Echo.',
        cost: 3, branch: 'E', tier: 1, icon: '🌀',
        effect: () => { if (typeof prestigeEchoes !== 'undefined') { prestigeEchoes++; localStorage.setItem('prestigeEchoes', JSON.stringify(prestigeEchoes)); } }
    },
    'echo-cascade': {
        name: 'Echo Cascade', desc: 'Echo upgrades cost 1 less (minimum 1).',
        cost: 6, branch: 'E', tier: 2, req: 'echo-awareness', icon: '💧',
        effect: () => { window._stEchoDiscount = 1; }
    },
    'harmonic-resonance': {
        name: 'Harmonic Resonance', desc: 'Echo Growth bonus increased by +1% per Echo.',
        cost: 9, branch: 'E', tier: 3, req: 'echo-cascade', icon: '🎵',
        effect: () => { window._stEchoGrowthBonus = 0.01; }
    },
    'fractal-power': {
        name: 'Fractal Power', desc: 'Each Echo gives +2% to Global Income instead of +1%.',
        cost: 12, branch: 'E', tier: 4, req: 'harmonic-resonance', icon: '🔁',
        effect: () => { window._stEchoGrowthMult = 0.02; }
    },
    'echo-ascension': {
        name: 'Echo Ascension', desc: 'Gain 1 Echo every 10 prestiges (beyond P15).',
        cost: 15, branch: 'E', tier: 5, req: 'fractal-power', icon: '🌌',
        effect: () => { window._stEchoAscend = true; }
    },
    'eternal-echo': {
        name: 'Eternal Echo', desc: 'Echo upgrades now provide double the listed bonus.',
        cost: 20, branch: 'E', tier: 6, req: 'echo-ascension', icon: '∞',
        effect: () => { window._stEternalEcho = true; applyEchoEffects(); recomputeArtifactMultiplierAndApply(); }
    }
};
const _skillTreeUnlocked = new Set(JSON.parse(localStorage.getItem('_stUnlocked')||'[]'));

function _applySkillTreeEffects() {
    // Reset all skill tree window vars before re-applying
    window._stClickMult = 1;
    window._stGpsMult = 1;
    window._stCritBonus = 0;
    window._stOverflowTap = false;
    window._stSlowCostScaling = false;
    window._stLethalBlow = false;
    window._stSuperCritMult = 3;
    window._stChainSuper = 0;
    window._stGodslayer = false;
    window._stGoldenTouch = false;
    window._stWealthFountain = false;
    window._stOmnipresence = false;
    window._stPrestigeDiscount = 0;
    window._stBonusRelics = 0;
    window._stEchoBonus = 0;
    window._stExtraEcho = false;
    window._stLegacyPower = false;
    window._stTranscend = false;
    window._stArtifactEff = 1;
    window._stRarityBoost = false;
    window._stRelicPerArtifact = false;
    window._stAncientCatalyst = false;
    window._stSoulBound = false;
    window._stEternalLegacy = false;
    window._stEchoDiscount = 0;
    window._stEchoGrowthBonus = 0;
    window._stEchoGrowthMult = 0.01;
    window._stEchoAscend = false;
    window._stEternalEcho = false;

    // Re-apply each unlocked node's effect
    _skillTreeUnlocked.forEach(id => {
        const node = SKILL_TREE[id];
        if (!node) return;
        try {
            // Use switch for better readability, but you can also call node.effect()
            // I'll use node.effect() directly if defined, else manual
            if (node.effect) node.effect();
            else {
                // Manual handling for new nodes that don't have effect defined yet
                switch (id) {
                    case 'devastating-strike': window._stSuperCritMult = 5; break;
                    case 'shatter-point': window._stCritBonus += 0.10; window._stChainSuper = 0.15; artifactCritBonus += 0.10; critChance = artifactCritBonus + skillCritBonus; updateCritDisplay(); break;
                    case 'godslayer': window._stGodslayer = true; break;
                    case 'golden-touch': window._stGpsMult *= 1.50; window._stGoldenTouch = true; recomputeArtifactMultiplierAndApply(); break;
                    case 'wealth-fountain': window._stWealthFountain = true; break;
                    case 'omnipresence': window._stOmnipresence = true; break;
                    case 'prestige-mastery': window._stExtraEcho = true; break;
                    case 'legacy-of-power': window._stLegacyPower = true; break;
                    case 'transcendence': window._stTranscend = true; break;
                    case 'artifact-affinity': window._stArtifactEff *= 1.15; recomputeArtifactMultiplierAndApply(); break;
                    case 'rarity-embrace': window._stRarityBoost = true; break;
                    case 'relic-empowerment': window._stRelicPerArtifact = true; break;
                    case 'ancient-catalyst': window._stAncientCatalyst = true; recomputeArtifactMultiplierAndApply(); break;
                    case 'soul-bound': window._stSoulBound = true; recomputeArtifactMultiplierAndApply(); break;
                    case 'eternal-legacy': window._stEternalLegacy = true; recomputeArtifactMultiplierAndApply(); break;
                    case 'echo-awareness': if (typeof prestigeEchoes !== 'undefined') { prestigeEchoes++; localStorage.setItem('prestigeEchoes', JSON.stringify(prestigeEchoes)); updateEchoButtonDisplay();} break;
                    case 'echo-cascade': window._stEchoDiscount = 1; break;
                    case 'harmonic-resonance': window._stEchoGrowthBonus = 0.01; break;
                    case 'fractal-power': window._stEchoGrowthMult = 0.02; break;
                    case 'echo-ascension': window._stEchoAscend = true; break;
                    case 'eternal-echo': window._stEternalEcho = true; applyEchoEffects(); recomputeArtifactMultiplierAndApply(); break;
                }
            }
        } catch (e) { console.warn('Error applying skill tree effect for', id, e); }
    });

    // After all unlocks, recompute any derived stats
    setTimeout(() => {
        recomputeArtifactMultiplierAndApply();
    }, 100);
}
setTimeout(_applySkillTreeEffects, 500);

function _canUnlockSkillNode(id){
    const node = SKILL_TREE[id];
    if(!node || _skillTreeUnlocked.has(id)) return false;
    if(node.req && !_skillTreeUnlocked.has(node.req)) return false;
    const relicCount = _parseFormattedNum(document.getElementById('relic')?.innerHTML||'0');
    return relicCount >= node.cost;
}

function _unlockSkillNode(id){
    if(!_canUnlockSkillNode(id)) return;
    const node = SKILL_TREE[id];
    const relicEl = document.getElementById('relic');
    const cur = _parseFormattedNum(relicEl?.innerHTML||'0');
    if(relicEl) relicEl.innerHTML = formatNum(cur - node.cost);
    _skillTreeUnlocked.add(id);
    localStorage.setItem('_stUnlocked', JSON.stringify([..._skillTreeUnlocked]));
    try{ node.effect(); }catch(e){}

    // Play unlock ding sound
    try{
        const ac = new (window.AudioContext||window.webkitAudioContext)();
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.connect(gain); gain.connect(ac.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, ac.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ac.currentTime + 0.08);
        osc.frequency.exponentialRampToValueAtTime(1100, ac.currentTime + 0.18);
        gain.gain.setValueAtTime(0.18, ac.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.4);
        osc.start(ac.currentTime);
        osc.stop(ac.currentTime + 0.4);
    }catch(e){}

    // Re-apply ALL effects so prices update immediately
    _applySkillTreeEffects();
    try{ _rescaleSkillCosts(); }catch(e){}
    try{ formatAllCostDisplays(); }catch(e){}

    // Update relic display in skill tree header
    const newRelicCount = _parseFormattedNum(document.getElementById('relic')?.innerHTML || '0');
    const rd = document.getElementById('st-relic-display');
    if(rd) rd.textContent = `💎 ${formatNum(newRelicCount)} Relics`;

    // Trigger the pan/zoom canvas re-render via stored render fn
    // Note: click handler also calls render(), so we only need one call
    // The click handler in _stInitPanZoom calls render() after _unlockSkillNode returns

    // Show unlock popup floating above viewport (fixed position)
    try{
        const nodeEl = document.getElementById(`st-n-${id}`);
        if(nodeEl){
            const rect = nodeEl.getBoundingClientRect();
            const popup = document.createElement('div');
            popup.style.cssText = `position:fixed;left:${rect.left + rect.width/2}px;top:${rect.top - 36}px;
                transform:translateX(-50%);
                background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;
                font-size:12px;font-weight:900;border-radius:8px;padding:4px 12px;
                white-space:nowrap;pointer-events:none;z-index:2147483647;
                animation:_tutIn 200ms ease forwards;box-shadow:0 4px 16px rgba(124,58,237,0.5);`;
            popup.textContent = `✓ ${node.name} Unlocked!`;
            document.body.appendChild(popup);
            setTimeout(()=>{
                popup.style.transition='opacity 300ms, transform 300ms';
                popup.style.opacity='0';
                popup.style.transform='translateX(-50%) translateY(-10px)';
                setTimeout(()=>popup.remove(), 320);
            }, 1400);
        }
    }catch(e){}
}

// ═══════════════════════════════════════════════════════════════
// SKILL TREE — Gem Constellation Pan & Zoom
// Nodes are arranged in the shape of a faceted gem / diamond
// ═══════════════════════════════════════════════════════════════

const _BRANCH_META = {
    A: { name: 'Click Power',      icon: '⚡', color: '#f59e0b', rgb: '245,158,11'  },
    B: { name: 'Passive Income',   icon: '⚙️', color: '#34d399', rgb: '52,211,153'  },
    C: { name: 'Prestige',         icon: '✦',  color: '#c084fc', rgb: '192,132,252' },
    D: { name: 'Artifact Synergy', icon: '🏺', color: '#60a5fa', rgb: '96,165,250'  },
    E: { name: 'Echo Mastery',     icon: '🌀', color: '#f472b6', rgb: '244,114,182' },
};

// GEM CONSTELLATION LAYOUT
// The nodes are placed so they collectively draw the outline + facets of a gemstone.
// Viewed from above, a classic cut gem looks like this (8-point faceted diamond):
//
//          ●  top apex  (tier-1 of branch C)
//        ● ● ● upper facet row (tiers 1 of A,B,D,E)
//      ●   ●   ● mid-left / mid / mid-right
//    ●   ●   ●   ● wide girdle row
//      ●   ●   ● lower girdle taper
//        ● ● ● keel row
//          ●  bottom culet
//
// Branch mapping:
//  C = center spine (top apex down)
//  A = upper-left facet
//  E = upper-right facet
//  B = lower-left facet
//  D = lower-right facet

function _stGetNodePositions(){
    // Sort each branch by tier
    const byBranch = {};
    Object.entries(SKILL_TREE).forEach(([id,node])=>{
        if(!byBranch[node.branch]) byBranch[node.branch] = [];
        byBranch[node.branch].push([id, node]);
    });
    for(const b in byBranch) byBranch[b].sort(([,a],[,b])=>a.tier-b.tier);

    const pos = {};
    const S = 130; // base spacing unit

    // Branch C — vertical center spine
    // tiers go top to bottom: each step down by S*1.3
    const cNodes = byBranch['C'] || [];
    cNodes.forEach(([id,n], i)=>{
        pos[id] = { x: 0, y: -S*2.6 + i*S*1.3 };
    });

    // Branch A — upper-left diagonal (NW direction from center)
    const aNodes = byBranch['A'] || [];
    aNodes.forEach(([id,n], i)=>{
        const t = (i+1)/(aNodes.length+1);
        pos[id] = { x: -S*(1.8 + i*0.7), y: -S*1.5 + i*S*0.55 };
    });

    // Branch E — upper-right diagonal (NE direction)
    const eNodes = byBranch['E'] || [];
    eNodes.forEach(([id,n], i)=>{
        pos[id] = { x: S*(1.8 + i*0.7), y: -S*1.5 + i*S*0.55 };
    });

    // Branch B — lower-left diagonal (SW direction)
    const bNodes = byBranch['B'] || [];
    bNodes.forEach(([id,n], i)=>{
        pos[id] = { x: -S*(1.4 + i*0.55), y: S*0.5 + i*S*0.9 };
    });

    // Branch D — lower-right diagonal (SE direction)
    const dNodes = byBranch['D'] || [];
    dNodes.forEach(([id,n], i)=>{
        pos[id] = { x: S*(1.4 + i*0.55), y: S*0.5 + i*S*0.9 };
    });

    return pos;
}

function showSkillTree(){
    let ov = document.getElementById('_st-overlay');
    if(!ov){
        ov = document.createElement('div');
        ov.id = '_st-overlay';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(4,2,14,0.93);backdrop-filter:blur(20px);display:flex;align-items:center;justify-content:center;';
        document.body.appendChild(ov);
        ov.addEventListener('click', e=>{ if(e.target===ov) _closeSkillTree(); });
    }
    ov.style.display = 'flex';

    const relicCount = _parseFormattedNum(document.getElementById('relic')?.innerHTML || '0');

    const legendHtml = Object.entries(_BRANCH_META).map(([,bm])=>
        `<span style="display:inline-flex;align-items:center;gap:4px;color:${bm.color};font-size:11px;font-weight:800;">${bm.icon} ${bm.name}</span>`
    ).join('<span style="color:rgba(255,255,255,0.1);margin:0 5px;">|</span>');

    ov.innerHTML = `
    <div style="width:min(1100px,96vw);height:min(88vh,720px);
        background:linear-gradient(160deg,rgba(10,5,24,0.97),rgba(5,2,14,0.99));
        border:1px solid rgba(192,132,252,0.2);border-radius:20px;
        display:flex;flex-direction:column;overflow:hidden;
        box-shadow:0 32px 90px rgba(0,0,0,0.85),0 0 0 1px rgba(255,255,255,0.03);">

        <!-- Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;
            padding:14px 20px;border-bottom:1px solid rgba(192,132,252,0.1);flex-shrink:0;
            background:rgba(8,4,22,0.6);backdrop-filter:blur(12px);">
            <div style="display:flex;align-items:center;gap:12px;">
                <span style="font-size:22px;filter:drop-shadow(0 0 12px rgba(192,132,252,0.8));">💎</span>
                <div>
                    <h2 style="margin:0;font-size:17px;font-weight:900;color:#e0d0ff;letter-spacing:0.3px;">Skill Constellation</h2>
                    <p style="margin:2px 0 0;font-size:10px;color:rgba(255,255,255,0.28);letter-spacing:0.5px;">DRAG TO EXPLORE · SCROLL TO ZOOM</p>
                </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
                <div id="st-relic-display" style="
                    background:rgba(251,191,36,0.1);border:1px solid rgba(251,191,36,0.28);
                    border-radius:12px;padding:6px 16px;font-size:14px;font-weight:900;color:#fbbf24;
                    box-shadow:0 0 20px rgba(251,191,36,0.1);">
                    💎 ${formatNum(relicCount)} Relics
                </div>
                <button onclick="_closeSkillTree()" style="
                    width:34px;height:34px;background:rgba(255,255,255,0.05);
                    border:1px solid rgba(255,255,255,0.1);border-radius:10px;
                    color:rgba(255,255,255,0.6);font-size:16px;cursor:pointer;
                    font-family:inherit;display:flex;align-items:center;justify-content:center;
                    transition:background 130ms,color 130ms;">✕</button>
            </div>
        </div>

        <!-- Legend -->
        <div style="display:flex;align-items:center;justify-content:center;gap:4px;
            padding:7px 20px;border-bottom:1px solid rgba(255,255,255,0.04);flex-shrink:0;
            background:rgba(255,255,255,0.01);overflow-x:auto;">
            ${legendHtml}
        </div>

        <!-- Canvas viewport -->
        <div id="st-viewport" style="flex:1;position:relative;overflow:hidden;cursor:grab;
            background:radial-gradient(ellipse 900px 700px at 50% 50%,rgba(120,60,200,0.04),transparent 70%);">
            <canvas id="st-canvas" style="position:absolute;top:0;left:0;pointer-events:none;"></canvas>
            <div id="st-nodes-layer" style="position:absolute;top:0;left:0;width:0;height:0;pointer-events:none;"></div>
        </div>
    </div>`;

    requestAnimationFrame(()=> _stInitPanZoom(relicCount));
}

function _closeSkillTree(){
    const ov = document.getElementById('_st-overlay');
    if(!ov) return;
    ov.style.transition = 'opacity 200ms';
    ov.style.opacity = '0';
    setTimeout(()=>{ ov.style.display='none'; ov.style.opacity=''; ov.style.transition=''; window._stRender=null; }, 220);
}

function _stInitPanZoom(relicCount){
    const viewport   = document.getElementById('st-viewport');
    const canvas     = document.getElementById('st-canvas');
    const nodesLayer = document.getElementById('st-nodes-layer');
    if(!viewport||!canvas||!nodesLayer) return;

    const W = viewport.clientWidth, H = viewport.clientHeight;
    canvas.width = W; canvas.height = H;

    let panX = W/2, panY = H/2, zoom = 0.78;
    const MIN_Z = 0.2, MAX_Z = 2.5;
    const NW = 110, NH = 84; // node logical width/height

    const nodePos = _stGetNodePositions();

    // ── Build DOM nodes ──────────────────────────────────
    nodesLayer.innerHTML = '';
    nodesLayer.style.pointerEvents = 'none';
    const nodeEls = {};

    Object.entries(SKILL_TREE).forEach(([id,node])=>{
        const bm = _BRANCH_META[node.branch]||{color:'#fff',rgb:'255,255,255'};
        const el = document.createElement('div');
        el.id = `st-n-${id}`;
        // Hexagonal gem facet shape
        el.style.cssText = `
            position:absolute;
            clip-path:polygon(50% 0%,93% 20%,100% 58%,72% 96%,28% 96%,0% 58%,7% 20%);
            background:rgba(20,10,40,0.9);
            display:flex;flex-direction:column;align-items:center;justify-content:center;
            padding:8px 5px;gap:1px;box-sizing:border-box;text-align:center;
            pointer-events:auto;user-select:none;
            transition:filter 250ms,opacity 220ms,background 220ms;
            transform-origin:center center;
        `;
        el.innerHTML = `
            <div class="st-ni" style="font-size:17px;line-height:1;pointer-events:none;">${node.icon}</div>
            <div class="st-nn" style="font-weight:900;color:#fff;font-size:9.5px;line-height:1.2;pointer-events:none;letter-spacing:0.2px;">${node.name}</div>
            <div class="st-nd" style="color:rgba(255,255,255,0.38);font-size:7.5px;line-height:1.25;padding:0 4px;pointer-events:none;">${node.desc}</div>
            <div class="st-nc" style="font-weight:900;font-size:9px;padding:1px 5px;pointer-events:none;margin-top:1px;">💎 ${node.cost}</div>`;

        el.addEventListener('click', ()=>{
            if(_skillTreeUnlocked.has(id)) return;
            if(node.req && !_skillTreeUnlocked.has(node.req)) return;
            _unlockSkillNode(id);
            const rc2 = _parseFormattedNum(document.getElementById('relic')?.innerHTML||'0');
            const rd  = document.getElementById('st-relic-display');
            if(rd) rd.textContent = `💎 ${formatNum(rc2)} Relics`;
            render();
        });
        el.addEventListener('mouseenter', ()=>{
            if(!_skillTreeUnlocked.has(id) && (!node.req||_skillTreeUnlocked.has(node.req)))
                el.style.transform = 'scale(1.12)';
        });
        el.addEventListener('mouseleave', ()=>{ el.style.transform=''; });

        nodesLayer.appendChild(el);
        nodeEls[id] = el;
    });

    // ── Render ──────────────────────────────────────────
    function render(){
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.save();
        ctx.translate(panX, panY);
        ctx.scale(zoom, zoom);

        // Draw gem outline silhouette (faint) as background guide
        const gemPath = [
            [0,-320],[300,-180],[320,0],[180,280],[-180,280],[-320,0],[-300,-180]
        ];
        ctx.beginPath();
        ctx.moveTo(gemPath[0][0],gemPath[0][1]);
        gemPath.slice(1).forEach(([x,y])=>ctx.lineTo(x,y));
        ctx.closePath();
        ctx.strokeStyle='rgba(192,132,252,0.04)';
        ctx.lineWidth=60;
        ctx.stroke();
        ctx.strokeStyle='rgba(192,132,252,0.06)';
        ctx.lineWidth=1.5;
        ctx.stroke();

        // Connection lines
        Object.entries(SKILL_TREE).forEach(([id,node])=>{
            if(!node.req) return;
            const from = nodePos[node.req], to = nodePos[id];
            if(!from||!to) return;
            const unlocked    = _skillTreeUnlocked.has(id);
            const reqUnlocked = _skillTreeUnlocked.has(node.req);
            const bm = _BRANCH_META[node.branch];

            const grad = ctx.createLinearGradient(from.x,from.y,to.x,to.y);
            if(reqUnlocked&&unlocked){
                grad.addColorStop(0,bm.color+'ee'); grad.addColorStop(1,bm.color+'aa');
            } else if(reqUnlocked){
                grad.addColorStop(0,bm.color+'88'); grad.addColorStop(1,bm.color+'22');
            } else {
                grad.addColorStop(0,'rgba(255,255,255,0.09)');
                grad.addColorStop(1,'rgba(255,255,255,0.03)');
            }

            ctx.beginPath();
            ctx.setLineDash(!reqUnlocked ? [5,5] : []);
            ctx.strokeStyle = grad;
            ctx.lineWidth   = (!reqUnlocked) ? 1 : reqUnlocked&&unlocked ? 2.5 : 1.8;

            // Straight line between node centers
            const fx=from.x, fy=from.y, tx=to.x, ty=to.y;
            const ang = Math.atan2(ty-fy,tx-fx);
            const r = NH*0.5;
            ctx.moveTo(fx + Math.cos(ang)*r, fy + Math.sin(ang)*r);
            ctx.lineTo(tx - Math.cos(ang)*r, ty - Math.sin(ang)*r);
            ctx.stroke();
            ctx.setLineDash([]);

            // Pulse dot on unlocked connections
            if(reqUnlocked){
                const mx=(fx+tx)/2, my=(fy+ty)/2;
                ctx.beginPath(); ctx.arc(mx,my,3,0,Math.PI*2);
                ctx.fillStyle=bm.color+(unlocked?'ff':'88'); ctx.fill();
            }
        });

        ctx.restore();

        // Position + style DOM nodes
        const rc = _parseFormattedNum(document.getElementById('relic')?.innerHTML||'0');
        Object.entries(SKILL_TREE).forEach(([id,node])=>{
            const p=nodePos[id], el=nodeEls[id];
            if(!p||!el) return;
            const nw=NW*zoom, nh=NH*zoom;
            el.style.left = (panX + p.x*zoom - nw/2) + 'px';
            el.style.top  = (panY + p.y*zoom - nh/2) + 'px';
            el.style.width  = nw+'px';
            el.style.height = nh+'px';

            const unlocked  = _skillTreeUnlocked.has(id);
            const reqMet    = !node.req || _skillTreeUnlocked.has(node.req);
            const canAfford = rc >= node.cost;
            const locked    = !unlocked && !reqMet;
            const bm        = _BRANCH_META[node.branch];
            const nc        = el.querySelector('.st-nc');
            const ni        = el.querySelector('.st-ni');

            if(unlocked){
                el.style.background = `linear-gradient(155deg,rgba(${bm.rgb},0.35),rgba(${bm.rgb},0.12))`;
                el.style.filter     = `drop-shadow(0 0 12px rgba(${bm.rgb},0.7)) drop-shadow(0 0 4px rgba(${bm.rgb},0.5))`;
                el.style.opacity    = '1'; el.style.cursor='default';
                if(ni) ni.style.filter=`drop-shadow(0 0 6px ${bm.color})`;
                if(nc){ nc.style.color='#4ade80'; nc.textContent='✓'; }
            } else if(locked){
                el.style.background = 'rgba(15,8,32,0.85)';
                el.style.filter     = 'grayscale(0.8) brightness(0.5)';
                el.style.opacity    = '0.4'; el.style.cursor='not-allowed';
                if(nc){ nc.style.color='rgba(255,255,255,0.25)'; nc.textContent='🔒'; }
            } else if(canAfford){
                el.style.background = `linear-gradient(155deg,rgba(${bm.rgb},0.22),rgba(${bm.rgb},0.08))`;
                el.style.filter     = `drop-shadow(0 0 10px rgba(${bm.rgb},0.55))`;
                el.style.opacity    = '1'; el.style.cursor='pointer';
                if(ni) ni.style.filter=`drop-shadow(0 0 5px ${bm.color})`;
                if(nc){ nc.style.color='#fbbf24'; nc.textContent=`💎 ${node.cost}`; }
            } else {
                el.style.background = 'rgba(40,10,15,0.9)';
                el.style.filter     = 'drop-shadow(0 0 5px rgba(239,68,68,0.3))';
                el.style.opacity    = '0.72'; el.style.cursor='pointer';
                if(ni) ni.style.filter='none';
                if(nc){ nc.style.color='#ef4444'; nc.textContent=`💎 ${node.cost}`; }
            }
        });
    }

    render();
    window._stRender = render;

    // ── Pan (mouse) ─────────────────────────────────────
    let drag=false, lx=0, ly=0;
    viewport.addEventListener('mousedown', e=>{
        if(e.target!==viewport&&e.target!==canvas) return;
        drag=true; lx=e.clientX; ly=e.clientY;
        viewport.style.cursor='grabbing';
    });
    window.addEventListener('mousemove', e=>{
        if(!drag) return;
        panX+=e.clientX-lx; panY+=e.clientY-ly; lx=e.clientX; ly=e.clientY; render();
    });
    window.addEventListener('mouseup', ()=>{ drag=false; if(viewport) viewport.style.cursor='grab'; });

    // ── Pan (touch) ──────────────────────────────────────
    let ltx=0,lty=0,ltd=0;
    viewport.addEventListener('touchstart',e=>{
        if(e.touches.length===1){ltx=e.touches[0].clientX;lty=e.touches[0].clientY;}
        if(e.touches.length===2) ltd=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
        e.preventDefault();
    },{passive:false});
    viewport.addEventListener('touchmove',e=>{
        if(e.touches.length===1){panX+=e.touches[0].clientX-ltx;panY+=e.touches[0].clientY-lty;ltx=e.touches[0].clientX;lty=e.touches[0].clientY;}
        if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);zoom=Math.min(MAX_Z,Math.max(MIN_Z,zoom+(d-ltd)*0.005));ltd=d;}
        render(); e.preventDefault();
    },{passive:false});

    // ── Zoom (wheel) ─────────────────────────────────────
    viewport.addEventListener('wheel',e=>{
        e.preventDefault();
        const r=viewport.getBoundingClientRect();
        const mx=e.clientX-r.left, my=e.clientY-r.top;
        const dz=e.deltaY<0?1.12:0.9;
        const nz=Math.min(MAX_Z,Math.max(MIN_Z,zoom*dz));
        panX=mx-(mx-panX)*(nz/zoom); panY=my-(my-panY)*(nz/zoom); zoom=nz; render();
    },{passive:false});

    // ── Resize ────────────────────────────────────────────
    new ResizeObserver(()=>{ canvas.width=viewport.clientWidth; canvas.height=viewport.clientHeight; render(); }).observe(viewport);
}

window.showSkillTree    = showSkillTree;
window._closeSkillTree  = _closeSkillTree;
window._unlockSkillNode = _unlockSkillNode;

// Skill tree bonuses are applied directly in recomputeArtifactMultiplierAndApply
// via window._stClickMult, window._stGpsMult etc. — no wrapper needed

// ═══════════════════════════════════════════════════════════════════════════
// ARTIFACT RARITY + DROP SYSTEM
// ═══════════════════════════════════════════════════════════════════════════
const RARITY = {
    COMMON:    { name:'Common',    color:'#9ca3af', chance:0.60, bonusMult:1.0, glow:'rgba(156,163,175,0.3)' },
    UNCOMMON:  { name:'Uncommon',  color:'#34d399', chance:0.25, bonusMult:1.15, glow:'rgba(52,211,153,0.4)' },
    RARE:      { name:'Rare',      color:'#60a5fa', chance:0.10, bonusMult:1.35, glow:'rgba(96,165,250,0.5)' },
    EPIC:      { name:'Epic',      color:'#c084fc', chance:0.04, bonusMult:1.60, glow:'rgba(192,132,252,0.6)' },
    LEGENDARY: { name:'Legendary', color:'#fbbf24', chance:0.01, bonusMult:2.00, glow:'rgba(251,191,36,0.8)' },
};
const _artifactRarities = JSON.parse(localStorage.getItem('_artRarities')||'{}');

function _rollRarity(){
    const r = Math.random();
    let cumulative = 0;
    for(const [key, data] of Object.entries(RARITY)){
        cumulative += data.chance;
        if(r <= cumulative) return key;
    }
    return 'COMMON';
}

// Rarity rolled directly inside buyArtifact function (below exports)

function _showRarityPopup(title, rarity, r){
    const rarityName = rarity.charAt(0) + rarity.slice(1).toLowerCase();
    const icon = {LEGENDARY:'🌟',EPIC:'💫',RARE:'💎',UNCOMMON:'🔷',COMMON:'⬜'}[rarity]||'✦';
    const stars = {LEGENDARY:5,EPIC:4,RARE:3,UNCOMMON:2,COMMON:1}[rarity]||1;
    const starStr = '★'.repeat(stars)+'☆'.repeat(5-stars);
    const popup = document.createElement('div');
    popup.style.cssText =
        'position:fixed;bottom:90px;right:20px;z-index:100020;'+
        `background:linear-gradient(145deg,rgba(12,5,28,0.98),rgba(6,2,18,0.99));`+
        `border:2px solid ${r.color};border-radius:18px;padding:18px 22px;width:230px;`+
        `box-shadow:0 0 30px ${r.color}55,0 20px 50px rgba(0,0,0,0.7);`+
        'animation:_tutBoxIn 350ms cubic-bezier(.22,.99,.32,1) forwards;color:#fff;';
    popup.innerHTML =
        `<div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${r.color};font-weight:900;margin-bottom:6px;">✦ Rarity Rolled</div>`+
        `<div style="font-size:26px;margin-bottom:4px;">${icon}</div>`+
        `<div style="font-size:15px;font-weight:900;margin-bottom:2px;">${title}</div>`+
        `<div style="font-size:18px;font-weight:900;color:${r.color};text-shadow:0 0 12px ${r.color};margin-bottom:4px;">${rarityName.toUpperCase()}</div>`+
        `<div style="font-size:14px;color:#fbbf24;letter-spacing:2px;margin-bottom:8px;">${starStr}</div>`+
        `<div style="font-size:11px;opacity:0.6;margin-bottom:12px;">×${r.bonusMult.toFixed(2)} per-level bonus</div>`+
        `<button style="width:100%;padding:8px;background:${r.color}22;border:1px solid ${r.color}55;`+
        `border-radius:10px;color:#fff;font-size:12px;font-weight:900;font-family:inherit;cursor:pointer;" `+
        `onclick="this.parentElement.remove()">Nice! ✦</button>`;
    document.body.appendChild(popup);
    setTimeout(()=>{
        if(popup.parentElement){
            popup.style.transition='opacity 400ms,transform 400ms';
            popup.style.opacity='0'; popup.style.transform='translateX(20px)';
            setTimeout(()=>popup.remove(),420);
        }
    }, 5000);
}

function _spawnRarityBurst(rarity){
    const body = document.body;
    const flash = document.createElement('div');
    flash.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:9996;background:radial-gradient(ellipse at 50% 50%,${rarity.glow},transparent 70%);`;
    body.appendChild(flash);
    flash.animate([{opacity:0},{opacity:1,offset:0.1},{opacity:0}],{duration:1200}).onfinish=()=>flash.remove();
}

function _getArtifactRarityBonus(id){
    const key = _artifactRarities[id] || 'COMMON';
    return (RARITY[key] || RARITY.COMMON).bonusMult;
}

// ═══════════════════════════════════════════════════════════════════════════
// EVENT SYSTEM — Gem Frenzy, Crit Storm, Golden Hour, Void Pulse
// ═══════════════════════════════════════════════════════════════════════════
const EVENTS = {
    frenzy: {
        name:'💎 GEM FRENZY',
        desc:'Click power ×5 for 15 seconds!',
        color:'#fbbf24',
        duration:15000,
        effect: ()=>{ window._eventGpcMult = (window._eventGpcMult||1) * 5; },
        end:    ()=>{ window._eventGpcMult = (window._eventGpcMult||5) / 5; },
    },
    critstorm: {
        name:'⚡ CRIT STORM',
        desc:'100% crit chance for 10 seconds!',
        color:'#f43f5e',
        duration:10000,
        effect: ()=>{ window._eventCritOverride = true; },
        end:    ()=>{ window._eventCritOverride = false; },
    },
    goldenhour: {
        name:'🌟 GOLDEN HOUR',
        desc:'2× all income for 20 seconds!',
        color:'#fb923c',
        duration:20000,
        effect: ()=>{ window._eventGlobalMult = (window._eventGlobalMult||1) * 2; recomputeArtifactMultiplierAndApply(); },
        end:    ()=>{ window._eventGlobalMult = (window._eventGlobalMult||2) / 2; recomputeArtifactMultiplierAndApply(); },
    },
    voidpulse: {
        name:'🌌 VOID PULSE',
        desc:'Passive income ×8 for 12 seconds!',
        color:'#a78bfa',
        duration:12000,
        effect: ()=>{ window._eventGpsMult = (window._eventGpsMult||1) * 8; },
        end:    ()=>{ window._eventGpsMult = (window._eventGpsMult||8) / 8; },
    },
};

let _activeEvent = null;
let _eventCooldown = true;  // start in cooldown so timer counts down from beginning
let _nextEventTime = Date.now() + 45000; // first event possible after 45s
setTimeout(()=>{ _eventCooldown = false; }, 45000);
let _eventCheckInterval = 0;  // seconds until next check window

// Create event countdown widget
function _createEventTimer(){
    if(document.getElementById('_evt-timer')) return;
    const el = document.createElement('div');
    el.id = '_evt-timer';
    el.style.cssText =
        'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);'+
        'background:rgba(10,5,24,0.85);border:1px solid rgba(255,255,255,0.1);'+
        'border-radius:20px;padding:6px 16px;display:flex;align-items:center;gap:8px;'+
        'z-index:500;pointer-events:none;backdrop-filter:blur(8px);'+
        'transition:opacity 300ms;font-size:12px;color:rgba(255,255,255,0.55);';
    el.innerHTML =
        '<div id="_evt-dot" style="width:7px;height:7px;border-radius:50%;background:#6b7280;'+
        'box-shadow:0 0 6px #6b7280;transition:background 400ms,box-shadow 400ms;"></div>'+
        '<span id="_evt-label">Next event in</span> '+
        '<span id="_evt-countdown" style="font-weight:900;color:rgba(255,255,255,0.75);">—</span>'+
        '<div id="_evt-bar-wrap" style="width:60px;height:3px;background:rgba(255,255,255,0.08);border-radius:2px;overflow:hidden;">'+
        '<div id="_evt-bar" style="height:100%;width:0%;background:#6b7280;border-radius:2px;transition:background 400ms;"></div></div>';
    document.body.appendChild(el);
}
setTimeout(_createEventTimer, 1200);

function _triggerEvent(key){
    if(_activeEvent || _eventCooldown || _gamePaused) return;
    const ev = EVENTS[key];
    if(!ev) return;
    _activeEvent = key;
    _eventCooldown = true;

    // ── Sound alert (synthesised beep sequence) ───────────────────────────
    try{
        const ctx = new (window.AudioContext||window.webkitAudioContext)();
        [[0,880],[0.12,1100],[0.24,1320],[0.36,880]].forEach(([t,freq])=>{
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            osc.frequency.value = freq;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0, ctx.currentTime+t);
            gain.gain.linearRampToValueAtTime(0.22, ctx.currentTime+t+0.04);
            gain.gain.linearRampToValueAtTime(0, ctx.currentTime+t+0.14);
            osc.start(ctx.currentTime+t);
            osc.stop(ctx.currentTime+t+0.18);
        });
    }catch(e){}

    // ── Screen flash alert ────────────────────────────────────────────────
    const flash = document.createElement('div');
    flash.style.cssText =
        `position:fixed;inset:0;pointer-events:none;z-index:99990;`+
        `background:radial-gradient(ellipse at 50% 30%,${ev.color}40,transparent 65%);`;
    document.body.appendChild(flash);
    flash.animate([{opacity:0},{opacity:1,offset:0.08},{opacity:0.7,offset:0.2},{opacity:0}],
        {duration:1400}).onfinish=()=>flash.remove();

    // ── Big screen alert banner ───────────────────────────────────────────
    const alert = document.createElement('div');
    alert.style.cssText =
        'position:fixed;top:0;left:0;right:0;z-index:99994;pointer-events:none;'+
        `background:linear-gradient(90deg,transparent,${ev.color}33,${ev.color}55,${ev.color}33,transparent);`+
        'padding:12px 0;text-align:center;';
    alert.innerHTML =
        `<div style="font-size:28px;font-weight:900;color:#fff;`+
        `text-shadow:0 0 20px ${ev.color},0 0 40px ${ev.color};letter-spacing:3px;">${ev.name}</div>`;
    document.body.appendChild(alert);
    alert.animate([{opacity:0,transform:'translateY(-20px)'},{opacity:1,transform:'translateY(0)',offset:0.15},
        {opacity:1,transform:'translateY(0)',offset:0.7},{opacity:0,transform:'translateY(-10px)'}],
        {duration:3000}).onfinish=()=>alert.remove();

    // ── Floating banner (persists for event duration) ─────────────────────
    const banner = document.createElement('div');
    banner.id = '_event-banner';
    banner.style.cssText =
        `position:fixed;top:72px;left:50%;z-index:99993;`+
        `transform:translateX(-50%) scale(0);transform-origin:center top;`+
        `background:linear-gradient(135deg,rgba(15,5,35,0.97),rgba(8,3,20,0.98));`+
        `border:2px solid ${ev.color};border-radius:18px;padding:14px 32px;text-align:center;`+
        `box-shadow:0 0 30px ${ev.color}60;color:#fff;pointer-events:none;white-space:nowrap;`;
    banner.innerHTML =
        `<div style="font-size:20px;font-weight:900;color:${ev.color};text-shadow:0 0 16px ${ev.color};">${ev.name}</div>`+
        `<div style="font-size:12px;opacity:0.75;margin-top:4px;">${ev.desc}</div>`;
    document.body.appendChild(banner);
    banner.animate([
        {transform:'translateX(-50%) scale(0)',opacity:0},
        {transform:'translateX(-50%) scale(1.05)',opacity:1,offset:0.12},
        {transform:'translateX(-50%) scale(1)',opacity:1,offset:0.2},
        {transform:'translateX(-50%) scale(1)',opacity:1,offset:0.82},
        {transform:'translateX(-50%) scale(0.9)',opacity:0}
    ],{duration:ev.duration+600,easing:'ease'}).onfinish=()=>banner.remove();

    try{ ev.effect(); }catch(e){}
    setTimeout(()=>{
        try{ ev.end(); }catch(e){}
        _activeEvent = null;
        const cooldown = 60000 + Math.random()*60000;
        _nextEventTime = Date.now() + cooldown;
        setTimeout(()=>{ _eventCooldown = false; }, cooldown);
    }, ev.duration);
}

// Update countdown widget every second
setInterval(()=>{
    const dot   = document.getElementById('_evt-dot');
    const label = document.getElementById('_evt-label');
    const cd    = document.getElementById('_evt-countdown');
    const bar   = document.getElementById('_evt-bar');
    if(!cd) return;
    if(_gamePaused) return;

    if(_activeEvent){
        const ev = EVENTS[_activeEvent];
        if(dot){ dot.style.background=ev.color; dot.style.boxShadow=`0 0 8px ${ev.color}`; }
        if(bar){ bar.style.background=ev.color; bar.style.width='100%'; }
        if(label) label.textContent = 'Event active:';
        cd.textContent = ev ? ev.name.split(' ').slice(1).join(' ') : '—';
        cd.style.color = ev.color;
    } else if(_eventCooldown && _nextEventTime > 0){
        const rem = Math.max(0, _nextEventTime - Date.now());
        const secs = Math.ceil(rem/1000);
        const maxCool = 120;
        const pct = Math.max(0, 100 - (rem / (maxCool*1000))*100);
        if(dot){ dot.style.background='#6b7280'; dot.style.boxShadow='0 0 4px #6b7280'; }
        if(bar){ bar.style.background='#6b7280'; bar.style.width=`${pct}%`; }
        if(label) label.textContent = 'Next event in';
        cd.textContent = secs > 60 ? `${Math.floor(secs/60)}m ${secs%60}s` : `${secs}s`;
        cd.style.color = 'rgba(255,255,255,0.75)';
    } else {
        // Possible event window — pulse green
        if(dot){ dot.style.background='#34d399'; dot.style.boxShadow='0 0 8px #34d399,0 0 16px #34d399aa'; }
        if(bar){ bar.style.background='#34d399'; bar.style.width='100%'; }
        if(label) label.textContent = '⚡ Event soon';
        cd.textContent = '...';
        cd.style.color = '#34d399';
    }
}, 1000);

// Random event trigger — check every 30s, 8% chance each check
setInterval(()=>{
    if(_gamePaused || !_gameStarted || _activeEvent || _eventCooldown) return;
    if(Math.random() < 0.08){
        const keys = Object.keys(EVENTS);
        _triggerEvent(keys[Math.floor(Math.random()*keys.length)]);
    }
}, 30000);
// ========== PRESTIGE ECHOES SYSTEM ==========
// Unlocks after P35, each prestige gives 1 Echo.
// Echo upgrades provide permanent multiplicative bonuses.

let prestigeEchoes = 0;
const echoUpgrades = {
    globalIncome: 0,   // +20% all income per level
    critPower: 0,      // +0.5× crit multiplier per level
    artifactEff: 0,    // +15% artifact multiplier per level
    costReduction: 0,  // -5% upgrade cost per level
    prestigeBonus: 0,  // +8% GPC/GPS bonus per prestige (additive)
    echoGrowth: 0      // +1% income per Echo owned
};

// Fibonacci costs
const echoCosts = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987];
function getEchoCost(upgrade) {
    const lvl = echoUpgrades[upgrade];
    return echoCosts[Math.min(lvl, echoCosts.length - 1)];
}

function canBuyEchoUpgrade(upgrade) {
    return prestigeEchoes >= getEchoCost(upgrade);
}

function buyEchoUpgrade(upgrade) {
    if (!canBuyEchoUpgrade(upgrade)) return false;
    let cost = getEchoCost(upgrade);  // ← changed const → let
    if (window._stEchoDiscount) cost = Math.max(1, cost - window._stEchoDiscount);
    if (prestigeEchoes < cost) return false;
    prestigeEchoes -= cost;
    echoUpgrades[upgrade]++;
    // Save
    localStorage.setItem('prestigeEchoes', JSON.stringify(prestigeEchoes));
    localStorage.setItem('echoUpgrades', JSON.stringify(echoUpgrades));
    // Recalculate all bonuses
    applyEchoEffects();
    recomputeArtifactMultiplierAndApply();
    updateEchoButtonDisplay();
    // Update UI
    renderEchoPanel();
    // Update button count
    const echoBtn = document.querySelector('#echo-button .stat-value');
    if (echoBtn) echoBtn.innerText = prestigeEchoes;
    showToast({ text: `✨ Echo upgrade: ${upgrade} Lv${echoUpgrades[upgrade]}`, type: 'success', duration: 1800 });
    return true;
    
}

function applyEchoEffects() {
    window._echoGlobalMult = 1 + echoUpgrades.globalIncome * 0.20;
    if (echoUpgrades.critPower > 0) {
        window._echoCritBonus = 1 + echoUpgrades.critPower * 0.5;
        critMultiplier = Math.max(critMultiplier, window._echoCritBonus);
    }
    window._echoArtifactEff = 1 + echoUpgrades.artifactEff * 0.15;
    window._echoCostReduction = 1 - echoUpgrades.costReduction * 0.05;
    window._echoPrestigeBonusGpc = echoUpgrades.prestigeBonus * 0.08;
    window._echoPrestigeBonusGps = echoUpgrades.prestigeBonus * 0.06;
    window._echoGrowthMult = 1 + (prestigeEchoes * 0.01);
    // Inside applyEchoEffects, after existing code:
if (window._stEternalEcho) {
    // Double all echo upgrade bonuses
    // For simplicity, we multiply the final echo multipliers again
    window._echoGlobalMult = (window._echoGlobalMult || 1) * (1 + echoUpgrades.globalIncome * 0.20);
    window._echoCritBonus = (window._echoCritBonus || 1) * (1 + echoUpgrades.critPower * 0.5);
    window._echoArtifactEff = (window._echoArtifactEff || 1) * (1 + echoUpgrades.artifactEff * 0.15);
    window._echoCostReduction = (window._echoCostReduction || 1) * (1 - echoUpgrades.costReduction * 0.05);
    window._echoPrestigeBonusGpc = (window._echoPrestigeBonusGpc || 0) + echoUpgrades.prestigeBonus * 0.08;
    window._echoPrestigeBonusGps = (window._echoPrestigeBonusGps || 0) + echoUpgrades.prestigeBonus * 0.06;
    window._echoGrowthMult = (window._echoGrowthMult || 1) * (1 + (prestigeEchoes * (window._stEchoGrowthMult || 0.01)));
}

// Apply skill tree discounts to echo costs in buyEchoUpgrade (modify that function)
}

function giveEchoesOnPrestige() {
    let gain = 0;
    if (prestigeCount >= 15) gain += 1;
    if (window._stExtraEcho) gain += 1;
    if (window._stEchoAscend && prestigeCount > 35 && prestigeCount % 10 === 0) gain += 1;
    if (gain > 0) {
        prestigeEchoes += gain;
        localStorage.setItem('prestigeEchoes', JSON.stringify(prestigeEchoes));
        showToast({ text: `🌟 +${gain} Echo (total: ${prestigeEchoes})`, type: 'info', duration: 2000 });
    }
    updateEchoButtonDisplay();
    applyEchoEffects();
    const panel = document.getElementById('echo-panel');
    if (panel && panel.style.display === 'flex') renderEchoPanel();
    const echoBtn = document.querySelector('#echo-button .stat-value');
    if (echoBtn) echoBtn.innerText = prestigeEchoes;
}
function showEchoPanel() {
    let overlay = document.getElementById('echo-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'echo-overlay';
        overlay.className = 'tutorial-overlay';
        overlay.style.zIndex = '2147483645';
        document.body.appendChild(overlay);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) window.closeEchoPanel(); });
    }
    overlay.style.display = 'flex';
    renderEchoPanel();
}

function closeEchoPanel() {
    const overlay = document.getElementById('echo-overlay');
    if (overlay) {
        overlay.style.transition = 'opacity 200ms';
        overlay.style.opacity = '0';
        setTimeout(() => {
            overlay.style.display = 'none';
            overlay.style.opacity = '';
            overlay.style.transition = '';
        }, 220);
    }
}
window.closeEchoPanel = closeEchoPanel;

function renderEchoPanel() {
    const overlay = document.getElementById('echo-overlay');
    if (!overlay) return;
    const upgrades = [
        { id: 'globalIncome', name: '🌍 Global Income', desc: '+20% all income', color: '#fbbf24' },
        { id: 'critPower',    name: '⚡ Critical Power', desc: '+0.5× crit multiplier', color: '#f43f5e' },
        { id: 'artifactEff',  name: '🏺 Artifact Efficiency', desc: '+15% artifact effect', color: '#c084fc' },
        { id: 'costReduction',name: '💰 Cost Reduction', desc: '-5% upgrade cost', color: '#60a5fa' },
        { id: 'prestigeBonus',name: '✨ Prestige Mastery', desc: '+8% GPC/GPS per prestige', color: '#34d399' },
        { id: 'echoGrowth',   name: '∞ Echo Growth', desc: '+1% income per Echo owned', color: '#f472b6' }
    ];
    let html = `
    <div class="tutorial-box" style="max-width:620px;width:96vw;padding:28px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
            <div>
                <h2 style="margin:0;">🌀 Echo Ascension</h2>
                <p style="margin:4px 0 0;opacity:0.5;font-size:13px;">Permanent boosts earned with Prestige Echoes</p>
            </div>
            <div style="background:linear-gradient(135deg,#fbbf24,#f59e0b);border-radius:12px;padding:8px 20px;font-weight:900;font-size:20px;">
                ${prestigeEchoes} ✦
            </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">`;

    upgrades.forEach(u => {
        const lvl = echoUpgrades[u.id];
        const cost = getEchoCost(u.id);
        const canBuy = prestigeEchoes >= cost;
        html += `
        <div style="background:rgba(255,255,255,0.02);border:1px solid ${u.color}22;border-radius:16px;padding:12px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <span style="font-weight:900;color:${u.color};">${u.name}</span>
                <span style="font-size:13px;font-weight:900;">Lv ${lvl}</span>
            </div>
            <div style="font-size:11px;opacity:0.6;margin-bottom:8px;">${u.desc}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:12px;">Cost: <span style="color:${canBuy ? '#fbbf24' : '#ef4444'};">${cost}</span> Echo</span>
                <button class="echo-buy-btn" data-id="${u.id}" style="background:${canBuy ? 'linear-gradient(135deg,#7c3aed,#c084fc)' : 'rgba(255,255,255,0.08)'};border:none;border-radius:10px;padding:6px 16px;color:white;font-weight:900;font-size:12px;cursor:${canBuy ? 'pointer' : 'not-allowed'};" ${canBuy ? '' : 'disabled'}>
                    ${canBuy ? 'Upgrade' : 'Locked'}
                </button>
            </div>
        </div>`;
    });

    html += `</div>
        <div style="margin-top:20px;text-align:center;font-size:12px;opacity:0.4;">
            Earn 1 Echo per prestige after P15. Fibonacci costs.
        </div>
        <button class="tut-close" onclick="window.closeEchoPanel()" style="margin-top:18px;">Close</button>
    </div>`;
    overlay.innerHTML = html;

    document.querySelectorAll('.echo-buy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = btn.dataset.id;
            if (canBuyEchoUpgrade(id)) {
                buyEchoUpgrade(id);
            } else {
                showToast({ text: `Not enough Echoes (need ${getEchoCost(id)})`, type: 'warn' });
            }
        });
    });
}

// Add a prominent button in the stats area
function addEchoButton() {
    const statsDiv = document.querySelector('.statistics');
    if (!statsDiv) return;
    if (document.getElementById('echo-button')) return;
    
    const echoButton = document.createElement('div');
    echoButton.id = 'echo-button';
    echoButton.className = 'stat-row';
    echoButton.style.cssText = `
        background: linear-gradient(135deg, rgba(251,191,36,0.15), rgba(245,158,11,0.05));
        border: 1px solid rgba(251,191,36,0.35);
        border-radius: 10px;
        margin-top: 6px;
        padding: 8px 10px;
        cursor: pointer;
        transition: all 0.2s ease;
    `;
    echoButton.innerHTML = `
        <span class="stat-label" style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:16px;">🌀</span> Echo Ascension
        </span>
        <span class="stat-value" style="color:#fbbf24; font-weight:900; text-shadow:0 0 6px rgba(251,191,36,0.5);">
            ${prestigeEchoes}
        </span>
    `;
    echoButton.addEventListener('mouseenter', () => {
        echoButton.style.transform = 'translateY(-2px)';
        echoButton.style.boxShadow = '0 6px 20px rgba(251,191,36,0.3)';
    });
    echoButton.addEventListener('mouseleave', () => {
        echoButton.style.transform = '';
        echoButton.style.boxShadow = '';
    });
    echoButton.addEventListener('click', showEchoPanel);
    
    statsDiv.appendChild(echoButton);
    updateEchoButtonDisplay();
}
setTimeout(addEchoButton, 1000);

// Hook into prestige
const _originalDoPrestige = _doPrestige;
_doPrestige = function() {
    _originalDoPrestige();
    giveEchoesOnPrestige();
};

// Hook into recompute to include echo bonuses
const _originalRecompute = recomputeArtifactMultiplierAndApply;
recomputeArtifactMultiplierAndApply = function() {
    // First apply echo prestige bonus to the global prestige multipliers
    if (window._echoPrestigeBonusGpc) {
        window._prestigeGpcMult = 1 + (prestigeCount * 0.08) + window._echoPrestigeBonusGpc;
        window._prestigeGpsMult = 1 + (prestigeCount * 0.06) + (window._echoPrestigeBonusGps || 0);
    }
    // Call original recompute (which uses these updated multipliers)
    _originalRecompute();
    
    // Now apply echo multipliers on top
    let echoFactor = 1;
    if (window._echoGlobalMult) echoFactor *= window._echoGlobalMult;
    if (window._echoGrowthMult) echoFactor *= window._echoGrowthMult;
    if (window._echoArtifactEff) echoFactor *= window._echoArtifactEff;
    
    if (echoFactor !== 1) {
        gpc *= echoFactor;
        gps *= echoFactor;
        // Also update artifactMultiplier display value (optional)
        artifactMultiplier *= (window._echoArtifactEff || 1);
    }
    
    // Apply crit bonus if needed
    if (window._echoCritBonus) {
        critMultiplier = Math.max(critMultiplier, window._echoCritBonus);
    }
    
    updateStatsDisplay();
};

// Hook into upgrade cost logic for cost reduction
const _originalBuyUpgrade = buyUpgrade;
buyUpgrade = function(upgrade) {
    if (window._echoCostReduction && window._echoCostReduction < 1) {
        const mu = upgrades.find(u => u.name === upgrade);
        if (mu && mu.costMultiplier) {
            const oldMult = mu.costMultiplier;
            mu.costMultiplier *= window._echoCostReduction;
            _originalBuyUpgrade(upgrade);
            mu.costMultiplier = oldMult;
            return;
        }
    }
    _originalBuyUpgrade(upgrade);
};

// Extend save/load to include echo data
const _originalSave = save;
save = function() {
    _originalSave();
    localStorage.setItem('prestigeEchoes', JSON.stringify(prestigeEchoes));
    localStorage.setItem('echoUpgrades', JSON.stringify(echoUpgrades));
};

const _originalLoad = load;
load = function() {
    _originalLoad();
    try {
        const savedEchoes = localStorage.getItem('prestigeEchoes');
        if (savedEchoes !== null) prestigeEchoes = JSON.parse(savedEchoes);
        const savedUpgrades = localStorage.getItem('echoUpgrades');
        if (savedUpgrades !== null) {
            const loaded = JSON.parse(savedUpgrades);
            Object.keys(loaded).forEach(k => echoUpgrades[k] = loaded[k]);
        }
        applyEchoEffects();
        recomputeArtifactMultiplierAndApply();
        const echoBtn = document.querySelector('#echo-button .stat-value');
        if (echoBtn) echoBtn.innerText = prestigeEchoes;
    } catch(e) { console.warn('echo load error', e); }
};

// Initial load
loadEchoData();
function loadEchoData() {
    try {
        const savedEchoes = localStorage.getItem('prestigeEchoes');
        if (savedEchoes !== null) prestigeEchoes = JSON.parse(savedEchoes);
        const savedUpgrades = localStorage.getItem('echoUpgrades');
        if (savedUpgrades !== null) {
            const loaded = JSON.parse(savedUpgrades);
            Object.keys(loaded).forEach(k => echoUpgrades[k] = loaded[k]);
        }
        applyEchoEffects();
    } catch(e) { console.warn('echo load error', e); }
}
loadEchoData();
function updateEchoButtonDisplay() {
    const echoBtn = document.querySelector('#echo-button .stat-value');
    if (echoBtn) echoBtn.innerText = prestigeEchoes;
}
// Overflow tap handled inside the main incrementGem via _stOverflowTap flag
window.incrementGem = incrementGem;
window.buyUpgrade = buyUpgrade;
window.buyArtifact = buyArtifact;
window.save = save;
window.load = load;
window.prestige = prestige;
window.useSkill = useSkill;
window.pauseGame = pauseGame;
window.resumeGame = resumeGame;
window.closeEchoPanel = closeEchoPanel;
window.startGame = startGame;
