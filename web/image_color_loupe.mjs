export const COLOR_SAMPLE_CURSOR = `url("${new URL('./vendor/phosphor/eyedropper.svg?v=20261127-cursor',import.meta.url).href}") 3 17, crosshair`;

export function attachImageColorLoupe(canvas, readPixel) {
    const loupe = document.createElement('div');
    loupe.className = 'cnl-image-color-loupe';
    loupe.hidden = true;
    loupe.setAttribute('aria-hidden','true');
    loupe.style.cssText = 'position:fixed;z-index:100000;pointer-events:none;box-sizing:border-box;width:min(260px,calc(100vw - 16px));height:64px;background:#20282e;border:1px solid #52606b;border-radius:15px;padding:7px;color:#e4eaee;box-shadow:0 4px 18px #0008;font:12px/1.5 "DAELab PuHuiTi 3","Microsoft YaHei",sans-serif';
    const content = document.createElement('div');
    content.style.cssText = 'display:flex;align-items:center;gap:12px;height:100%';
    const zoom = document.createElement('canvas');
    const radius = 3, scale = 7;
    zoom.width = zoom.height = (radius*2+1)*scale;
    zoom.style.cssText = 'display:block;flex:none;width:48px;height:48px;box-sizing:border-box;border-radius:5px;border:1px solid #52606b;image-rendering:pixelated';
    const details = document.createElement('div');
    details.style.cssText = 'min-width:118px;display:grid;gap:3px';
    const color = document.createElement('div');
    color.style.cssText = 'display:flex;align-items:center;gap:6px';
    const swatch = document.createElement('span');
    swatch.style.cssText = 'width:13px;height:13px;border-radius:4px;border:1px solid #647885';
    const label = document.createElement('div');
    label.style.cssText = 'white-space:nowrap;font-variant-numeric:tabular-nums';
    const hint = document.createElement('div');
    hint.style.color = '#aab6c0';
    hint.textContent = '点击取色';
    color.append(swatch,label);
    details.append(color,hint);
    content.append(zoom,details);
    loupe.append(content);
    document.body.append(loupe);
    const ctx = zoom.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    function hide() { loupe.hidden = true; }
    function move(event) {
        if (event.pointerType === 'touch') { hide(); return; }
        const pixel = readPixel(event);
        if (!pixel) { hide(); return; }
        const {x,y,value} = pixel;
        const left = Math.max(0,x-radius), top = Math.max(0,y-radius);
        const right = Math.min(canvas.width,x+radius+1), bottom = Math.min(canvas.height,y+radius+1);
        const width = right-left, height = bottom-top;
        ctx.fillStyle = '#333';
        ctx.fillRect(0,0,zoom.width,zoom.height);
        ctx.drawImage(canvas,left,top,width,height,(left-x+radius)*scale,(top-y+radius)*scale,width*scale,height*scale);
        ctx.beginPath();
        for (let line = scale; line < zoom.width; line += scale) {
            ctx.moveTo(line+.5,0);
            ctx.lineTo(line+.5,zoom.height);
            ctx.moveTo(0,line+.5);
            ctx.lineTo(zoom.width,line+.5);
        }
        ctx.strokeStyle = '#1114';
        ctx.lineWidth = 1;
        ctx.stroke();
        const center = radius*scale;
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(center+.5,center+.5,scale,scale);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(center+.5,center+.5,scale,scale);
        const rgb = value.slice(1).match(/../g).map(hex=>Number.parseInt(hex,16));
        swatch.style.backgroundColor = value;
        label.textContent = 'RGB '+rgb.join(' ');
        loupe.hidden = false;
        const offset = 18, margin = 8;
        const side = (at,length,limit) => at+offset+length <= limit-margin ? at+offset : Math.max(margin,at-offset-length);
        loupe.style.left = side(event.clientX,loupe.offsetWidth,innerWidth)+'px';
        loupe.style.top = side(event.clientY,loupe.offsetHeight,innerHeight)+'px';
    }
    canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerleave',hide);
    return {
        hide,
        dispose() {
            canvas.removeEventListener('pointermove',move);
            canvas.removeEventListener('pointerleave',hide);
            loupe.remove();
        },
    };
}
