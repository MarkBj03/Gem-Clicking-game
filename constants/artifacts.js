import { defaultArtifactValues, extraArtifactValues } from "./defaultValues.js";

function createUpgrades(){
    const upgradesContainer = document.getElementById("upgrades-container");
    const template = document.getElementById("upgrade-template").textContent;

    const list = defaultArtifactValues.concat((typeof extraArtifactValues !== 'undefined' && Array.isArray(extraArtifactValues)) ? extraArtifactValues : []);
    list.forEach((obj) => {
        let html= template;
        // ensure an id is available for the template
        const id = obj.id || (obj.title || '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

        // replace placeholders from template
        Object.keys(obj).forEach((key) => {
            const regex = new RegExp(`{{${key}}}`, 'g');
            html = html.replace(regex, obj[key]);
        });
        html = html.replace(/{{id}}/g, id);

        // show the description in the next-level info
        html = html.replace(new RegExp(`id="${id}-next-p">[\\s\\S]*?<\\/p>`), `id="${id}-next-p">${obj.description}</p>`);

        // artifacts should show level and multiplier info and allow leveling via buyArtifact.
        if(obj.type === 'artifact'){
            const rightHtml = `<div class="right-section">Lv <span class="${id}-level">0</span><div class="artifact-mult ${id}-mult">x1.00</div></div>`;
            html = html.replace(new RegExp(`<div class="right-section">[\\s\\S]*?<\\/div>`), rightHtml);
        }

    // artifacts are bought with relics, not gems — swap the gem icon to a relic icon
    html = html.replace(/<img src="assets\/gem.png" alt="" class="gem-img" draggable="false">/, '<img src="assets/relic.png" alt="" class="gem-img" draggable="false">');

        // artifact cards should call buyArtifact instead of buyUpgrade
        html = html.replace(/onclick="buyUpgrade\('/, `onclick="buyArtifact('`);

        // append without re-parsing the container's existing HTML
        upgradesContainer.insertAdjacentHTML('beforeend', html);
    })
}

createUpgrades();