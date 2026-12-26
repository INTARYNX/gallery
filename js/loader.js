/* Intro loader.
   The markup and its critical CSS are inline in index.html so the loader is
   visible on the first paint. This script loads the rest of the assets
   (style.css and the Google font), then hides the loader once the page content
   reports ready through window.__hideLoader(). */
(function () {
    const el = document.getElementById('loader');
    const root = document.documentElement;
    const shownAt = performance.now();
    let hidden = false;
    let resolveDone;
    window.__loaderDone = new Promise(function (resolve) { resolveDone = resolve; });

    function loadStylesheet(href, timeoutMs) {
        return new Promise(function (resolve) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = href;
            let settled = false;
            const finish = function () {
                if (settled) return;
                settled = true;
                resolve();
            };
            link.addEventListener('load', finish, { once: true });
            link.addEventListener('error', finish, { once: true });
            document.head.appendChild(link);
            setTimeout(finish, timeoutMs);
        });
    }

    // Same-origin page stylesheet, preloaded from index.html. It is applied
    // asynchronously so the loader's inline CSS paints immediately.
    const styles = loadStylesheet('style.css?v=5', 2500);
    // Web font is optional: a failed or slow Google request falls back to the
    // system monospace instead of blocking the reveal.
    const fonts = loadStylesheet(
        'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap',
        1500
    ).then(function () {
        const ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
        return Promise.race([ready, new Promise(function (resolve) { setTimeout(resolve, 800); })]);
    });

    function reveal() {
        el.classList.add('done');
        root.classList.remove('loading');
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400);
        resolveDone();
    }

    window.__hideLoader = function () {
        if (hidden) return;
        hidden = true;
        clearTimeout(failSafe);
        const remaining = Math.max(0, 350 - (performance.now() - shownAt));
        Promise.all([
            styles,
            fonts,
            new Promise(function (resolve) { setTimeout(resolve, remaining); })
        ]).then(reveal);
    };

    // Last resort: never let the loader trap the page, even if app.js fails.
    const failSafe = setTimeout(function () {
        if (hidden) return;
        hidden = true;
        reveal();
    }, 8000);
})();
