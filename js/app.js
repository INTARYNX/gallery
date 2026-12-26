const PAGE_TITLE = document.title;
let artworks = [];
let filteredArtworks = [];
let currentIndex = -1;
let apertureArt = null;
let activeList = null;
let latestPublished = null;
let publishedEntries = [];
let aperturePieces = [];

document.getElementById('year').textContent = new Date().getFullYear();

const gallery        = document.getElementById('gallery');
const searchInput    = document.getElementById('search');
const searchCounter  = document.getElementById('searchCounter');
const randomBtn      = document.getElementById('randomBtn');
const modal          = document.getElementById('modal');
const modalTitle     = document.getElementById('modalTitle');
const modalIframe    = document.getElementById('modalIframe');
const sourcePanel    = document.getElementById('sourcePanel');
const sourceCode     = document.getElementById('sourceCode');
const sourceBtn      = document.getElementById('sourceBtn');
const closeBtn       = document.getElementById('closeBtn');
const copyBtn        = document.getElementById('copyBtn');
const prevBtn        = document.getElementById('prevBtn');
const nextBtn        = document.getElementById('nextBtn');
let currentSource = '';

const apertureCard    = document.getElementById('apertureCard');
const apertureThumb   = document.getElementById('apertureThumb');
const apertureTag     = document.getElementById('apertureTag');
const apertureMeta    = document.getElementById('apertureMeta');
const apertureDetail  = document.getElementById('apertureDetail');
const apertureOpen    = document.getElementById('apertureOpen');
const apertureBluesky = document.getElementById('apertureBluesky');
const apertureArchive = document.getElementById('apertureArchive');
const apertureGrid    = document.getElementById('apertureGrid');
const canvasCount     = document.getElementById('canvasCount');
const modalActions    = document.querySelector('.modal-actions');
const mobileActions   = document.querySelector('.mobile-actions');
const tabAperture     = document.getElementById('tabAperture');
const tabCanvases     = document.getElementById('tabCanvases');
const apertureSection = document.getElementById('apertureSection');
const canvasesSection = document.getElementById('canvasesSection');
let activeView = 'aperture';
let apertureMetaText = 'Published on Bluesky';

function viewSuffix() {
    return activeView === 'canvases' ? '#canvases' : '';
}

function refreshViewMeta() {
    apertureMeta.textContent = activeView === 'aperture' ? apertureMetaText : '';
}

function setView(view, updateUrl = true) {
    activeView = view === 'canvases' ? 'canvases' : 'aperture';
    const isCanvas = activeView === 'canvases';
    apertureSection.hidden = isCanvas;
    canvasesSection.hidden = !isCanvas;
    tabAperture.classList.toggle('active', !isCanvas);
    tabCanvases.classList.toggle('active', isCanvas);
    tabAperture.setAttribute('aria-selected', String(!isCanvas));
    tabCanvases.setAttribute('aria-selected', String(isCanvas));
    refreshViewMeta();
    if (updateUrl) history.replaceState(null, '', window.location.pathname + viewSuffix());
}

tabAperture.addEventListener('click', () => setView('aperture'));
tabCanvases.addEventListener('click', () => setView('canvases'));
setView(window.location.hash === '#canvases' ? 'canvases' : 'aperture', false);

const artworksRequest = fetch('artworks.json', { cache: 'no-cache' }).then(r => r.json());
const publishedRequest = fetch('aperture/published.json', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : []))
    .catch(() => []);

function waitForFeaturedImage() {
    const img = apertureThumb;
    if (!img.getAttribute('src') || img.complete) return Promise.resolve();
    return new Promise((resolve) => {
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            img.removeEventListener('load', finish);
            img.removeEventListener('error', finish);
            resolve();
        };
        img.addEventListener('load', finish);
        img.addEventListener('error', finish);
        setTimeout(finish, 2500);
    });
}

function loadArchiveThumbs() {
    apertureGrid.querySelectorAll('img[data-src]').forEach((img) => {
        img.src = img.dataset.src;
        img.removeAttribute('data-src');
    });
}

function releaseLoader() {
    // The loader itself waits for the app stylesheet and the web font
    // (see js/loader.js); here we only report that the content is ready.
    if (window.__hideLoader) window.__hideLoader();
}

Promise.all([artworksRequest, publishedRequest])
    .then(([data, published]) => {
        artworks = data;
        // Liste absente : on garde le titre par defaut.
        publishedEntries = Array.isArray(published) ? published : [];
        latestPublished = publishedEntries.length ? publishedEntries[0] : null;
        if (latestPublished && latestPublished.tag) {
            const aperture = artworks.find(a => a.id === 'aperture');
            if (aperture) aperture.title = (latestPublished.name || 'Aperture') + ' #' + latestPublished.tag;
        }
        artworks.forEach(a => {
            a.url = a.id === 'aperture' ? 'artworks/aperture.html?v=6' : `artworks/${a.id}.html`;
            a.thumb = `thumbs/${a.id}.webp?v=3`;
        });
        apertureArt = artworks.find(a => a.id === 'aperture') || null;
        if (apertureArt) artworks = artworks.filter(a => a.id !== 'aperture');
        renderAperture(apertureArt, publishedEntries);
        const words = new Set();
        artworks.forEach(a => {
            words.add(a.title);
            a.title.split(/\s+/).forEach(w => { if (w.length > 1) words.add(w); });
        });
        if (window.__setBgWords) window.__setBgWords(Array.from(words));
        filteredArtworks = artworks.slice();
        document.getElementById('count').textContent = artworks.length + (apertureArt ? 1 : 0);
        canvasCount.textContent = '(' + artworks.length + ')';
        renderGallery();
        checkDirectLink();
        return waitForFeaturedImage();
    })
    .catch((error) => { console.error(error); })
    .then(() => {
        loadArchiveThumbs();
        releaseLoader();
    });

function renderAperture(art, entries) {
    if (!art) return;
    const list = Array.isArray(entries) ? entries : [];
    aperturePieces = list.map((entry) => ({
        id: 'aperture',
        noSource: true,
        seed: entry.seed || null,
        title: (entry.name || 'Aperture') + ' #' + entry.tag,
        url: 'artworks/aperture.html?v=6&seed=' + encodeURIComponent(entry.seed) + '&readonly=1',
        thumb: entry.thumbnail || 'thumbs/aperture.webp',
        tag: entry.tag || entry.seed || '3'
    }));
    const latest = list[0] || null;
    const latestTitle = aperturePieces[0] ? aperturePieces[0].title : art.title;
    apertureTag.textContent = latestTitle;
    apertureThumb.alt = latestTitle;
    apertureCard.setAttribute('aria-label', 'Open ' + latestTitle);
    const details = [];
    if (latest) {
        if (latest.seed) {
            details.push('seed ' + latest.seed);
            apertureThumb.src = (latest.thumbnail || 'thumbs/aperture.webp') + '?v=' + encodeURIComponent((latest.tag || latest.seed || '3') + '-720');
        }
        if (latest.post) {
            apertureBluesky.href = latest.post;
            apertureBluesky.hidden = false;
        }
        if (latest.timestamp) {
            const date = new Date(latest.timestamp);
            if (!Number.isNaN(date.getTime())) {
                apertureMetaText = 'Published on Bluesky · ' + date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                refreshViewMeta();
            }
        }
    }
    apertureDetail.textContent = details.join(' · ');
    if (!apertureThumb.getAttribute('src')) apertureThumb.src = 'thumbs/aperture.webp?v=3';
    apertureCard.addEventListener('click', () => openApertureAt(0));
    apertureCard.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openApertureAt(0); }
    });
    apertureOpen.addEventListener('click', (event) => { event.stopPropagation(); openApertureAt(0); });
    apertureBluesky.addEventListener('click', (event) => event.stopPropagation());
    if (apertureGrid) {
        apertureGrid.innerHTML = '';
        aperturePieces.slice(1).forEach((piece, offset) => {
            const index = offset + 1;
            const card = document.createElement('article');
            card.className = 'aperture-card';
            card.tabIndex = 0;
            card.setAttribute('role', 'button');
            card.setAttribute('aria-label', 'Open ' + piece.title);
            const img = document.createElement('img');
            img.dataset.src = piece.thumb + '?v=' + encodeURIComponent(piece.tag + '-720');
            img.alt = piece.title;
            img.width = 720;
            img.height = 720;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.fetchPriority = 'low';
            const title = document.createElement('div');
            title.className = 'aperture-card-title';
            title.textContent = piece.title;
            card.appendChild(img);
            card.appendChild(title);
            card.addEventListener('click', () => openApertureAt(index));
            card.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openApertureAt(index); }
            });
            apertureGrid.appendChild(card);
        });
        if (apertureArchive) apertureArchive.hidden = aperturePieces.length <= 1;
    }
}

function updateCounter() {
    const total = artworks.length;
    const shown = filteredArtworks.length;
    searchCounter.textContent = shown === total ? `${total}` : `${shown} / ${total}`;
}

/* ── Lazy loading des miniatures (IntersectionObserver) ── */
const loadedThumbs = new Set();
let galleryObserver = null;

if ('IntersectionObserver' in window) {
    galleryObserver = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            loadThumb(entry.target);
        }
    }, { rootMargin: '800px 0px', threshold: 0 });
}

function loadThumb(img) {
    const thumb = img.dataset.src;
    if (!thumb) return;
    const fallback = img.dataset.fallback;
    img.removeAttribute('data-src');

    const onLoad = () => {
        img.removeEventListener('error', onError);
        img.classList.add('loaded');
        loadedThumbs.add(thumb);
        const ph = img.previousElementSibling;
        if (ph) ph.style.display = 'none';
    };
    const onError = () => {
        if (!img.dataset.fallbackTried && fallback) {
            img.dataset.fallbackTried = '1';
            img.src = fallback;
            return;
        }
        img.removeEventListener('error', onError);
        img.style.display = 'none';
        const ph = img.previousElementSibling;
        if (ph) {
            ph.classList.add('no-preview');
            ph.style.animation = 'none';
            ph.style.background = '#f4f4f4';
            ph.textContent = 'No preview';
        }
    };
    img.addEventListener('load', onLoad, { once: true });
    img.addEventListener('error', onError);
    img.src = thumb;
}

function renderGallery() {
    if (galleryObserver) galleryObserver.disconnect();
    gallery.innerHTML = '';
    updateCounter();
    if (filteredArtworks.length === 0) {
        gallery.innerHTML = '<div class="no-results">No canvas found</div>';
        return;
    }
    const total = filteredArtworks.length;
    filteredArtworks.forEach((art, idx) => {
        const card = document.createElement('a');
        card.className = 'art-card';
        card.href = art.url;
        const priority = idx < 2 ? ' fetchpriority="high"' : '';
        card.innerHTML = `
            <div class="art-thumb">
                <div class="art-thumb-placeholder"></div>
                <img data-src="${art.thumb}" data-fallback="screenshots/${art.id}.png?v=3"${priority} decoding="async" width="800" height="600">
            </div>
            <div class="art-info">
                <div class="art-title">${art.title}</div>
                <div class="art-index">#${String(total - idx).padStart(3, '0')}</div>
            </div>
        `;
        card.addEventListener('click', (event) => {
            // A new tab opens the artwork's own page.
            if (event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            openArt(idx);
        });
        gallery.appendChild(card);
        const img = card.querySelector('img[data-src]');
        img.alt = art.description || art.title;
        if (galleryObserver) galleryObserver.observe(img);
        else loadThumb(img);
    });
}

searchInput.addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    filteredArtworks = q
        ? artworks.filter(a => a.title.toLowerCase().includes(q) || a.id.toLowerCase().includes(q))
        : artworks.slice();
    renderGallery();
});

function openArt(idx) {
    activeList = filteredArtworks;
    currentIndex = idx;
    openArtwork(filteredArtworks[idx]);
}

function openAperture() {
    openApertureAt(0);
}

function openApertureAt(index) {
    if (!aperturePieces.length) return;
    activeList = aperturePieces;
    currentIndex = Math.max(0, Math.min(index, aperturePieces.length - 1));
    openArtwork(activeList[currentIndex]);
}

function openArtwork(art) {
    modalTitle.textContent = art.title;
    modalIframe.src = art.url;
    modalIframe.title = art.title;
    modal.classList.add('active');
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    sourcePanel.classList.remove('active');
    sourceBtn.textContent = 'View Source';
    const hideSource = !!art.noSource;
    if (modalActions) modalActions.style.display = hideSource ? 'none' : '';
    if (mobileActions) mobileActions.style.display = hideSource ? 'none' : '';
    if (hideSource) {
        currentSource = '';
        sourceCode.textContent = '';
    } else {
        loadSource(art.url);
    }
    const artParams = new URLSearchParams();
    artParams.set('id', art.id);
    if (art.seed) artParams.set('seed', art.seed);
    history.replaceState(null, '', '?' + artParams.toString() + viewSuffix());
    document.title = `${art.title} · Intarynx's Gallery`;
    updateNavButtons();
    if (window.__pauseBg) window.__pauseBg(true);
}

function closeArt() {
    modal.classList.remove('active');
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    modalIframe.src = '';
    sourcePanel.classList.remove('active');
    currentIndex = -1;
    activeList = null;
    history.replaceState(null, '', window.location.pathname + viewSuffix());
    document.title = PAGE_TITLE;
    if (window.__pauseBg) window.__pauseBg(false);
}

function navigate(dir) {
    const list = activeList || filteredArtworks;
    const newIdx = currentIndex + dir;
    if (newIdx >= 0 && newIdx < list.length) {
        currentIndex = newIdx;
        openArtwork(list[newIdx]);
    }
}

function updateNavButtons() {
    const list = activeList || filteredArtworks;
    prevBtn.disabled = currentIndex <= 0;
    nextBtn.disabled = currentIndex >= list.length - 1;
}

function toggleSource() {
    sourcePanel.classList.toggle('active');
    sourceBtn.textContent = sourcePanel.classList.contains('active') ? 'Hide Source' : 'View Source';
}

async function loadSource(url) {
    try {
        const r = await fetch(url);
        // The artwork's own code, without the tags written by seo_build.py.
        currentSource = (await r.text()).replace(/<!-- ix-seo-(head|body):start -->[\s\S]*?<!-- ix-seo-\1:end -->\r?\n?/g, '');
        sourceCode.textContent = currentSource;
    } catch { sourceCode.textContent = '// Unable to load source'; }
}

function copySource() {
    navigator.clipboard.writeText(currentSource).then(() => {
        const t = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = t; }, 2000);
    });
}

function checkDirectLink() {
    const id = new URLSearchParams(window.location.search).get('id');
    if (id === 'aperture' && apertureArt) {
        setView('aperture', false);
        const seed = new URLSearchParams(window.location.search).get('seed');
        const found = seed ? aperturePieces.findIndex(piece => piece.seed === seed) : 0;
        openApertureAt(found >= 0 ? found : 0);
        return;
    }
    const idx = artworks.findIndex(a => a.id === id);
    if (idx !== -1) { setView('canvases', false); openArt(idx); }
}

sourceBtn.addEventListener('click', toggleSource);
closeBtn.addEventListener('click', closeArt);
copyBtn.addEventListener('click', copySource);
prevBtn.addEventListener('click', () => navigate(-1));
nextBtn.addEventListener('click', () => navigate(1));

const mobileSourceBtn = document.getElementById('mobileSourceBtn');
const mobileCopyBtn = document.getElementById('mobileCopyBtn');
const mobileSourceLabel = document.getElementById('mobileSourceLabel');
mobileSourceBtn.addEventListener('click', () => {
    toggleSource();
    mobileSourceLabel.textContent = sourcePanel.classList.contains('active') ? 'Hide Source' : 'View Source';
});
mobileCopyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(currentSource).then(() => {
        const i = mobileCopyBtn.innerHTML;
        mobileCopyBtn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg> Copied!';
        setTimeout(() => { mobileCopyBtn.innerHTML = i; }, 2000);
    });
});

randomBtn.addEventListener('click', () => {
    if (filteredArtworks.length === 0) return;
    const idx = Math.floor(Math.random() * filteredArtworks.length);
    openArt(idx);
});

/* ── Auto-hide header on scroll (mobile only) ── */
(function () {
    const header = document.querySelector('header');
    let lastY = window.scrollY;
    let ticking = false;
    const THRESHOLD = 10;

    function onScroll() {
        if (window.innerWidth > 600) {
            header.classList.remove('hidden');
            lastY = window.scrollY;
            ticking = false;
            return;
        }
        const y = window.scrollY;
        const diff = y - lastY;
        if (Math.abs(diff) < THRESHOLD) { ticking = false; return; }
        if (diff > 0 && y > 80) header.classList.add('hidden');
        else header.classList.remove('hidden');
        lastY = y;
        ticking = false;
    }

    window.addEventListener('scroll', () => {
        if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
    }, { passive: true });
})();
document.addEventListener('keydown', e => {
    if (!modal.classList.contains('active')) return;
    if (e.key === 'Escape') closeArt();
    else if (e.key === 'ArrowLeft') navigate(-1);
    else if (e.key === 'ArrowRight') navigate(1);
});
