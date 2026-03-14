import { powerUpInteval, upgrades } from "./constants/upgrades.js";
import { defaultUpgradeValues, defaultArtifactValues, extraArtifactValues } from "./constants/defaultValues.js";
import { skills } from "./constants/skills.js";
// import artifacts for side effects (renders artifact cards)
import "./constants/artifacts.js";

// ─── Rework: upgrade costs, level requirements, remove prestige gates ─────────
// Patch defaultUpgradeValues costs (starting from crazy/Nyaqii Powah)
// These run after import so the source files don't need to change.
(function _patchUpgradeCosts(){
    const patches = {
        // Base costs raised dramatically; costMultiplier patched per upgrade in upgrades.js
        // clicker stays cheap but costs more per level via higher costMultiplier
        crazy:     { cost: 5_000_000,         increase: 200 },
        kityee:    { cost: 80_000_000,        increase: 1980 },
        voidrift:  { cost: 2_000_000_000,     increase: 12000, requiresPrestige: undefined },
        starflare: { cost: 25_000_000_000,    increase: 75000, requiresPrestige: undefined },
        soulfire:  { cost: 400_000_000_000,   increase: 400000, requiresPrestige: undefined },
    };
    const levelGates = {
        voidrift:  { name: 'kityee',    level: 25 },
        starflare: { name: 'voidrift',  level: 35 },
        soulfire:  { name: 'starflare', level: 45 },
    };
    defaultUpgradeValues.forEach(def => {
        if(!def) return;
        const id = def.id;
        if(patches[id]){
            if(patches[id].cost      !== undefined) def.cost      = patches[id].cost;
            if(patches[id].increase  !== undefined) def.increase  = patches[id].increase;
            if('requiresPrestige' in patches[id]) delete def.requiresPrestige;
        }
        if(levelGates[id]) def.requires = levelGates[id];
    });
    // Also patch costMultiplier to make each level cost more (slower progression)
    const scalingPatches = {
        clicker:   { costMultiplier: 1.18,  gemMultiplier: 1.02  },
        glitch:    { costMultiplier: 1.22,  gemMultiplier: 1.025 },
        crazy:     { costMultiplier: 1.25,  gemMultiplier: 1.03  },
        kityee:    { costMultiplier: 1.28,  gemMultiplier: 1.035 },
        voidrift:  { costMultiplier: 1.30,  gemMultiplier: 1.04  },
        starflare: { costMultiplier: 1.32,  gemMultiplier: 1.045 },
        soulfire:  { costMultiplier: 1.35,  gemMultiplier: 1.05  },
    };
    defaultUpgradeValues.forEach(def => {
        if(!def) return;
        const sp = scalingPatches[def.id];
        if(sp){
            if(sp.costMultiplier !== undefined) def.costMultiplier = sp.costMultiplier;
            if(sp.gemMultiplier  !== undefined) def.gemMultiplier  = sp.gemMultiplier;
        }
    });

    // ── Skill nerfs + price rework ──────────────────────────────────────────
    // Description text is what useSkill parses for effect magnitude.
    // We patch cost and cd here; description nerfs change the multipliers.
    const skillPatches = {
        // id: { cost, cd (in 100ms units), description override }
        'stronger-clicks':  { cost: 200_000,       cd: 900,   desc: 'Increases the power of your clicks by 15% for 15 seconds.' },
        'glitch-surge':     { cost: 50_000_000,    cd: 2400,  desc: 'Gain 5x worth of Money/s instantly.' },
        'critical-strikes': { cost: 500_000,       cd: 1200,  desc: 'For 12 seconds clicks have a 8% chance to deal 2x damage.' },
        'overflow-surge':   { cost: 150_000_000,   cd: 3000,  desc: 'Instantly gain 10x worth of Money/s and boost Money/s by 1.2x for 5 seconds.' },
        'critical-storm':   { cost: 5_000_000,     cd: 1800,  desc: 'For 15 seconds clicks have a 12% chance to deal 2.5x damage.' },
        'time-warp':        { cost: 500_000_000,   cd: 4000,  desc: 'Instantly gain 20x worth of Money/s and boost Money/s by 1.5x for 6 seconds.' },
        'void-pulse':       { cost: 80_000_000,    cd: 1500,  desc: 'Increases the power of your clicks by 40% for 10 seconds.' },
    };

    // We can't directly import skills here (they load after), so we store
    // patches in a map that useSkill applies at call time.
    window._skillPatches = skillPatches;

    // Apply cost/cd patches directly to the skills array and DOM after it's ready
    setTimeout(() => {
        try{
            Object.entries(skillPatches).forEach(([id, p]) => {
                // Patch the skills array object
                const s = (typeof skills !== 'undefined' ? skills : []).find(s => s.id === id);
                if(s){
                    if(p.cost !== undefined) s.cost = p.cost;
                    if(p.cd   !== undefined) s.cd   = p.cd;
                    if(p.desc !== undefined) s.description = p.desc;
                }
                // Update DOM cost display
                if(p.cost !== undefined){
                    const card = document.getElementById(`${id}-upgrade`);
                    if(card){
                        const costEl = card.querySelector(`.${id}-cost`) ||
                                       card.querySelector('[class$="-cost"]') ||
                                       document.getElementById(`${id}-cost`);
                        if(costEl) costEl.innerHTML = formatNum(p.cost);
                    }
                }
            });
        }catch(e){}
    }, 200);

    // ── Artifact nerfs ──────────────────────────────────────────────────────
    const artPatches = {
        'gem-of-fortune':   { perLevelMultiplierAdd: 0.08,  costMultiplier: 1.8  },
        'relic-amplifier':  { perLevelMultiplierAdd: 0.03,  costMultiplier: 1.6  },
        'lucky-gem':        { perLevelMultiplierAdd: 0.02,  critChancePerLevel: 0.003, costMultiplier: 1.7 },
        'void-crystal':     { perLevelMultiplierAdd: 0.12,  costMultiplier: 2.0,  requiresPrestige: 1 },
        'star-shard':       { perLevelMultiplierAdd: 0.08,  critChancePerLevel: 0.005, costMultiplier: 1.9, requiresPrestige: 2 },
        'soul-ember':       { perLevelMultiplierAdd: 0.15,  costMultiplier: 2.2,  requiresPrestige: 3 },
    };
    const allArts = defaultArtifactValues.concat(
        typeof extraArtifactValues !== 'undefined' ? extraArtifactValues : []
    );
    allArts.forEach(a => {
        const p = artPatches[a.id];
        if(!p) return;
        if(p.perLevelMultiplierAdd !== undefined) a.perLevelMultiplierAdd = p.perLevelMultiplierAdd;
        if(p.critChancePerLevel    !== undefined) a.critChancePerLevel    = p.critChancePerLevel;
        if(p.costMultiplier        !== undefined) a.costMultiplier        = p.costMultiplier;
        if('requiresPrestige' in p) a.requiresPrestige = p.requiresPrestige;
    });
})();

// ─── Number formatter ────────────────────────────────────────────────────────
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
    if(!_isClickAllowed()) return;  // anti-autoclicker gate
    const clickingSound = new Audio('./assets/audio/click.wav');
    clickingSound.play();

    const rect = gemImgContainer.getBoundingClientRect();
    let x = rect.width / 2;
    let y = rect.height / 2;
    if (event && event.clientX !== undefined) {
        x = event.clientX - rect.left;
        y = event.clientY - rect.top;
    }

    const div = document.createElement("div");
    let gained = Math.round(gpc);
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

    let wasCrit = false;
    let wasSuperCrit = false;
    if(critChance > 0 && Math.random() < critChance){
        wasCrit = true;
        // Super-crit: when critChance > 1.0, excess% chance to triple-multiply
        const superChance = Math.max(0, critChance - 1.0);
        if(superChance > 0 && Math.random() < superChance){
            wasSuperCrit = true;
            gained = Math.round(gpc * critMultiplier * 3);
        } else {
            gained = Math.round(gpc * critMultiplier);
        }
        if(wasSuperCrit){
            div.innerHTML = `★ SUPER! +${formatNum(gained)}`;
            div.style.fontSize = '20px';
            div.style.fontWeight = '900';
            div.style.color = '#fff';
            div.style.textShadow = '0 0 12px #ffd700, 0 0 24px #ff8c00';
        } else if(critChance >= 0.99){
            div.innerHTML = `✦ +${formatNum(gained)}`;
        } else {
            div.innerHTML = `⚡ +${formatNum(gained)} CRIT!`;
        }
    }

    parseGem += gained;
    gem.innerHTML = formatNum(parseGem);

    spawnSparkles(wasSuperCrit ? 14 : 6, x, y);
    if(wasSuperCrit){
        _spawnSuperCritEffect(x, y, gained);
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
    popup.innerText = `+${amount} CRIT!`;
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
    const total = (artifactCritBonus || 0) + (skillCritBonus || 0);
    if(el) el.innerText = `${(total*100).toFixed(2)}%`;
    if(breakdown) breakdown.innerText = `Artifacts: ${(artifactCritBonus*100).toFixed(2)}% · Skill: ${(skillCritBonus*100).toFixed(2)}%`;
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

    if (typeof skill.cost === 'number' && parseGem < skill.cost) {
        try{
            const costEl = document.getElementById(`${skillId}-cost`);
            showCantAffordFeedback(card, { costEl, message: 'Not enough Gems' });
            const old = gem.style.opacity;
            gem.style.opacity = '0.5';
            setTimeout(() => { gem.style.opacity = old; }, 300);
        }catch(e){}
        return;
    }

    if (typeof skill.cost === 'number'){
        parseGem -= skill.cost;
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
    
    const multEl = document.getElementById('purchase-mult');
    let multText = multEl ? multEl.innerText || 'x1' : 'x1';
    let qty = 1;
    if(multText === 'Max') qty = 'max';
    else qty = parseInt((multText||'x1').replace('x',''), 10) || 1;

    let purchases = 0;
    let _blockedByMax = false;
    const initialSound = new Audio('./assets/audio/upgrade.mp3');
    initialSound.volume = 0.06;
    try{ initialSound.play(); }catch(e){}

    const doOne = () => {
        // Max level increases with prestige: base 40, +10 per prestige (no cap)
        const maxLevel = 40 + prestigeCount * 10;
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
        if(!(parseGem >= mu.parseCost)) return false;
        parseGem -= mu.parseCost;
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

            mu.cost.innerHTML = formatNum(Math.round(mu.parseCost *= mu.costMultiplier));
            mu.parseIncrease = parseFloat((mu.parseIncrease * mu.gemMultiplier).toFixed(2));
            if(mu.name === "clicker") nextLevelP.innerHTML = `+<span class="${mu.name}-increase">${formatNum(mu.parseIncrease)}</span> gems per click`
            else nextLevelP.innerHTML = `+<span class="${mu.name}-increase">${formatNum(mu.parseIncrease)}</span> gems per second`
        }

        mu.level.innerHTML = newLevel;
        if(mu.name === "clicker"){
            baseGpc += mu.parseIncrease;
        } else{
            baseGps -= mu.power;
            mu.power += mu.parseIncrease;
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
    const doImpact=(r,g,b,delay=130)=>setTimeout(()=>{
        // Expanding ring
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
    const multEl = document.getElementById('purchase-mult');
    const multText = multEl ? (multEl.innerText || 'x1') : 'x1';
    let qty = 1;
    if(multText === 'Max') qty = 999;
    else qty = parseInt(multText.replace('x',''), 10) || 1;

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
}

function recomputeArtifactMultiplierAndApply(){
    let total = 1;
    artifactCritBonus = 0; 
    const list = defaultArtifactValues.concat((typeof extraArtifactValues !== 'undefined' && Array.isArray(extraArtifactValues)) ? extraArtifactValues :[]);
    list.forEach(a => {
        const lvl = parseInt(purchasedArtifactsLevels[a.id] || 0, 10) || 0;
        const perAdd = parseFloat(a.perLevelMultiplierAdd || 0);
        const mult = 1 + perAdd * lvl;
        total *= mult;
        const critPer = parseFloat(a.critChancePerLevel || 0) || 0;
        if(lvl > 0 && critPer > 0){
            artifactCritBonus += critPer * lvl;
        }
    });
    artifactMultiplier = total;

    critChance = (artifactCritBonus || 0) + (skillCritBonus || 0);

    gpc = baseGpc * artifactMultiplier;
    gps = baseGps * artifactMultiplier;

    updateStatsDisplay();

    refreshArtifactStatusUI();
    updateCritDisplay();
}

function updateStatsDisplay(){
    const mgpc = Math.round(baseGpc);
    const mgps = Math.round(baseGps);
    const multStr = artifactMultiplier >= 1000 ? formatNum(artifactMultiplier) : artifactMultiplier.toFixed(2);
    gpcText.innerHTML = `${formatNum(mgpc)} <span style="opacity:.6;font-size:12px">(x${multStr})</span>`;
    gpsText.innerHTML = `${formatNum(mgps)} <span style="opacity:.6;font-size:12px">(x${multStr})</span>`;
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
    const currentCap = 40 + prestigeCount * 10;
    const capEl = document.getElementById('upgrade-cap-stat');
    if(capEl) capEl.textContent = `Lv${currentCap} → Lv${currentCap + 10} after ✦`;
    // Prestige button glow
    if(prestigeButton){
        if(parseGem >= threshold){
            prestigeButton.classList.add('prestige-ready');
        } else {
            prestigeButton.style.display = 'none';
            prestigeButton.classList.remove('prestige-ready');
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

            if(!shouldShow || _activeTab !== 'upgrade'){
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

            if(!shouldShow || (tabType && _activeTab !== tabType)){
                card.style.display = 'none'; return;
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
        // Ensure skills have staggered prestige requirements (index 2+ need prestige)
        skills.forEach((s, i) => {
            if(i < 2) delete s.requiresPrestige;
            else if(s.requiresPrestige === undefined) s.requiresPrestige = i - 1; // 3rd needs P1, 4th P2, etc.
        });
        _applySequentialLocks(skills, _skillRevealedAt, def => `${def.id}-upgrade`, 2, 'skill');
    }catch(e){ console.warn('updateSkillLocks error:',e); }
}

function updateArtifactLocks(){
    try{
        const allArts = defaultArtifactValues.concat(
            typeof extraArtifactValues !== 'undefined' ? extraArtifactValues : []
        );
        // Ensure artifacts have staggered prestige requirements
        allArts.forEach((a, i) => {
            if(i < 2) delete a.requiresPrestige;
            else if(a.requiresPrestige === undefined) a.requiresPrestige = i - 1;
        });
        _applySequentialLocks(allArts, _artifactRevealedAt, def => `${def.id}-upgrade`, 2, 'artifact');
    }catch(e){ console.warn('updateArtifactLocks error:',e); }
}


function save(){
    localStorage.clear();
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
}
function load(){
    upgrades.map((upgrade) => {
        const saveValues = JSON.parse(localStorage.getItem(upgrade.name))
        upgrade.parseCost = saveValues.parseCost;
        upgrade.parseIncrease = saveValues.parseIncrease;
        upgrade.level.innerHTML = saveValues.parseLevel;
        upgrade.cost.innerHTML = formatNum(Math.round(upgrade.parseCost));
        upgrade.increase.innerHTML = formatNum(upgrade.parseIncrease);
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
function _relicsForPrestige(n){
    return Math.floor(10 * Math.pow(1.65, n - 1));
}

// Prestige threshold: 1M, 10M, 100M, 1B, 10B, ... ×10 each prestige
function _prestigeThreshold(count){
    return 1_000_000 * Math.pow(2.4, count);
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
                All upgrades reset. Upgrade cap: Lv${40 + prestigeCount * 10} → Lv${50 + prestigeCount * 10}.<br>
                Artifacts &amp; relics are kept forever.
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
    upgrades.map((upgrade) => {
        const mu = defaultUpgradeValues.find((u) => upgrade.name === (u.name || u.id));
        if(!mu){ console.warn(`prestige: no default found for upgrade ${upgrade.name}`); return; }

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
    baseGps = 0;

    const newRelics = _relicsForPrestige(prestigeCount + 1);
    const currentRelicVal = _parseFormattedNum(relic.innerHTML || '0');
    relic.innerHTML = formatNum(currentRelicVal + newRelics);
    prestigeCount++;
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
    parseGem += gps /10
    gem.innerHTML = formatNum(parseGem)
    updateStatsDisplay();
    bgm.play();
},100)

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
    document.body.appendChild(avatarPanel);
    _repositionAvatarPanel();
}

function _repositionAvatarPanel(){
    if(!avatarPanel) return;
    const gemImg = document.querySelector('.gem-image');
    if(!gemImg) return;
    const r = gemImg.getBoundingClientRect();
    avatarPanel.style.position = 'fixed';
    avatarPanel.style.top = (r.top + r.height/2) + 'px';
    avatarPanel.style.left = (r.left - 18) + 'px';
    avatarPanel.style.transform = 'translate(-100%, -50%)';
    avatarPanel.style.zIndex = '50';
}

function updateAvatars(){
    if(!avatarPanel) return;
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
                // image from defaultUpgradeValues
                const def = (typeof defaultUpgradeValues !== 'undefined')
                    ? defaultUpgradeValues.find(d => (d.id || d.name) === u.name) : null;
                const meta = AVATAR_META[u.name] || {};
                const img = document.createElement('img');
                img.src = def ? (def.image || '') : '';
                img.draggable = false;
                const lbl = document.createElement('div');
                lbl.className = 'avatar-label';
                lbl.textContent = meta.label || u.name;
                av.appendChild(img);
                av.appendChild(lbl);
                if(meta.color) av.style.setProperty('--av-glow', meta.color);
                avatarPanel.appendChild(av);
            }
            // Update level badge
            let badge = av.querySelector('.avatar-lvl');
            if(!badge){ badge = document.createElement('div'); badge.className='avatar-lvl'; av.appendChild(badge); }
            badge.textContent = `Lv${lvl}`;
        } else if(av) {
            av.remove();
        }
    });
    _repositionAvatarPanel();
}

function triggerAvatarAttack(avatarEl){
    if(!avatarEl) return;
    const gemImg = document.querySelector('.gem-image');
    if(!gemImg) return;
    // Recoil kick
    try{
        avatarEl.animate([
            {transform:'scale(1) translateX(0)'},
            {transform:'scale(1.18) translateX(10px)'},
            {transform:'scale(0.95) translateX(-3px)'},
            {transform:'scale(1) translateX(0)'}
        ],{duration:260, easing:'cubic-bezier(.2,.9,.2,1)'});
    }catch(e){}
    // Pass the avatar as sourceEl — animateUpgradeToGem reads dataset.upgradeName from it
    try{ animateUpgradeToGem(avatarEl, avatarEl); }catch(e){}
}

function avatarAttackTick(){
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

// Init on load — hide ALL cards first, then let lock functions show the right ones
try{ initAvatarPanel(); }catch(e){}
try{ document.querySelectorAll('.upgrade').forEach(c => c.style.display = 'none'); }catch(e){}
try{ updateUpgradeLocks(); }catch(e){}
try{ updateSkillLocks(); }catch(e){}
try{ updateArtifactLocks(); }catch(e){}

// Format initial cost displays (template renders raw numbers from defaultValues)
try{
    upgrades.forEach(u => {
        if(u.cost && u.cost.innerHTML){
            const raw = parseFloat(String(u.cost.innerHTML).replace(/[^\d.]/g,''));
            if(!isNaN(raw)) u.cost.innerHTML = formatNum(raw);
        }
    });
}catch(e){}

skillsNavButton.addEventListener("click", function(){
    _activeTab = 'skill';
    document.querySelectorAll(".upgrade").forEach(c => c.style.display = "none");
    try{ updateSkillLocks(); }catch(e){}
});
upgradesNavButton.addEventListener("click", function(){
    _activeTab = 'upgrade';
    document.querySelectorAll(".upgrade").forEach(c => c.style.display = "none");
    try{ updateUpgradeLocks(); }catch(e){}
});
artifactsNavButton.addEventListener("click", function(){
    _activeTab = 'artifact';
    document.querySelectorAll(".upgrade").forEach(c => c.style.display = "none");
    try{ updateArtifactLocks(); }catch(e){}
});

try{
    const upgradesContainerEl = document.getElementById('upgrades-container');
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

try{
    const multEl = document.getElementById('purchase-mult');
    const options = ['x1','x5','x10','Max'];
    const colors = [
        'linear-gradient(135deg,#3b82f6,#6b5dd3)',   // x1  blue
        'linear-gradient(135deg,#10b981,#059669)',   // x5  green
        'linear-gradient(135deg,#f59e0b,#d97706)',   // x10 amber
        'linear-gradient(135deg,#ef4444,#dc2626)',   // Max red
    ];
    let idx = 0;
    function _applyMultStyle(){
        if(!multEl) return;
        multEl.innerText = options[idx];
        multEl.style.background = colors[idx];
        multEl.style.boxShadow = `0 4px 16px ${['rgba(59,130,246,.45)','rgba(16,185,129,.45)','rgba(245,158,11,.45)','rgba(239,68,68,.45)'][idx]}`;
    }
    if(multEl){
        _applyMultStyle();
        multEl.addEventListener('click', (e) => {
            e.stopPropagation();
            idx = (idx + 1) % options.length;
            _applyMultStyle();
        });
    }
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
        try{ updateSkillLocks(); }catch(e){}
        try{ updateArtifactLocks(); }catch(e){}
        // Show patch notes automatically on game start
        setTimeout(()=>{ try{ showPatchNotes(); }catch(e){} }, 400);
    }, 660);
    _gameStarted = true;
    try{ formatAllCostDisplays(); }catch(e){}
    try{ updateAvatars(); }catch(e){}
}

function pauseGame(){
    if(!_gameStarted) return;
    _gamePaused = true;
    const ps = document.getElementById('pause-screen');
    if(ps) ps.style.display='flex';
}

function resumeGame(){
    _gamePaused = false;
    const ps = document.getElementById('pause-screen');
    if(ps) ps.style.display='none';
}

function formatAllCostDisplays(){
    // Format upgrade cost spans
    upgrades.forEach(u => {
        if(u.cost && u.cost.innerHTML){
            const raw = parseFloat(u.cost.innerHTML.replace(/[^\d.]/g,''));
            if(!isNaN(raw)) u.cost.innerHTML = formatNum(raw);
        }
    });
    // Format ALL remaining cost spans (skills, artifacts) rendered by template
    document.querySelectorAll('[class$="-cost"], [class*="-cost "]').forEach(el => {
        const raw = parseFloat((el.innerHTML || '').replace(/[^\d.]/g,''));
        if(!isNaN(raw) && raw > 999) el.innerHTML = formatNum(raw);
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
    document.getElementById('intro-play-btn')?.addEventListener('click', startGame);
    document.getElementById('intro-load-btn')?.addEventListener('click', ()=>{ load(); startGame(); });
    document.getElementById('intro-tutorial-btn')?.addEventListener('click', showTutorial);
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

window.showTutorial = showTutorial;
window.closeTutorial = closeTutorial;
window.showPatchNotes = showPatchNotes;
window.closePatchNotes = closePatchNotes;

window.incrementGem = incrementGem;
window.buyUpgrade = buyUpgrade;
window.buyArtifact = buyArtifact;
window.save = save;
window.load = load;
window.prestige = prestige;
window.useSkill = useSkill;
window.pauseGame = pauseGame;
window.resumeGame = resumeGame;
window.startGame = startGame;
