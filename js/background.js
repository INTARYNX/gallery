/* ══════════════════════════════════════════════
   BACKGROUND — dubnobasswithmyheadman style
══════════════════════════════════════════════ */
(function () {
    const bg = document.getElementById('bg');

    let WORDS = ['generative','art','code','retro','visual','loop','signal','wave','drift','pulse'];

    function rnd(a,b){return a+Math.random()*(b-a);}
    function ri(a,b){return Math.floor(rnd(a,b));}
    function pick(arr){return arr[ri(0,arr.length)];}

    let W, H;

    function resize() {
        W = window.innerWidth;
        H = window.innerHeight;
    }
    resize();

    function makeLayerCanvas() {
        const el = document.createElement('canvas');
        el.width = W;
        el.height = H;
        el.style.opacity = '0';
        bg.appendChild(el);
        return el;
    }

    function renderDenseZone(o) {
        const nb = ri(1,3);
        for (let b = 0; b < nb; b++) {
            const cx = rnd(W*0.05, W*0.7), cy = rnd(H*0.05, H*0.7);
            const sz = rnd(6,13), lines = ri(6,18);
            const font = Math.random()<0.5 ? 'monospace' : 'sans-serif';
            o.fillStyle = '#000'; o.globalAlpha = 1;
            for (let l = 0; l < lines; l++) {
                const y = cy + l*sz*rnd(0.7,0.9);
                const targetW = rnd(W*0.12, W*0.45);
                let line = '';
                o.font = `bold ${sz}px ${font}`;
                while (o.measureText(line).width < targetW) line += pick(WORDS).replace(/ /g,'');
                const chars = line.split('');
                const spacing = targetW / chars.length;
                for (let i = 0; i < chars.length; i++) o.fillText(chars[i], cx + i*spacing, y);
            }
        }
    }

    function renderText(o) {
        o.clearRect(0,0,W,H);
        const sz = rnd(7,22);
        const font = Math.random()<0.5 ? 'monospace' : 'sans-serif';
        const angle = Math.random()<0.25 ? Math.PI/2 : rnd(-0.06,0.06);
        o.save();
        o.translate(W/2,H/2); o.rotate(angle); o.translate(-W/2,-H/2);
        let y = rnd(-sz*2, sz*2);
        while (y < H+sz*3) {
            let x = rnd(-sz*6, 0);
            const lineH = sz*rnd(0.9,1.3);
            while (x < W+sz*6) {
                const word = pick(WORDS);
                o.font = `${Math.random()<0.35?'bold ':''}${rnd(7,22)}px ${font}`;
                o.fillStyle = '#bbb'; o.globalAlpha = 1;
                o.fillText(word, x, y);
                x += o.measureText(word).width + sz*rnd(0.5,2);
            }
            y += lineH;
        }
        o.restore();
    }

    function renderBlocks(o) {
        o.clearRect(0,0,W,H);
        const nb = ri(2,5);
        for (let b = 0; b < nb; b++) {
            const bx=rnd(0,W*0.75), by=rnd(0,H*0.75);
            const bw=rnd(W*0.15,W*0.5), bh=rnd(H*0.08,H*0.25);
            const sz=rnd(8,18);
            o.fillStyle='#080808'; o.globalAlpha=1;
            o.font=`bold ${sz}px monospace`;
            for (let ly=by; ly<by+bh+sz; ly+=sz*rnd(0.55,0.75))
                for (let lx=bx; lx<bx+bw+sz*2; lx+=sz*rnd(0.55,0.8)) {
                    o.fillText(pick(WORDS).charAt(ri(0,6)), lx, ly);
                }
        }
        renderDenseZone(o);
    }

    let circlePhase = 0;
    function renderCircles(o) {
        o.clearRect(0,0,W,H);
        const nb=ri(3,6);
        for (let ci=0; ci<nb; ci++) {
            const cx=rnd(W*0.1,W*0.9), cy=rnd(H*0.1,H*0.9);
            const r=rnd(Math.min(W,H)*0.04, Math.min(W,H)*0.28);
            const sz=rnd(7,16);
            const word=(pick(WORDS)+' '+pick(WORDS)+' ').toUpperCase();
            const rings=ri(1,5);
            for (let ring=0; ring<rings; ring++) {
                const rr=r+ring*sz*rnd(0.9,1.6);
                const type=Math.random();
                if (type<0.35) {
                    const cc=Math.floor((2*Math.PI*rr)/(sz*0.58));
                    o.font=`${Math.random()<0.6?'bold ':''}${sz}px monospace`;
                    o.fillStyle='#080808'; o.globalAlpha=1;
                    for (let i=0;i<cc;i++) {
                        const angle=(i/cc)*Math.PI*2+circlePhase;
                        const c=Math.cos(angle-Math.PI/2), s=Math.sin(angle-Math.PI/2);
                        o.setTransform(c,s,-s,c,cx,cy);
                        o.fillText(word[i%word.length],0,-rr);
                    }
                    o.setTransform(1,0,0,1,0,0);
                } else if (type<0.55) {
                    const sA=rnd(0,Math.PI*2), eA=sA+rnd(Math.PI*0.3,Math.PI*2);
                    o.beginPath(); o.arc(cx,cy,rr,sA,eA);
                    o.strokeStyle='#080808'; o.lineWidth=rnd(0.5,3);
                    o.globalAlpha=rnd(0.5,1); o.stroke();
                } else if (type<0.72) {
                    const sA=rnd(0,Math.PI*2), span=rnd(Math.PI*0.3,Math.PI*1.5);
                    const cc=Math.floor((span*rr)/(sz*0.58));
                    o.font=`${Math.random()<0.6?'bold ':''}${sz}px monospace`;
                    o.fillStyle='#000'; o.globalAlpha=1;
                    for (let i=0;i<cc;i++) {
                        const angle=sA+(i/cc)*span+circlePhase;
                        const c=Math.cos(angle-Math.PI/2), s=Math.sin(angle-Math.PI/2);
                        o.setTransform(c,s,-s,c,cx,cy);
                        o.fillText(word[i%word.length],0,-rr);
                    }
                    o.setTransform(1,0,0,1,0,0);
                } else {
                    const sA=rnd(0,Math.PI*2), span=rnd(Math.PI*0.2,Math.PI*0.9);
                    const cc=Math.floor((span*rr)/(sz*0.3));
                    o.font=`bold ${sz}px monospace`; o.fillStyle='#000'; o.globalAlpha=1;
                    for (let i=0;i<cc;i++) {
                        const angle=sA+(i/cc)*span+circlePhase;
                        const c=Math.cos(angle-Math.PI/2), s=Math.sin(angle-Math.PI/2);
                        o.setTransform(c,s,-s,c,cx,cy);
                        for (let d=-sz*0.5;d<sz*0.5;d+=sz*0.25) o.fillText(word[i%word.length],0,-rr+d);
                    }
                    o.setTransform(1,0,0,1,0,0);
                }
            }
        }
        o.globalAlpha=1;
    }

    function renderScribbles(o) {
        o.clearRect(0,0,W,H);
        const nb=ri(4,9);
        for (let s=0;s<nb;s++) {
            const isW=Math.random()<0.35;
            o.strokeStyle=isW?'#fff':'#000'; o.fillStyle=isW?'#fff':'#000';
            o.lineWidth=rnd(0.5,4); o.globalAlpha=rnd(0.5,1);
            o.lineCap='round'; o.lineJoin='round';
            const type=Math.random();
            const sx=rnd(0,W), sy=rnd(0,H);
            if (type<0.3) {
                o.beginPath(); o.moveTo(sx,sy);
                const steps=ri(6,20);
                for (let i=0;i<steps;i++) {
                    o.quadraticCurveTo(sx+rnd(-W*0.3,W*0.3),sy+rnd(-H*0.3,H*0.3),
                                       sx+rnd(-W*0.35,W*0.35),sy+rnd(-H*0.35,H*0.35));
                }
                o.stroke();
            } else if (type<0.55) {
                const hx=rnd(0,W*0.7),hy=rnd(0,H*0.7),hw=rnd(W*0.05,W*0.3),hh=rnd(H*0.05,H*0.2);
                const gap=rnd(2,8);
                o.beginPath(); let tog=false;
                for (let yl=hy;yl<hy+hh;yl+=gap) {
                    o.moveTo(tog?hx+hw:hx,yl); o.lineTo(tog?hx:hx+hw,yl+gap*rnd(0.3,0.7));
                    tog=!tog;
                }
                o.stroke();
            } else if (type<0.72) {
                const maxR=rnd(W*0.03,W*0.18), turns=rnd(1.5,5), steps=ri(60,180);
                o.beginPath();
                for (let i=0;i<=steps;i++) {
                    const t=i/steps, angle=t*turns*Math.PI*2, r=t*maxR;
                    const px=sx+Math.cos(angle)*r, py=sy+Math.sin(angle)*r;
                    i===0?o.moveTo(px,py):o.lineTo(px,py);
                }
                o.stroke();
            } else if (type<0.86) {
                o.beginPath(); o.moveTo(sx,sy);
                const pts=ri(4,12);
                for (let i=0;i<pts;i++) o.lineTo(sx+rnd(-W*0.4,W*0.4),sy+rnd(-H*0.4,H*0.4));
                o.stroke();
            } else {
                o.beginPath();
                const bpts=ri(5,10), br=rnd(W*0.01,W*0.06);
                for (let i=0;i<=bpts;i++) {
                    const angle=(i/bpts)*Math.PI*2, r=br*rnd(0.5,1.4);
                    const px=sx+Math.cos(angle)*r, py=sy+Math.sin(angle)*r;
                    i===0?o.moveTo(px,py):o.lineTo(px,py);
                }
                o.closePath(); o.stroke();
            }
        }
        o.globalAlpha=1;
    }

    const LAYER_ORDER = ['text', 'blocks', 'circles', 'scribbles'];
    let layers;
    function initLayers() {
        bg.innerHTML = '';
        layers = {};
        LAYER_ORDER.forEach((key, index) => {
            const base = makeLayerCanvas();
            const target = makeLayerCanvas();
            const z = index * 2;
            base.style.zIndex = String(z);
            target.style.zIndex = String(z + 1);
            layers[key] = {
                base, target,
                baseCtx: base.getContext('2d'),
                targetCtx: target.getContext('2d'),
                alpha: 0, blending: false, z
            };
        });
    }
    initLayers();

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            const w = window.innerWidth, h = window.innerHeight;
            if (w === W && Math.abs(h - H) < 120) return;
            resize(); initLayers(); init();
        }, 200);
    });

    function startBlend(key, fn) {
        const s = layers[key];
        if (s.blending) return;
        const newBase = s.target;
        const newBaseCtx = s.targetCtx;
        const newTarget = s.base;
        const newTargetCtx = s.baseCtx;
        newBase.style.zIndex = String(s.z);
        newTarget.style.zIndex = String(s.z + 1);
        newBase.style.opacity = '1';
        newTarget.style.opacity = '0';
        s.base = newBase; s.baseCtx = newBaseCtx;
        s.target = newTarget; s.targetCtx = newTargetCtx;
        s.alpha = 0;
        s.blending = true;
        newTargetCtx.clearRect(0, 0, W, H);
        fn(newTargetCtx);
    }

    // Les couches sont empilees en canvas DOM : le fondu se fait par opacite,
    // sans recomposer une image plein ecran a chaque frame.
    function advanceBlends() {
        for (const key of LAYER_ORDER) {
            const s = layers[key];
            if (!s.blending) continue;
            s.alpha = Math.min(1, s.alpha + 0.012);
            s.base.style.opacity = String(1 - s.alpha);
            s.target.style.opacity = String(s.alpha);
            if (s.alpha >= 1) {
                s.blending = false;
                s.base.style.opacity = '0';
                s.target.style.opacity = '1';
            }
        }
    }

    function init() {
        for (const key of LAYER_ORDER) {
            const s = layers[key];
            s.blending = false;
            s.alpha = 0;
            s.base.style.opacity = '0';
            s.target.style.opacity = '1';
        }
        renderText(layers.text.targetCtx);
        renderBlocks(layers.blocks.targetCtx);
        renderCircles(layers.circles.targetCtx);
        renderScribbles(layers.scribbles.targetCtx);
    }

    const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const IS_MOBILE = window.matchMedia('(max-width: 768px)').matches;
    const MIN_FRAME_MS = IS_MOBILE ? 1000 / 24 : 0;   // cap background to 24 fps on mobile
    const CIRCLE_EVERY = IS_MOBILE ? 10 : 5;
    let frame = 0;
    let userPaused = false;
    let pageVisible = !document.hidden;
    let lastDraw = 0;
    let started = false;
    let scrolling = false;
    let scrollTimer = null;

    document.addEventListener('visibilitychange', () => {
        pageVisible = !document.hidden;
        lastDraw = 0;
    });

    // Freeze the background while the user scrolls so the browser can paint cards/images smoothly.
    window.addEventListener('scroll', () => {
        scrolling = true;
        lastDraw = 0;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => { scrolling = false; lastDraw = 0; }, 150);
    }, { passive: true });

    function draw() {
        frame++;
        if (frame%20===0) startBlend('text', renderText);
        if (frame%40===0) startBlend('blocks', renderBlocks);
        if (frame%CIRCLE_EVERY===0) { circlePhase+=0.015; startBlend('circles', renderCircles); }
        if (frame%55===0) startBlend('scribbles', renderScribbles);
        advanceBlends();
    }

    function loop(ts) {
        requestAnimationFrame(loop);
        if (userPaused || !pageVisible || scrolling) { lastDraw = 0; return; }
        if (MIN_FRAME_MS && ts - lastDraw < MIN_FRAME_MS) return;
        lastDraw = ts;
        draw();
    }

    function startBackground() {
        if (started) return;
        started = true;
        init();
        if (REDUCED_MOTION) return; // one static frame, no loop
        requestAnimationFrame(loop);
    }

    // Defer the expensive first render until the intro loader is gone.
    (window.__loaderDone || Promise.resolve()).then(function () {
        if ('requestIdleCallback' in window) {
            requestIdleCallback(startBackground, { timeout: 1500 });
        } else {
            setTimeout(startBackground, 60);
        }
    });

    window.__setBgWords = (w) => { WORDS = w; };
    window.__pauseBg = (p) => { userPaused = p; };
})();
