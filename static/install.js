(() => {
    const section = document.getElementById('install');
    const button = document.getElementById('installButton');
    const help = document.getElementById('installHelp');
    document.querySelector('.brand-wrap').append(section);
    const standalone = matchMedia('(display-mode: standalone)');
    let promptEvent, installed = false;

    const flag = 'tripura.installed';
    function remember(value) {
        installed = value;
        try {
            if (value) localStorage.setItem(flag,'1');
            else localStorage.removeItem(flag);
        } catch { /* Standalone detection still works without storage. */ }
    }
    function update() {
        if (standalone.matches || navigator.standalone) remember(true);
        section.hidden = installed || standalone.matches || navigator.standalone || !window.isSecureContext;
    }
    function instructions() {
        const ua = navigator.userAgent;
        if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1))
            return 'In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.';
        if (/Android/.test(ua))
            return 'In Chrome, open the ⋮ menu, tap Add to Home screen, then Install.';
        if (/Edg\//.test(ua))
            return 'In Microsoft Edge, open the menu, choose Apps, then Install this site as an app.';
        if (/Macintosh/.test(ua) && !/Chrome/.test(ua))
            return 'In Safari, choose File → Add to Dock, then click Add.';
        return 'In Chrome, open the ⋮ menu and choose Cast, save and share → Install page as app.';
    }
    function showHelp(visible) {
        help.hidden = !visible;
        button.setAttribute('aria-expanded',String(visible));
        if (visible) help.textContent = instructions();
    }
    window.addEventListener('beforeinstallprompt',event=>{
        event.preventDefault();
        promptEvent = event;
        // A fresh browser offer means the app can be installed again.
        remember(false);
        update();
    });
    window.addEventListener('appinstalled',()=>{
        remember(true);
        promptEvent = null;
        update();
    });
    function refresh() {
        try { installed = localStorage.getItem(flag)==='1'; } catch {}
        update();
    }
    window.addEventListener('pageshow',refresh);
    window.addEventListener('storage',event=>{ if (event.key===flag) refresh(); });
    standalone.addEventListener('change',update);
    document.addEventListener('pointerdown',event=>{
        if (!help.hidden && !section.contains(event.target)) showHelp(false);
    });
    document.addEventListener('keydown',event=>{
        if (event.key==='Escape' && !help.hidden) showHelp(false);
    });
    button.onclick = async ()=>{
        if (!promptEvent) return showHelp(help.hidden);
        const event = promptEvent;
        promptEvent = null;
        showHelp(false);
        try {
            await event.prompt();
            if ((await event.userChoice).outcome==='accepted') section.hidden = true;
        } catch { showHelp(true); }
    };
    refresh();
})();
