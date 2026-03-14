import { defaultSkillValues, extraSkillValues } from "./defaultValues.js";

// exported list of skills (id, title, description, cd, cost, etc.) so other modules
// (like index.js) can bind behavior to them
export const skills = [];

function createUpgrades(){
    const upgradesContainer = document.getElementById("upgrades-container");
    const template = document.getElementById("upgrade-template").textContent;

    // build a combined list of skills (defaults + extras)
    const extras = (typeof extraSkillValues !== 'undefined' && Array.isArray(extraSkillValues)) ? extraSkillValues : [];
    const allSkills = defaultSkillValues.concat(extras);

    allSkills.forEach((skillObj) => {
        let html = template;

        // derive an id if not provided (slugified title)
        const id = skillObj.id || skillObj.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

        // replace any keys present in the object
        Object.keys(skillObj).forEach((key) => {
            const regex = new RegExp(`{{${key}}}`, 'g');
            html = html.replace(regex, skillObj[key]);
        });

        // replace any remaining {{id}} placeholders with the generated id
        html = html.replace(/{{id}}/g, id);

        // For skills we want the next-p area to show the skill description
        html = html.replace(new RegExp(`id="${id}-next-p">[\\s\\S]*?<\\/p>`), `id="${id}-next-p">${skillObj.description}</p>`);

        // replace the right-section with cooldown display
        html = html.replace(/<div class="right-section">[\s\S]*?<\/div>/, `<div class="right-section">CD <span id="${id}-cd">Ready</span></div>`);

        // switch the onclick handler to useSkill
        html = html.replace(/onclick="buyUpgrade\('/, `onclick="useSkill('`);

        // append safely
        upgradesContainer.insertAdjacentHTML('beforeend', html);

        // export the skill so the game logic can find and trigger it
        skills.push({ id, ...skillObj });
    });
}

createUpgrades();