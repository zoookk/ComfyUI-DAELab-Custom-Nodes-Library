import { badgeText } from './badge_ui_text.mjs?v=20260917-simple-1';
import { imagePoint } from './badge_build_preview_model.mjs';
import { attachImageColorLoupe, COLOR_SAMPLE_CURSOR } from './image_color_loupe.mjs?v=20261127-card-proportions';

function rgbSelection([red, green, blue], previousHue) {
    const value = Math.max(red, green, blue);
    const delta = value - Math.min(red, green, blue);
    let hue = previousHue;
    if (delta) {
        const sector = value === red ? (green-blue)/delta : value === green ? 2+(blue-red)/delta : 4+(red-green)/delta;
        hue = (sector*60+360)%360;
    }
    return {hue, saturation:value ? delta/value : 0, value:value/255};
}

function selectionRGB(hue, saturation, value) {
    const sector = Number(hue)/60;
    const middle = 1-Math.abs(sector%2-1);
    const primaries = [[1,middle,0],[middle,1,0],[0,1,middle],[0,middle,1],[middle,0,1],[1,0,middle]];
    return primaries[Math.floor(sector)%6].map(channel=>Math.round(255*value*(1-saturation+channel*saturation)));
}
// In-page picker avoids depending on the embedded browser's native color popup.
export function attachBadgeColorPicker(root, canvas, prepareSource, sample, live, {pickFromImage, canPickFromImage} = {}) {
    let target=null, sampling=false;
    const loupe = sample && attachImageColorLoupe(canvas,event=>{
        if (!sampling || !live()) return null;
        const r = canvas.getBoundingClientRect();
        const point = imagePoint(event.clientX-r.left,event.clientY-r.top,r.width,r.height,canvas.width,canvas.height);
        const value = point && sample(event);
        return value ? {x:point[0],y:point[1],value} : null;
    });
    const panel=document.createElement('div');panel.className='badge-color-popup';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label',badgeText("color_picker.text_001"));
    panel.innerHTML='<strong></strong><canvas width="240" height="130"></canvas><label><input type="range" min="0" max="360" value="180"></label><label><input type="text" maxlength="7"></label><div><button type="button" data-pick></button><button type="button" data-apply></button><button type="button" data-close></button></div>';
    panel.querySelector('strong').textContent = badgeText('color_picker.heading');
    panel.querySelector('canvas').setAttribute('aria-label', badgeText('color_picker.palette'));
    const labels = panel.querySelectorAll('label');
    labels[0].prepend(document.createTextNode(badgeText('color_picker.hue')));
    labels[1].prepend(document.createTextNode(badgeText('color_picker.hex_label')));
    panel.querySelector('input[type=text]').setAttribute('aria-label', badgeText('color_picker.hex_aria'));
    for (const key of ['pick', 'apply', 'close']) panel.querySelector(`[data-${key}]`).textContent = badgeText(`color_picker.${key}`);
    const pickButton = panel.querySelector('[data-pick]');
    const palette=panel.querySelector('canvas'),hue=panel.querySelector('input[type=range]'),hex=panel.querySelector('input[type=text]');
    const swatch = document.createElement('span');
    const point = document.createElement('span');
    let channels = [];
    let format, saturation = 0, brightness = 0;
    if (!sample) {
        panel.classList.add('cnl-edit-color-popup');
        if (pickFromImage) {
            pickButton.textContent = '';
            pickButton.title = '从底图取色';
            pickButton.setAttribute('aria-label',pickButton.title);
        } else pickButton.remove();
        panel.lastElementChild.prepend(panel.querySelector('[data-close]'));
        const area = document.createElement('div');
        area.className = 'cnl-edit-picker-area';
        palette.height = palette.width;
        palette.before(area);
        point.className = 'cnl-edit-picker-point';
        point.setAttribute('aria-hidden','true');
        area.append(palette,point);
        const adjustment = document.createElement('div');
        adjustment.className = 'cnl-edit-picker-adjustment';
        labels[0].before(adjustment);
        swatch.className = 'cnl-edit-picker-swatch';
        swatch.setAttribute('aria-hidden','true');
        hue.step = 'any';
        hue.setAttribute('aria-label',badgeText('color_picker.hue').trim());
        adjustment.append(swatch,hue);
        if (pickFromImage) adjustment.append(pickButton);
        labels[0].remove();
        const rgb = document.createElement('div');
        rgb.className = 'cnl-edit-picker-rgb';
        channels = ['R','G','B'].map(name => {
            const label = document.createElement('label');
            label.textContent = name;
            const input = document.createElement('input');
            input.type = 'number';
            input.min = '0';
            input.max = '255';
            input.required = true;
            label.append(input);
            rgb.append(label);
            return input;
        });
        const fields = document.createElement('div');
        fields.className = 'cnl-edit-picker-fields';
        format = document.createElement('select');
        format.setAttribute('aria-label','颜色格式');
        format.append(new Option('RGB','rgb'),new Option('HEX','hex'));
        const showFormat = () => {
            rgb.hidden = format.value !== 'rgb';
            hex.hidden = format.value !== 'hex';
        };
        format.addEventListener('change',showFormat);
        labels[1].before(fields);
        labels[1].remove();
        fields.append(format,rgb,hex);
        showFormat();
    }
    document.body.append(panel);
    const validHex = value => /^#[0-9a-f]{6}$/i.test(value);
    const colorHex = values => '#' + values.map(n=>n.toString(16).padStart(2,'0')).join('');
    function syncChannels(value) {
        if (!channels.length || !validHex(value)) return;
        channels.forEach((input,i)=>{ input.value = Number.parseInt(value.slice(1+i*2,3+i*2),16); });
        swatch.style.backgroundColor = value;
    }
    function showPoint() {
        point.style.left = saturation*100+'%';
        point.style.top = (1-brightness)*100+'%';
        point.style.backgroundColor = hex.value;
    }
    function syncPoint() {
        if (sample || !validHex(hex.value)) return;
        const selection = rgbSelection(channels.map(input=>input.valueAsNumber), Number(hue.value));
        hue.value = selection.hue;
        saturation = selection.saturation;
        brightness = selection.value;
        showPoint();
        paint();
    }
    function paint() {
        const ctx = palette.getContext('2d');
        const {width,height} = palette;
        const pureHue = `hsl(${hue.value} 100% 50%)`;
        if (!sample) hue.style.setProperty('--cnl-picker-hue',pureHue);
        ctx.fillStyle = pureHue;
        ctx.fillRect(0,0,width,height);
        const saturationRamp = ctx.createLinearGradient(0,0,width,0);
        saturationRamp.addColorStop(0,'white');
        saturationRamp.addColorStop(1,'transparent');
        ctx.fillStyle = saturationRamp;
        ctx.fillRect(0,0,width,height);
        const brightnessRamp = ctx.createLinearGradient(0,0,0,height);
        brightnessRamp.addColorStop(0,'transparent');
        brightnessRamp.addColorStop(1,'black');
        ctx.fillStyle = brightnessRamp;
        ctx.fillRect(0,0,width,height);
    }
    function selectPoint() {
        hex.value = colorHex(selectionRGB(hue.value,saturation,brightness));
        hex.setCustomValidity('');
        syncChannels(hex.value);
        showPoint();
    }
    function close(restoreFocus = false) {
        if (sample) {
            root.removeAttribute('data-badge-color-picking');
            loupe.hide();
            canvas.style.cursor = '';
        }
        panel.hidden = true;
        sampling = false;
        if (restoreFocus && target?.isConnected && live()) target.focus({preventScroll:true});
        target = null;
    }
    function apply(value) {
        if (format?.value === 'rgb') {
            if (channels.some(input=>!input.reportValidity())) return;
            value = colorHex(channels.map(input=>input.valueAsNumber));
        }
        if (!validHex(value)) {
            hex.setCustomValidity(badgeText("color_picker.text_003"));
            hex.reportValidity();
            return;
        }
        if (target?.isConnected && live()) {
            target.value = value;
            target.dispatchEvent(new Event('input',{bubbles:true}));
            target.dispatchEvent(new Event('change',{bubbles:true}));
        }
        close(!sample);
    }
    function open(event) {
        const input = event.target.closest?.('input[type=color]');
        if (!input || !root.contains(input) || input.disabled || !live()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (sample) {
            root.setAttribute('data-badge-color-picking', '');
            prepareSource();
            canvas.style.cursor = '';
        }
        target = input;
        if (pickFromImage) pickButton.disabled = !canPickFromImage();
        hex.value = input.value;
        hex.setCustomValidity('');
        syncChannels(input.value);
        panel.hidden = false;
        loupe?.hide();
        sampling = false;
        if (sample) paint();
        else syncPoint();

        const anchor = input.getBoundingClientRect();
        const popup = panel.getBoundingClientRect();
        const margin = 8;
        const gap = 6;
        const below = anchor.bottom + gap;
        const above = anchor.top - popup.height - gap;
        const top = below + popup.height <= innerHeight - margin ? below :
            above >= margin ? above : innerHeight - popup.height - margin;
        panel.style.left = Math.max(margin, Math.min(anchor.left, innerWidth - popup.width - margin)) + 'px';
        panel.style.top = Math.max(margin, Math.min(top, innerHeight - popup.height - margin)) + 'px';
        format?.focus({preventScroll:true});
    }
    root.addEventListener('click',open,true);
    hue.oninput = () => { paint(); if (!sample) selectPoint(); };
    hex.oninput = () => { hex.setCustomValidity(''); syncChannels(hex.value); syncPoint(); };
    for (const input of channels) input.oninput = () => {
        if (channels.some(channel=>!channel.validity.valid)) return;
        hex.value = colorHex(channels.map(channel=>channel.valueAsNumber));
        hex.setCustomValidity('');
        swatch.style.backgroundColor = hex.value;
        syncPoint();
    };
    function pickPalette(event) {
        const rect = palette.getBoundingClientRect();
        if (!sample) {
            saturation = Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
            brightness = 1-Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height));
            selectPoint();
            return;
        }
        const pixel = (value,start,length,size) => Math.max(0,Math.min(size-1,Math.floor((value-start)*size/length)));
        const x = pixel(event.clientX,rect.left,rect.width,palette.width);
        const y = pixel(event.clientY,rect.top,rect.height,palette.height);
        hex.value = colorHex([...palette.getContext('2d').getImageData(x,y,1,1).data].slice(0,3));
        hex.oninput();
    }
    palette.onpointerdown = event => {
        if (event.button !== 0) return;
        palette.setPointerCapture(event.pointerId);
        pickPalette(event);
    };
    palette.onpointermove = event => {
        if (palette.hasPointerCapture(event.pointerId)) pickPalette(event);
    };
    panel.querySelector('[data-apply]').onclick=()=>apply(hex.value);
    panel.querySelector('[data-close]').onclick=()=>close(!sample);
    pickButton.onclick=()=>{
        if (pickFromImage) {
            if (!target?.isConnected || !live() || !canPickFromImage()) return;
            const input = target;
            close();
            pickFromImage(input);
        } else if (sample) {
            sampling=true;panel.hidden=true;prepareSource();canvas.style.cursor=COLOR_SAMPLE_CURSOR;
        }
    };
    const pick=e=>{if(!sampling)return;const value=sample(e);if(value){e.preventDefault();e.stopImmediatePropagation();apply(value);}};
    canvas.addEventListener('click',pick,true);
    const key = event => {
        if (event.key !== 'Escape' || !target) return;
        event.preventDefault();
        event.stopPropagation();
        close(!sample);
    };
    window.addEventListener('keydown', key, true);
    const outside = event => {
        if (target && event.target !== target && !panel.contains(event.target)) close();
    };
    if (!sample) document.addEventListener('pointerdown',outside,true);
    return {close,dispose(){close();loupe?.dispose();panel.remove();root.removeEventListener('click',open,true);canvas.removeEventListener('click',pick,true);window.removeEventListener('keydown', key, true);document.removeEventListener('pointerdown',outside,true);}};
}
