/*
 * XS-Pedia Comic Theme runtime for Pterodactyl Panel 1.x.
 * Visual-only enhancement. It does not replace Pterodactyl's router, upload
 * handlers, API calls, authentication or server controls.
 */
(function () {
    'use strict';

    if (window.__XSPediaComicThemeV144) return;
    window.__XSPediaComicThemeV144 = true;

    var STORAGE_KEY = 'xspedia-comic-theme-settings-v1';
    var PALETTE = {
        blue:   { label: 'Biru',   color: '#2864e8', dark: '#1746a2', soft: '#dbeafe', end: '#69d4eb' },
        purple: { label: 'Ungu',   color: '#7c3aed', dark: '#5521b5', soft: '#ede9fe', end: '#c4b5fd' },
        red:    { label: 'Merah',  color: '#e43b4f', dark: '#a91f35', soft: '#fee2e2', end: '#fb7185' },
        green:  { label: 'Hijau',  color: '#159b62', dark: '#0c7045', soft: '#dcfce7', end: '#6ee7b7' },
        orange: { label: 'Oranye', color: '#f07818', dark: '#b94e0b', soft: '#ffedd5', end: '#fdba74' },
        pink:   { label: 'Pink',   color: '#db2777', dark: '#9d174d', soft: '#fce7f3', end: '#f9a8d4' },
        cyan:   { label: 'Cyan',   color: '#0891b2', dark: '#0e7490', soft: '#cffafe', end: '#67e8f9' }
    };
    var ROUTE_PATTERN = /\/server\/[^/]+\/(console|files|databases|schedules|users|backups|network|startup|settings|activity)(?:\/|$|[?#])/i;
    var settings = { accent: 'blue', gradient: true, wallpaper: '', logo: '', whatsapp: '' };
    var navMenu = null;
    var navDrawer = null;
    var navBackdrop = null;
    var menuListenersBound = false;
    var lastButtonCheck = 0;
    var selectedFileName = '';
    var selectedLogoName = '';
    var settingsSnapshot = null;
    var observer = null;
    var originalFaviconHref = null;

    function loadSettings() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            var saved = JSON.parse(raw);
            if (saved && PALETTE[saved.accent]) settings.accent = saved.accent;
            if (saved && typeof saved.gradient === 'boolean') settings.gradient = saved.gradient;
            if (saved && typeof saved.wallpaper === 'string' && saved.wallpaper.indexOf('data:image/') === 0) settings.wallpaper = saved.wallpaper;
            if (saved && typeof saved.logo === 'string' && saved.logo.indexOf('data:image/') === 0) settings.logo = saved.logo;
            if (saved && typeof saved.whatsapp === 'string') settings.whatsapp = saved.whatsapp.replace(/\D/g, '');
        } catch (error) {
            console.warn('[XS-PEDIA] Pengaturan tema tidak dapat dibaca:', error);
        }
    }

    function getPalette() {
        return PALETTE[settings.accent] || PALETTE.blue;
    }

    function applySettings() {
        var palette = getPalette();
        var root = document.documentElement;
        root.style.setProperty('--xpc-blue', palette.color);
        root.style.setProperty('--xpc-blue-dark', palette.dark);
        root.style.setProperty('--xpc-accent-soft', palette.soft);
        root.style.setProperty('--xpc-accent-end', palette.end);
        root.style.setProperty('--xpc-accent-gradient', settings.gradient
            ? 'linear-gradient(115deg, ' + palette.color + ' 0%, ' + palette.end + ' 100%)'
            : palette.color);
        root.style.setProperty('--xpc-accent-gradient-strong', settings.gradient
            ? 'linear-gradient(115deg, ' + palette.dark + ' 0%, ' + palette.color + ' 100%)'
            : palette.color);

        var isAdmin = document.body.classList.contains('skin-blue');
        var hasWallpaper = Boolean(settings.wallpaper) && !isAdmin;
        document.body.classList.toggle('xpc-wallpaper-active', hasWallpaper);
        if (settings.wallpaper) root.style.setProperty('--xpc-wallpaper-image', 'url("' + settings.wallpaper + '")');
        else root.style.removeProperty('--xpc-wallpaper-image');

        document.body.classList.toggle('xpc-has-logo', Boolean(settings.logo));
        if (settings.logo) root.style.setProperty('--xpc-logo', 'url("' + settings.logo + '")');
        applyPageClasses();
        applyBrandLogo();
        applyFavicon();
    }

    function isServerPage() {
        return /\/server\/[^/]+(?:\/|$)/i.test(window.location.pathname);
    }

    function isFilesPage() {
        return /\/server\/[^/]+\/files(?:\/|$)/i.test(window.location.pathname);
    }

    function isLoginPage() {
        return /\/auth(?:\/|$)/i.test(window.location.pathname) || /\/login(?:\/|$)/i.test(window.location.pathname);
    }

    function isServerListPage() {
        return !isServerPage() && !isLoginPage() && !document.body.classList.contains('skin-blue');
    }

    function applyPageClasses() {
        var body = document.body;
        if (!body) return;
        var path = window.location.pathname || '';
        var clientPage = !body.classList.contains('skin-blue');
        body.classList.toggle('xpc-client-page', clientPage);
        body.classList.toggle('xpc-login-page', clientPage && isLoginPage());
        body.classList.toggle('xpc-server-page', clientPage && isServerPage());
        body.classList.toggle('xpc-server-list-page', clientPage && isServerListPage());
        body.classList.toggle('xpc-files-page', clientPage && isFilesPage());
        body.classList.toggle('xpc-activity-page', clientPage && /\/server\/[^/]+\/activity/i.test(path));
        body.classList.toggle('xpc-network-page', clientPage && /\/server\/[^/]+\/network/i.test(path));
        applyWallpaperSurface();
    }

    function applyWallpaperSurface() {
        if (!document.body.classList.contains('xpc-wallpaper-active')) return;
        var app = document.getElementById('app');
        if (!app) return;
        app.classList.add('xpc-wallpaper-app');
        if (app.firstElementChild) app.firstElementChild.classList.add('xpc-wallpaper-app-root');
    }

    function applyBrandLogo() {
        var oldLogo = document.querySelector('.xpc-login-brand');
        var customLogo = false; // logo login dipasang oleh modul login di bawah
        // A custom logo replaces Pterodactyl's mascot (hidden through CSS).
        document.body.classList.toggle('xpc-custom-login-logo', customLogo);
        if (!customLogo) {
            if (oldLogo) oldLogo.remove();
            return;
        }

        var app = document.getElementById('app') || document.body;
        var passwordInput = app.querySelector('input[type="password"]');
        var form = passwordInput ? passwordInput.closest('form') : app.querySelector('form');
        var card = null;
        if (form) {
            card = form.closest('[data-testid="login-card"], .auth-card');
            if (!card) {
                var parent = form.parentElement;
                for (var depth = 0; parent && depth < 6 && parent !== app; depth++, parent = parent.parentElement) {
                    var rect = parent.getBoundingClientRect();
                    if (rect.width >= 250 && rect.height >= 180) {
                        card = parent;
                        break;
                    }
                }
            }
        }
        if (!card) {
            if (oldLogo) oldLogo.remove();
            return;
        }

        var brand = oldLogo || document.createElement('div');
        if (!oldLogo) {
            brand.className = 'xpc-login-brand';
            brand.setAttribute('aria-label', 'Logo panel');
            var image = document.createElement('img');
            image.alt = 'Logo panel';
            image.draggable = false;
            image.className = 'xpc-brand-img';
            brand.appendChild(image);
        }
        var img = brand.querySelector('img');
        if (img.src !== settings.logo) img.src = settings.logo;
        // Keep it as the first item in the card so it follows the card's own layout.
        if (brand.parentElement !== card || card.firstElementChild !== brand) {
            card.insertBefore(brand, card.firstElementChild);
        }
    }

    function applyFavicon() {
        var icon = document.querySelector('link[rel~="icon"]');
        if (!icon && settings.logo) {
            icon = document.createElement('link');
            icon.rel = 'icon';
            document.head.appendChild(icon);
        }
        if (!icon) return;
        if (originalFaviconHref === null) originalFaviconHref = icon.getAttribute('href') || '';
        icon.href = settings.logo || originalFaviconHref;
    }

    function routeLinks(container) {
        if (!container) return [];
        return Array.prototype.filter.call(container.querySelectorAll('a[href]'), function (link) {
            return ROUTE_PATTERN.test(link.getAttribute('href') || '');
        });
    }

    function findServerNavigation() {
        var root = document.getElementById('app') || document;
        var candidates = root.querySelectorAll('nav, [role="navigation"], ul');
        var best = null;
        var bestHits = 0;
        var bestSize = Infinity;
        Array.prototype.forEach.call(candidates, function (container) {
            if (container.id === 'xpc-server-menu-root' || container.closest('#xpc-server-menu-root')) return;
            var hits = routeLinks(container).length;
            if (hits < 5) return;
            var size = container.querySelectorAll('*').length;
            if (hits > bestHits || (hits === bestHits && size < bestSize)) {
                best = container;
                bestHits = hits;
                bestSize = size;
            }
        });
        return best;
    }

    function routeLabel(link) {
        var label = (link.textContent || '').replace(/\s+/g, ' ').trim();
        if (!label) label = link.getAttribute('aria-label') || link.getAttribute('title') || 'Menu';
        return label;
    }

    function ensureServerMenu() {
        if (navMenu && navMenu.isConnected && navDrawer && navBackdrop) return navMenu;
        removeServerMenu();

        navMenu = document.createElement('div');
        navMenu.id = 'xpc-server-menu-root';
        navMenu.className = 'xpc-server-menu-root';
        navMenu.innerHTML = [
            '<button type="button" class="xpc-server-menu-trigger" aria-expanded="false" aria-controls="xpc-server-drawer">',
            '  <span class="xpc-server-menu-bars" aria-hidden="true"><i></i><i></i><i></i></span>',
            '  <span class="xpc-server-menu-current">Menu server</span>',
            '</button>'
        ].join('');
        document.body.appendChild(navMenu);

        navDrawer = document.createElement('aside');
        navDrawer.id = 'xpc-server-drawer';
        navDrawer.className = 'xpc-server-drawer';
        navDrawer.setAttribute('aria-label', 'Menu server');
        navDrawer.innerHTML = [
            '<div class="xpc-server-drawer-head"><span>MENU SERVER</span>',
            '<button type="button" class="xpc-server-drawer-close" aria-label="Tutup menu">&times;</button></div>',
            '<nav class="xpc-server-drawer-list" aria-label="Menu server"></nav>'
        ].join('');
        document.body.appendChild(navDrawer);

        navBackdrop = document.createElement('div');
        navBackdrop.className = 'xpc-server-drawer-backdrop';
        document.body.appendChild(navBackdrop);

        navMenu.querySelector('.xpc-server-menu-trigger').addEventListener('click', function () {
            setMenuOpen(!isMenuOpen());
        });
        navDrawer.querySelector('.xpc-server-drawer-close').addEventListener('click', function () {
            setMenuOpen(false);
        });
        navBackdrop.addEventListener('click', function () {
            setMenuOpen(false);
        });
        if (!menuListenersBound) {
            menuListenersBound = true;
            document.addEventListener('keydown', function (event) {
                if (event.key === 'Escape') setMenuOpen(false);
            });
        }
        return navMenu;
    }

    function setMenuOpen(open) {
        if (!navMenu || !navDrawer || !navBackdrop) return;
        navDrawer.classList.toggle('is-open', open);
        navBackdrop.classList.toggle('is-open', open);
        navMenu.querySelector('.xpc-server-menu-trigger').setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function isMenuOpen() {
        return Boolean(navDrawer) && navDrawer.classList.contains('is-open');
    }

    function renderServerMenu(nativeNav) {
        var root = ensureServerMenu();
        var list = navDrawer.querySelector('.xpc-server-drawer-list');
        var links = routeLinks(nativeNav);
        var match = window.location.pathname.match(ROUTE_PATTERN);
        var currentRoute = match ? match[1].toLowerCase() : 'console';
        var signature = currentRoute + '||' + links.map(function (link) {
            return link.getAttribute('href') + '|' + routeLabel(link);
        }).join('||');
        if (root.__xpcSignature !== signature) {
            root.__xpcSignature = signature;
            list.innerHTML = '';
            links.forEach(function (original) {
                var linkMatch = (original.getAttribute('href') || '').match(ROUTE_PATTERN);
                var active = Boolean(linkMatch) && linkMatch[1].toLowerCase() === currentRoute;
                var item = document.createElement('a');
                item.href = original.href;
                item.className = 'xpc-server-drawer-item' + (active ? ' is-active' : '');
                item.setAttribute('role', 'menuitem');
                item.textContent = routeLabel(original);
                if (active) item.setAttribute('aria-current', 'page');
                item.addEventListener('click', function (event) {
                    event.preventDefault();
                    setMenuOpen(false);
                    // Invoke Pterodactyl's own router link so React Router handles the navigation.
                    original.click();
                });
                list.appendChild(item);
            });
        }
        var activeItem = list.querySelector('.is-active');
        root.querySelector('.xpc-server-menu-current').textContent = activeItem ? activeItem.textContent : 'Menu server';
        return root;
    }

    function removeServerMenu() {
        [navMenu, navDrawer, navBackdrop].forEach(function (node) {
            if (node) node.remove();
        });
        navMenu = null;
        navDrawer = null;
        navBackdrop = null;
    }

    function markServerNavigation() {
        if (!isServerPage()) return;
        var nativeNav = findServerNavigation();
        if (!nativeNav) return;

        nativeNav.classList.add('xpc-server-nav-hidden');
        var rect = nativeNav.getBoundingClientRect();
        var root = renderServerMenu(nativeNav);
        root.style.top = (rect.top + window.pageYOffset) + 'px';
        root.style.left = (rect.left + window.pageXOffset + 10) + 'px';
    }

    // Grey panels on client pages become light comic paper. Text inside them is darkened
    // (labels, helper text) so it stays readable. Dark surfaces such as the console are left alone.
    function softenGreyPanels() {
        var root = document.getElementById('app');
        if (!root) return;
        Array.prototype.forEach.call(root.querySelectorAll('div, section, aside'), function (node) {
            if (node.__xpcSoftChecked) return;
            node.__xpcSoftChecked = true;
            var color = parseColor(window.getComputedStyle(node).backgroundColor);
            if (!color || color.a < 0.5) return;
            var spread = Math.max(color.r, color.g, color.b) - Math.min(color.r, color.g, color.b);
            var average = (color.r + color.g + color.b) / 3;
            if (spread <= 28 && average >= 60 && average <= 160) node.classList.add('xpc-soft-panel');
        });
    }

    function parseColor(value) {
        var match = (value || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!match) return null;
        return { r: +match[1], g: +match[2], b: +match[3], a: match[4] === undefined ? 1 : parseFloat(match[4]) };
    }

    function luminance(color) {
        return (0.299 * color.r + 0.587 * color.g + 0.114 * color.b) / 255;
    }

    // Colour behind an element: a colour object, 'unknown' (a gradient or image), or null (nothing).
    function effectiveBackground(element) {
        var node = element;
        while (node && node.nodeType === 1) {
            var style = window.getComputedStyle(node);
            if (/url\(|linear-gradient/.test(style.backgroundImage || '')) return 'unknown';
            var color = parseColor(style.backgroundColor);
            if (color && color.a >= 0.5) return color;
            node = node.parentElement;
        }
        return null;
    }

    // Some buttons ended up with light text on a light surface, so their label was invisible.
    // Check each button's real colours and fix the label colour (or give it the accent surface).
    function fixButtonContrast() {
        var now = Date.now();
        if (now - lastButtonCheck < 400) return;
        lastButtonCheck = now;
        var root = document.getElementById('app');
        if (!root) return;
        Array.prototype.forEach.call(root.querySelectorAll('button'), function (button) {
            var label = (button.textContent || '').trim().toLowerCase();
            if (label === 'start') {
                button.classList.add('xpc-power-start');
                return;
            }
            if (label === 'restart') {
                button.classList.add('xpc-power-restart');
                return;
            }
            if (label === 'stop' || label === 'kill') {
                button.classList.add('xpc-power-stop');
                return;
            }
            var text = parseColor(window.getComputedStyle(button).color);
            var textLight = Boolean(text) && luminance(text) > 0.6;
            var behind = effectiveBackground(button);
            var lightBehind = Boolean(behind) && behind !== 'unknown' && luminance(behind) > 0.6;
            button.classList.toggle('xpc-btn-dark-text', textLight && lightBehind);
            button.classList.toggle('xpc-btn-accent', textLight && behind === null);
        });
    }

    // Find the full-width client top bar (logo, search, server list, account) and give it comic styling.
    function markClientTopbar() {
        var app = document.getElementById('app');
        if (!app || document.body.classList.contains('skin-blue')) return;
        var brand = app.querySelector('.font-header') || app.querySelector('a[href="/"]');
        if (!brand) return;
        brand.classList.add('xpc-brand-link');
        var bar = null;
        var node = brand;
        for (var depth = 0; node && node !== app && depth < 7; depth++, node = node.parentElement) {
            var rect = node.getBoundingClientRect();
            var fullWidth = rect.width >= window.innerWidth * 0.9;
            var barHeight = rect.height >= 30 && rect.height <= 120;
            if (fullWidth && barHeight) bar = node;
            else if (bar) break;
        }
        if (bar) bar.classList.add('xpc-comic-topbar');
    }

    // With a WhatsApp number set, the top-bar brand opens that chat. Without one it keeps Pterodactyl's link.
    function handleBrandClick(event) {
        if (!settings.whatsapp || !event.target || !event.target.closest) return;
        if (!event.target.closest('.xpc-brand-link')) return;
        event.preventDefault();
        event.stopPropagation();
        window.open('https://wa.me/' + settings.whatsapp, '_blank', 'noopener');
    }

    function createWhatsappDialog() {
        if (document.getElementById('xpc-wa-overlay')) return;
        var overlay = document.createElement('div');
        overlay.id = 'xpc-wa-overlay';
        overlay.className = 'xpc-theme-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML = [
            '<section class="xpc-theme-dialog" role="dialog" aria-modal="true" aria-labelledby="xpc-wa-title">',
            '  <header class="xpc-theme-dialog-head">',
            '    <div><span class="xpc-theme-kicker">XS-PEDIA / CONTACT</span><h2 id="xpc-wa-title">Link WhatsApp</h2></div>',
            '    <button type="button" class="xpc-theme-close" data-xpc-close aria-label="Tutup">&times;</button>',
            '  </header>',
            '  <div class="xpc-theme-dialog-body">',
            '    <section class="xpc-theme-section"><h3>Nomor tujuan</h3>',
            '      <p>Judul/logo di navbar atas akan membuka chat WhatsApp ke nomor ini. Kosongkan nomor untuk kembali ke Pterodactyl.</p>',
            '      <input type="tel" id="xpc-wa-input" class="xpc-wa-input" inputmode="tel" autocomplete="off" placeholder="Contoh: 081234567890">',
            '      <div class="xpc-wa-preview" id="xpc-wa-preview"></div>',
            '    </section>',
            '    <div class="xpc-theme-feedback" id="xpc-wa-feedback" role="status" aria-live="polite"></div>',
            '  </div>',
            '  <footer class="xpc-theme-dialog-foot"><button type="button" class="xpc-theme-cancel" data-xpc-close>Tutup</button><button type="button" class="xpc-theme-clear" id="xpc-wa-clear">Hapus nomor</button><button type="button" class="xpc-theme-save" id="xpc-wa-save">Simpan</button></footer>',
            '</section>'
        ].join('');
        document.body.appendChild(overlay);

        overlay.addEventListener('click', function (event) {
            if (event.target === overlay || event.target.closest('[data-xpc-close]')) closeWhatsappDialog();
        });
        overlay.querySelector('#xpc-wa-input').addEventListener('input', updateWhatsappPreview);
        overlay.querySelector('#xpc-wa-save').addEventListener('click', saveWhatsapp);
        overlay.querySelector('#xpc-wa-clear').addEventListener('click', function () {
            overlay.querySelector('#xpc-wa-input').value = '';
            saveWhatsapp();
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && overlay.classList.contains('xpc-open')) closeWhatsappDialog();
        });
    }

    function openWhatsappDialog() {
        createWhatsappDialog();
        var overlay = document.getElementById('xpc-wa-overlay');
        overlay.querySelector('#xpc-wa-input').value = settings.whatsapp || '';
        overlay.querySelector('#xpc-wa-feedback').textContent = '';
        updateWhatsappPreview();
        overlay.classList.add('xpc-open');
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('xpc-theme-modal-open');
    }

    function closeWhatsappDialog() {
        var overlay = document.getElementById('xpc-wa-overlay');
        if (!overlay) return;
        overlay.classList.remove('xpc-open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('xpc-theme-modal-open');
    }

    // 0812... becomes 62812..., so Indonesian numbers can be typed the usual way.
    function normalizeWhatsapp(raw) {
        var digits = String(raw || '').replace(/\D/g, '');
        if (!digits) return '';
        if (digits.charAt(0) === '0') return '62' + digits.slice(1);
        if (digits.charAt(0) === '8') return '62' + digits;
        return digits;
    }

    function updateWhatsappPreview() {
        var overlay = document.getElementById('xpc-wa-overlay');
        if (!overlay) return;
        var digits = normalizeWhatsapp(overlay.querySelector('#xpc-wa-input').value);
        overlay.querySelector('#xpc-wa-preview').textContent = digits
            ? 'Judul/logo membuka https://wa.me/' + digits
            : 'Belum diisi: judul/logo mengarah ke Pterodactyl';
    }

    function saveWhatsapp() {
        var overlay = document.getElementById('xpc-wa-overlay');
        if (!overlay) return;
        var feedback = overlay.querySelector('#xpc-wa-feedback');
        var digits = normalizeWhatsapp(overlay.querySelector('#xpc-wa-input').value);
        if (digits && (digits.length < 8 || digits.length > 15)) {
            feedback.textContent = 'Nomor tidak valid. Gunakan 8 sampai 15 angka, contoh 081234567890.';
            return;
        }
        settings.whatsapp = digits;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (error) {
            feedback.textContent = 'Penyimpanan browser penuh atau diblokir.';
            return;
        }
        overlay.querySelector('#xpc-wa-input').value = digits;
        updateWhatsappPreview();
        feedback.textContent = digits
            ? 'Tersimpan. Judul/logo akan membuka WhatsApp ke ' + digits + '.'
            : 'Nomor dihapus. Judul/logo kembali mengarah ke Pterodactyl.';
    }

    function fixFileManagerControls() {
        var onFiles = isFilesPage();
        document.body.classList.toggle('xpc-files-page', onFiles && !document.body.classList.contains('skin-blue'));
        if (!onFiles) return;

        var controls = document.querySelectorAll('#app button, #app [role="button"], #app a[role="button"]');
        Array.prototype.forEach.call(controls, function (control) {
            var label = [control.innerText, control.textContent, control.getAttribute('aria-label'), control.getAttribute('title')]
                .filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
            if (!/\bupload\b|\bunggah\b/i.test(label)) return;
            control.classList.add('xpc-native-upload-control');
        });
    }

    // Pterodactyl 1.x renders file rows using CSS-module names such as
    // "style_file_row__abc123". Mark those exact rows so the comic card CSS
    // does not have to guess at generic flex containers or alter toolbar layout.
    function markFileManagerElements() {
        if (!isFilesPage() || document.body.classList.contains('skin-blue')) return;
        var root = document.getElementById('app');
        if (!root) return;

        var rows = root.querySelectorAll('[class*="file_row"], [class*="file-row"]');
        var fileListParents = [];
        Array.prototype.forEach.call(rows, function (row) {
            row.classList.add('xpc-file-row');
            var details = row.querySelector('[class*="details"]');
            if (details) details.classList.add('xpc-file-details');
            // The parent containing the repeated file rows is the full list area.
            // Mark that existing React node instead of inserting a wrapper (which
            // could disturb React's DOM reconciliation).
            var listParent = row.parentElement;
            if (listParent && fileListParents.indexOf(listParent) === -1) {
                fileListParents.push(listParent);
            }
        });
        fileListParents.forEach(function (parent) {
            var directRows = parent.querySelectorAll(':scope > [class*="file_row"], :scope > [class*="file-row"]');
            if (directRows.length >= 2) parent.classList.add('xpc-file-list-panel');
        });

        // Breadcrumbs contain the fixed "home / container" trail in Pterodactyl.
        // Give only that breadcrumb strip a light paper surface for contrast on wallpapers.
        Array.prototype.forEach.call(root.querySelectorAll('a'), function (link) {
            if ((link.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase() !== 'container') return;
            var parent = link.parentElement;
            if (!parent || !/\bhome\b/i.test(parent.textContent || '') || !parent.querySelector('span')) return;
            parent.classList.add('xpc-file-breadcrumb');
        });

        // Action area is a CSS-module class in the stock FileManagerContainer.
        Array.prototype.forEach.call(root.querySelectorAll('[class*="manager_actions"]'), function (node) {
            node.classList.add('xpc-file-actions');
        });
    }

    function markServerWidgets() {
        var onServerPage = isServerPage();
        document.body.classList.toggle('xpc-server-page', onServerPage && !document.body.classList.contains('skin-blue'));
        if (!onServerPage) return;

        var metricPattern = /^(Address|Uptime|CPU Load|Memory|Disk|Network\s*\(Inbound\)|Network\s*\(Outbound\))/i;
        Array.prototype.forEach.call(document.querySelectorAll('#app div, #app section, #app article'), function (element) {
            if (element.classList.contains('xpc-metric-card')) return;
            var text = (element.innerText || '').replace(/\s+/g, ' ').trim();
            var matchedLabel = text.match(metricPattern);
            if (text.length > 125 || !matchedLabel || text.length <= matchedLabel[0].length + 2) return;
            if (element.querySelectorAll('div,span').length > 12) return;
            element.classList.add('xpc-metric-card');
        });

        Array.prototype.forEach.call(document.querySelectorAll('#app h1, #app h2, #app h3, #app h4'), function (heading) {
            var title = (heading.textContent || '').trim();
            if (!/^(CPU Load|Memory|Disk|Network)/i.test(title)) return;
            var parent = heading.parentElement;
            for (var i = 0; parent && i < 4; i++, parent = parent.parentElement) {
                if (parent.querySelector('canvas, svg')) {
                    parent.classList.add('xpc-chart-card');
                    break;
                }
            }
        });

        Array.prototype.forEach.call(document.querySelectorAll('#app .xterm, #app .xterm-screen, #app .terminal'), function (terminal) {
            var frame = terminal.closest('[class*="bg-"]') || terminal.parentElement;
            if (frame) frame.classList.add('xpc-console-frame');
        });

        // markServerNavigation(); dinonaktifkan: mengubah warna/menu secara paksa
        // softenGreyPanels(); dinonaktifkan: mengubah warna/menu secara paksa
        fixFileManagerControls();
    }

    function createSettingsPanel() {
        if (document.getElementById('xpc-theme-overlay')) return;
        var overlay = document.createElement('div');
        overlay.id = 'xpc-theme-overlay';
        overlay.className = 'xpc-theme-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML = [
            '<section class="xpc-theme-dialog" role="dialog" aria-modal="true" aria-labelledby="xpc-theme-title">',
            '  <header class="xpc-theme-dialog-head">',
            '    <div><span class="xpc-theme-kicker">XS-PEDIA / APPEARANCE</span><h2 id="xpc-theme-title">Comic Theme Settings</h2></div>',
            '    <button type="button" class="xpc-theme-close" data-xpc-close aria-label="Tutup">&times;</button>',
            '  </header>',
            '  <div class="xpc-theme-dialog-body">',
            '    <section class="xpc-theme-section"><h3>Warna utama</h3><p>Pilih warna untuk navbar, sidebar, tombol, dan elemen aktif.</p>',
            '      <div class="xpc-theme-swatches" role="group" aria-label="Pilihan warna">',
            '        <button type="button" class="xpc-swatch" data-xpc-color="blue" aria-label="Biru"><span></span><small>Biru</small></button>',
            '        <button type="button" class="xpc-swatch" data-xpc-color="purple" aria-label="Ungu"><span></span><small>Ungu</small></button>',
            '        <button type="button" class="xpc-swatch" data-xpc-color="red" aria-label="Merah"><span></span><small>Merah</small></button>',
            '        <button type="button" class="xpc-swatch" data-xpc-color="green" aria-label="Hijau"><span></span><small>Hijau</small></button>',
            '        <button type="button" class="xpc-swatch" data-xpc-color="orange" aria-label="Oranye"><span></span><small>Oranye</small></button>',
            '        <button type="button" class="xpc-swatch" data-xpc-color="pink" aria-label="Pink"><span></span><small>Pink</small></button>',
            '        <button type="button" class="xpc-swatch" data-xpc-color="cyan" aria-label="Cyan"><span></span><small>Cyan</small></button>',
            '      </div>',
            '      <label class="xpc-theme-check"><input type="checkbox" id="xpc-gradient-toggle"><span>Aktifkan gradasi warna</span></label>',
            '    </section>',
            '    <section class="xpc-theme-section"><h3>Background semua halaman</h3><p>Foto ini ditampilkan di halaman login, daftar server, dan halaman dalam server.</p>',
            '      <label class="xpc-file-picker"><input type="file" id="xpc-background-file" accept="image/*"><span class="xpc-file-icon">▧</span><span><strong>Pilih foto background</strong><small>JPG, PNG, WEBP · maksimal 8 MB</small></span></label>',
            '      <div class="xpc-theme-preview" id="xpc-background-preview"><span>Belum ada foto dipilih</span></div>',
            '      <button type="button" class="xpc-theme-clear" id="xpc-background-clear">Hapus foto background</button>',
            '    </section>',
            '    <section class="xpc-theme-section"><h3>Logo halaman login</h3><p>Upload logo/icon untuk ditampilkan di bagian depan halaman login dan favicon panel.</p>',
            '      <label class="xpc-file-picker"><input type="file" id="xpc-logo-file" accept="image/*"><span class="xpc-file-icon">✦</span><span><strong>Pilih logo</strong><small>PNG transparan disarankan · maksimal 3 MB</small></span></label>',
            '      <div class="xpc-logo-preview" id="xpc-logo-preview"><span>Belum ada logo dipilih</span></div>',
            '      <button type="button" class="xpc-theme-clear" id="xpc-logo-clear">Hapus logo</button>',
            '    </section>',
            '    <p class="xpc-theme-note">Foto, logo, dan warna tersimpan di browser/perangkat admin ini. Semuanya diterapkan pada halaman login, daftar server, dan halaman server di browser yang sama. Belum tersinkron ke perangkat atau browser pengguna lain.</p>',
            '    <div class="xpc-theme-feedback" id="xpc-theme-feedback" role="status" aria-live="polite"></div>',
            '  </div>',
            '  <footer class="xpc-theme-dialog-foot"><button type="button" class="xpc-theme-cancel" data-xpc-close>Batal</button><button type="button" class="xpc-theme-save" id="xpc-theme-save">Simpan tampilan</button></footer>',
            '</section>'
        ].join('');
        document.body.appendChild(overlay);
        document.dispatchEvent(new CustomEvent('xpc:panel', { detail: overlay }));

        overlay.addEventListener('click', function (event) {
            if (event.target === overlay || event.target.closest('[data-xpc-close]')) closeSettings();
        });

        overlay.querySelectorAll('[data-xpc-color]').forEach(function (button) {
            button.addEventListener('click', function () {
                settings.accent = button.getAttribute('data-xpc-color');
                syncControls();
                applySettings();
            });
        });
        overlay.querySelector('#xpc-gradient-toggle').addEventListener('change', function (event) {
            settings.gradient = Boolean(event.target.checked);
            applySettings();
        });
        bindImagePicker(overlay, '#xpc-background-file', 'background', 8 * 1024 * 1024);
        bindImagePicker(overlay, '#xpc-logo-file', 'logo', 3 * 1024 * 1024);

        overlay.querySelector('#xpc-background-clear').addEventListener('click', function () {
            settings.wallpaper = '';
            selectedFileName = '';
            overlay.querySelector('#xpc-background-file').value = '';
            updatePreview();
            applySettings();
            feedback('Background akan dihapus setelah disimpan.');
        });
        overlay.querySelector('#xpc-logo-clear').addEventListener('click', function () {
            settings.logo = '';
            selectedLogoName = '';
            overlay.querySelector('#xpc-logo-file').value = '';
            updatePreview();
            applySettings();
            feedback('Logo akan dihapus setelah disimpan.');
        });
        overlay.querySelector('#xpc-theme-save').addEventListener('click', function () {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
                settingsSnapshot = cloneSettings();
                applySettings();
                var wait = document.createElement('div');
                wait.className = 'xpc-loading';
                wait.setAttribute('role', 'status');
                wait.innerHTML = '<i></i>Menyimpan tampilan...';
                document.body.appendChild(wait);
                window.setTimeout(function () { wait.remove(); feedback(''); closeSettings(); }, 1200);
            } catch (error) {
                feedback('Penyimpanan browser penuh. Gunakan foto/logo yang lebih kecil atau hapus file lama.');
            }
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && overlay.classList.contains('xpc-open')) closeSettings();
        });
        syncControls();
    }

    function cloneSettings() {
        return { accent: settings.accent, gradient: settings.gradient, wallpaper: settings.wallpaper, logo: settings.logo, whatsapp: settings.whatsapp };
    }

    function feedback(message) {
        var target = document.getElementById('xpc-theme-feedback');
        if (target) target.textContent = message;
    }

    function bindImagePicker(overlay, selector, kind, maxBytes) {
        overlay.querySelector(selector).addEventListener('change', function (event) {
            var file = event.target.files && event.target.files[0];
            if (!file) return;
            var message = kind === 'logo' ? 'logo' : 'foto background';
            if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
                feedback('Format ' + message + ' tidak didukung. Gunakan JPG, PNG, atau WEBP.');
                event.target.value = '';
                return;
            }
            if (file.size > maxBytes) {
                feedback('Ukuran ' + message + ' terlalu besar. Batas maksimal ' + (kind === 'logo' ? '3 MB.' : '8 MB.'));
                event.target.value = '';
                return;
            }
            processImage(file, kind).then(function (dataUrl) {
                if (kind === 'logo') {
                    settings.logo = dataUrl;
                    selectedLogoName = file.name;
                } else {
                    settings.wallpaper = dataUrl;
                    selectedFileName = file.name;
                }
                updatePreview();
                applySettings();
                feedback((kind === 'logo' ? 'Logo' : 'Background') + ' siap. Tekan “Simpan tampilan” untuk menyimpan.');
            }).catch(function () {
                feedback('File gagal diproses. Coba pilih gambar lain.');
            });
        });
    }

    function processImage(file, kind) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = reject;
            reader.onload = function () {
                var image = new Image();
                image.onerror = reject;
                image.onload = function () {
                    var maxDimension = kind === 'logo' ? 512 : 1920;
                    var ratio = Math.min(1, maxDimension / Math.max(image.width, image.height));
                    var canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(image.width * ratio));
                    canvas.height = Math.max(1, Math.round(image.height * ratio));
                    var context = canvas.getContext('2d');
                    if (!context) return reject(new Error('Canvas tidak tersedia'));
                    if (kind !== 'logo') {
                        context.fillStyle = '#ffffff';
                        context.fillRect(0, 0, canvas.width, canvas.height);
                    }
                    context.drawImage(image, 0, 0, canvas.width, canvas.height);
                    var result = kind === 'logo' ? canvas.toDataURL('image/webp', 0.9) : canvas.toDataURL('image/jpeg', 0.78);
                    if (!result || result === 'data:,') return reject(new Error('Gambar tidak dapat dikompres'));
                    resolve(result);
                };
                image.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function syncControls() {
        var overlay = document.getElementById('xpc-theme-overlay');
        if (!overlay) return;
        overlay.querySelectorAll('[data-xpc-color]').forEach(function (button) {
            var active = button.getAttribute('data-xpc-color') === settings.accent;
            button.classList.toggle('is-selected', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        overlay.querySelector('#xpc-gradient-toggle').checked = settings.gradient;
        updatePreview();
    }

    function updatePreview() {
        var overlay = document.getElementById('xpc-theme-overlay');
        if (!overlay) return;
        var preview = overlay.querySelector('#xpc-background-preview');
        if (settings.wallpaper) {
            preview.style.backgroundImage = 'linear-gradient(rgba(10,20,35,.12), rgba(10,20,35,.12)), url("' + settings.wallpaper + '")';
            preview.innerHTML = '<span class="xpc-preview-label">' + escapeText(selectedFileName || 'Foto background tersimpan') + '</span>';
        } else {
            preview.style.backgroundImage = '';
            preview.innerHTML = '<span>Belum ada foto dipilih</span>';
        }
        var logoPreview = overlay.querySelector('#xpc-logo-preview');
        if (settings.logo) {
            logoPreview.innerHTML = '<img src="' + settings.logo + '" alt="Preview logo"><span>' + escapeText(selectedLogoName || 'Logo tersimpan') + '</span>';
        } else {
            logoPreview.innerHTML = '<span>Belum ada logo dipilih</span>';
        }
    }

    function escapeText(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
        });
    }

    function openSettings() {
        createSettingsPanel();
        settingsSnapshot = cloneSettings();
        selectedFileName = '';
        selectedLogoName = '';
        var overlay = document.getElementById('xpc-theme-overlay');
        syncControls();
        overlay.classList.add('xpc-open');
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('xpc-theme-modal-open');
    }

    function closeSettings() {
        var overlay = document.getElementById('xpc-theme-overlay');
        if (!overlay) return;
        if (settingsSnapshot) {
            settings = {
                accent: settingsSnapshot.accent,
                gradient: settingsSnapshot.gradient,
                wallpaper: settingsSnapshot.wallpaper,
                logo: settingsSnapshot.logo,
                whatsapp: settingsSnapshot.whatsapp
            };
            applySettings();
            syncControls();
        }
        settingsSnapshot = null;
        overlay.classList.remove('xpc-open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('xpc-theme-modal-open');
    }

    function addAdminMenu() {
        if (!document.body.classList.contains('skin-blue')) return;
        var menu = document.querySelector('.main-sidebar .sidebar-menu');
        if (!menu || menu.querySelector('.xpc-theme-menu-item')) return;
        var item = document.createElement('li');
        item.className = 'xpc-theme-menu-item';
        item.innerHTML = '<a href="#xpc-comic-theme" aria-label="Pengaturan background dan tema"><i class="fa fa-picture-o" aria-hidden="true"></i><span>Background &amp; Theme</span><small>FOTO, LOGO & WARNA</small></a>';
        item.addEventListener('click', function (event) {
            event.preventDefault();
            openSettings();
        });
        menu.appendChild(item);
        createSettingsPanel();

        var waItem = document.createElement('li');
        waItem.className = 'xpc-theme-menu-item';
        waItem.innerHTML = '<a href="#xpc-whatsapp-link" aria-label="Link WhatsApp"><i class="fa fa-whatsapp" aria-hidden="true"></i><span>Link WhatsApp</span><small>NOMOR TUJUAN LOGO</small></a>';
        waItem.addEventListener('click', function (event) {
            event.preventDefault();
            openWhatsappDialog();
        });
        menu.appendChild(waItem);
    }

    function refresh() {
        applySettings();
        addAdminMenu();
        markServerWidgets();
        if (!isServerPage()) removeServerMenu();
        markClientTopbar();
        fixFileManagerControls();
        markFileManagerElements();
        // fixButtonContrast(); dinonaktifkan: mengubah warna/menu secara paksa
        if (!document.body.classList.contains('skin-blue')) applyBrandLogo();
    }

    function startObserver() {
        if (!window.MutationObserver || observer) return;
        observer = new MutationObserver(function (changes) {
            if (changes.every(function (c) { return c.target.closest && c.target.closest('#xpc-dock, #xpc-side'); })) return;
            if (window.__xpcRefreshQueued) return;
            window.__xpcRefreshQueued = true;
            window.requestAnimationFrame(function () {
                window.__xpcRefreshQueued = false;
                refresh();
            });
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    window.__xpcOpenSettings = openSettings;
    loadSettings();
    applySettings();
    refresh();
    startObserver();
    window.addEventListener('popstate', refresh);
    window.addEventListener('hashchange', refresh);
    ['pushState', 'replaceState'].forEach(function (method) {
        var original = window.history[method];
        if (typeof original !== 'function' || original.__xpcWrapped) return;
        var wrapped = function () {
            var result = original.apply(this, arguments);
            window.dispatchEvent(new Event('xpc:locationchange'));
            return result;
        };
        wrapped.__xpcWrapped = true;
        window.history[method] = wrapped;
    });
    window.addEventListener('xpc:locationchange', refresh);
    window.addEventListener('load', refresh);
    window.addEventListener('resize', refresh);
    document.addEventListener('click', handleBrandClick, true);
}());

// Tombol ganti tema gelap / terang (pilihan disimpan di browser)
(function () {
    var root = document.documentElement, mode = 'dark';
    try { mode = localStorage.getItem('xpc-mode') === 'light' ? 'light' : 'dark'; } catch (e) {}
    function apply(button) {
        root.setAttribute('data-xpc-theme', mode);
        if (button) button.textContent = mode === 'dark' ? '\u2600 Terang' : '\u263E Gelap';
    }
    apply();
    function mount() {
        if (document.getElementById('xpc-mode')) return;
        var button = document.createElement('button');
        button.id = 'xpc-mode';
        button.type = 'button';
        button.addEventListener('click', function () {
            mode = mode === 'dark' ? 'light' : 'dark';
            try { localStorage.setItem('xpc-mode', mode); } catch (e) {}
            apply(button);
        });
        var dock = document.getElementById('xpc-dock');
        if (!dock) { dock = document.createElement('div'); dock.id = 'xpc-dock'; document.body.appendChild(dock); }
        dock.appendChild(button);
        apply(button);
    }
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();

// Gradasi background, halaman Tampilan, dan pemutar musik
(function () {
    'use strict';
    var root = document.documentElement;
    function get(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

    var NAMES = ['Samudra', 'Ungu', 'Senja', 'Hutan', 'Api', 'Sakura', 'Malam'];
    var GRADS = {
        light: [['#e0f2fe','#a5c8ff'],['#f3e8ff','#c4b5fd'],['#fff1d6','#fdba9a'],['#e7fbe9','#99e2b4'],['#fff3c4','#ffa8a8'],['#fff0f6','#f9a8d4'],['#eef2f7','#b6c2d4']],
        dark:  [['#0b2a4a','#0e5a73'],['#1e1145','#4c1d95'],['#3b1530','#7c2d12'],['#06281e','#14532d'],['#3f0d12','#7a3a06'],['#3d0a28','#831843'],['#05070f','#1e293b']]
    };
    function mode() { return root.getAttribute('data-xpc-theme') === 'light' ? 'light' : 'dark'; }
    function css(c) { return 'linear-gradient(160deg,' + c[0] + ',' + c[1] + ')'; }
    function applyBg() {
        var c = GRADS[mode()][get('xpc-bg-' + mode(), '')];
        if (c) root.style.setProperty('--xpc-bg', css(c)); else root.style.removeProperty('--xpc-bg');
    }
    new MutationObserver(applyBg).observe(root, { attributes: true, attributeFilter: ['data-xpc-theme'] });

    // MP3 disimpan di IndexedDB karena terlalu besar untuk localStorage
    function db(type, run) {
        return new Promise(function (ok, fail) {
            var open = indexedDB.open('xpc-music', 1);
            open.onupgradeneeded = function () { open.result.createObjectStore('tracks', { autoIncrement: true }); };
            open.onerror = function () { fail(open.error); };
            open.onsuccess = function () {
                var tx = open.result.transaction('tracks', type), out = run(tx.objectStore('tracks'));
                tx.oncomplete = function () { open.result.close(); ok(out); };
                tx.onerror = tx.onabort = function () { open.result.close(); fail(tx.error); };
            };
        });
    }
    function loadTracks() {
        var list = [];
        return db('readonly', function (s) {
            s.openCursor().onsuccess = function (e) {
                var c = e.target.result;
                if (c) { list.push({ id: c.key, name: c.value.name, title: c.value.title, artist: c.value.artist, blob: c.value.blob }); c.continue(); }
            };
        }).then(function () { return list; });
    }

    var audio = new Audio(), tracks = [], index = 0, url = '', player, resume = +get('xpc-time', 0);
    function q(s) { return player.querySelector(s); }
    function fmt(t) { t = Math.floor(t || 0); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
    function select(i, play) {
        index = (i + tracks.length) % tracks.length;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(tracks[index].blob);
        audio.src = url;
        set('xpc-track', index);
        if (play) audio.play().catch(function () {});
        paint();
    }
    function paint() {
        if (!player) return;
        var has = tracks.length > 0, open = get('xpc-player', '1') === '1';
        player.hidden = !has || !open;
        document.getElementById('xpc-music-toggle').hidden = !has;
        if (!has) return;
        q('.xpc-title').textContent = tracks[index].title || tracks[index].name.replace(/\.mp3$/i, '');
        q('.xpc-artist').textContent = tracks[index].artist || 'Tanpa nama pembuat';
        q('[data-a=prev]').hidden = q('[data-a=next]').hidden = tracks.length < 2;
        q('[data-a=play]').textContent = audio.paused ? '▶' : '❚❚';
        q('[data-a=play]').setAttribute('aria-label', audio.paused ? 'Putar' : 'Pause');
        q('[data-a=mute]').textContent = audio.muted ? '🔇' : '🔊';
    }
    function reload() {
        return loadTracks().then(function (list) {
            tracks = list;
            if (list.length) select(Math.min(+get('xpc-track', 0), list.length - 1), false);
            else { audio.pause(); audio.removeAttribute('src'); }
            paint(); renderList();
        }).catch(function () {});
    }
    audio.muted = get('xpc-muted', '0') === '1';
    audio.addEventListener('loadedmetadata', function () {
        q('input').max = audio.duration || 0;
        if (resume > 0 && resume < audio.duration) audio.currentTime = resume;
        resume = 0;
        q('.xpc-dur').textContent = fmt(audio.duration);
    });
    audio.addEventListener('timeupdate', function () {
        q('input').value = audio.currentTime;
        q('.xpc-cur').textContent = fmt(audio.currentTime);
        set('xpc-time', Math.floor(audio.currentTime));
    });
    audio.addEventListener('play', paint);
    audio.addEventListener('pause', paint);
    audio.addEventListener('ended', function () { select(index + 1, true); });

    function renderList() {
        var box = document.querySelector('.xpc-tracks');
        if (!box) return;
        box.textContent = tracks.length ? '' : 'Belum ada musik.';
        tracks.forEach(function (t) {
            var row = document.createElement('div'), title = document.createElement('input'), artist = document.createElement('input');
            var save = document.createElement('button'), del = document.createElement('button');
            title.type = artist.type = 'text';
            title.value = t.title || t.name.replace(/\.mp3$/i, ''); title.placeholder = 'Judul lagu';
            artist.value = t.artist || ''; artist.placeholder = 'Pembuat lagu';
            save.type = del.type = 'button'; save.textContent = 'Simpan judul'; del.textContent = 'Hapus';
            save.onclick = function () {
                t.title = title.value.trim(); t.artist = artist.value.trim();
                db('readwrite', function (s) { s.put({ name: t.name, title: t.title, artist: t.artist, blob: t.blob }, t.id); })
                    .then(function () { save.textContent = 'Tersimpan ✓'; paint(); })
                    .catch(function () { save.textContent = 'Gagal, coba lagi'; });
            };
            del.onclick = function () { db('readwrite', function (s) { s.delete(t.id); }).then(reload); };
            [title, artist, save, del].forEach(function (el) { row.appendChild(el); });
            box.appendChild(row);
        });
    }

    function section(title, html) {
        var el = document.createElement('section');
        el.className = 'xpc-theme-section';
        el.innerHTML = '<h3>' + title + '</h3>' + html;
        return el;
    }
    document.addEventListener('xpc:panel', function (event) {
        var body = event.detail.querySelector('.xpc-theme-dialog-body'), first = body.firstElementChild;
        ['light', 'dark'].forEach(function (m) {
            var el = section('Gradasi background tema ' + (m === 'light' ? 'terang' : 'gelap'), '<div class="xpc-grads is-' + m + '"></div><button type="button" class="xpc-theme-clear">Pakai warna bawaan</button>');
            var grid = el.querySelector('.xpc-grads');
            function mark() { Array.prototype.forEach.call(grid.children, function (b, i) { b.setAttribute('aria-pressed', String(get('xpc-bg-' + m, '') === String(i))); }); }
            GRADS[m].forEach(function (c, i) {
                var b = document.createElement('button');
                b.type = 'button'; b.textContent = NAMES[i]; b.style.background = css(c);
                b.onclick = function () { set('xpc-bg-' + m, i); applyBg(); mark(); };
                grid.appendChild(b);
            });
            el.querySelector('.xpc-theme-clear').onclick = function () { set('xpc-bg-' + m, ''); applyBg(); mark(); };
            mark();
            body.insertBefore(el, first);
        });
        var music = section('Musik (MP3)', '<p>Bisa pilih lebih dari satu file, maksimal 20 MB per lagu. Langsung tersimpan. Gradasi tertutup jika foto background dipakai.</p><input type="text" class="xpc-new-title" placeholder="Judul lagu (opsional)"><input type="text" class="xpc-new-artist" placeholder="Pembuat lagu (opsional)"><input type="file" accept="audio/mpeg,.mp3" multiple><p class="xpc-msg" role="status"></p><div class="xpc-tracks"></div>');
        body.insertBefore(music, body.querySelector('.xpc-theme-note'));
        var input = music.querySelector('input[type=file]'), msg = music.querySelector('.xpc-msg');
        input.onchange = function () {
            var all = Array.prototype.slice.call(input.files);
            var good = all.filter(function (f) { return /\.mp3$|audio\/mpeg/i.test(f.name + ' ' + f.type) && f.size <= 20971520; });
            db('readwrite', function (s) { good.forEach(function (f) { s.add({ name: f.name, title: good.length === 1 ? music.querySelector('.xpc-new-title').value.trim() : '', artist: music.querySelector('.xpc-new-artist').value.trim(), blob: f }); }); })
                .then(function () { msg.textContent = good.length + ' lagu ditambahkan, ' + (all.length - good.length) + ' ditolak.'; input.value = ''; return reload(); })
                .catch(function () { msg.textContent = 'Gagal menyimpan. Penyimpanan browser penuh atau diblokir.'; });
        };
        renderList();
    });

    function openPage() { if (window.__xpcOpenSettings) window.__xpcOpenSettings(); }
    function adminLinks() {
        var onAdmin = /^\/(panel|admin)(\/|$)/.test(location.pathname);
        var gear = document.getElementById('xpc-gear');
        if (gear && gear.hidden === onAdmin) gear.hidden = !onAdmin;
        Array.prototype.forEach.call(document.querySelectorAll('a[href$="/panel/users"],a[href$="/admin/users"]'), function (a) {
            var menu = a.closest('[role="menu"], nav');
            if (!menu || a.closest('.skin-blue .main-sidebar')) return;
            Array.prototype.forEach.call(a.parentElement.children, function (item) {
                if (item.tagName === 'A') item.classList.add('xpc-menu-item');
            });
            if (a.parentElement.querySelector('.xpc-page-link')) return;
            var link = a.cloneNode(false), icon = a.querySelector('svg');
            link.classList.add('xpc-page-link', 'xpc-menu-item');
            link.setAttribute('href', '#xpc-tampilan');
            if (icon) link.appendChild(icon.cloneNode(true));
            link.appendChild(document.createTextNode('Tampilan & Musik'));
            link.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openPage(); });
            a.parentElement.appendChild(link);
        });
    }

    function start() {
        var dock = document.getElementById('xpc-dock'), mb = document.getElementById('xpc-mode');
        if (!dock || !mb) return;
        player = document.createElement('div');
        player.className = 'xpc-player';
        player.hidden = true;
        player.innerHTML = '<div class="xpc-top"><span class="xpc-pill">♪ Musik</span><span><button type="button" data-a="mute" aria-label="Bisukan atau bunyikan"></button> <button type="button" data-a="hide" aria-label="Sembunyikan">✕</button></span></div>' +
            '<div class="xpc-mid"><div class="xpc-meta"><div class="xpc-title"></div><div class="xpc-artist"></div></div><button type="button" data-a="prev" aria-label="Sebelumnya">⏮&#xFE0E;</button><button type="button" data-a="play"></button><button type="button" data-a="next" aria-label="Berikutnya">⏭&#xFE0E;</button></div>' +
            '<div class="xpc-time"><span class="xpc-cur">0:00</span><input type="range" min="0" max="0" step="1" value="0" aria-label="Posisi lagu"><span class="xpc-dur">0:00</span></div>';
        dock.insertBefore(player, dock.firstChild);
        var row = document.createElement('div');
        row.className = 'xpc-row';
        row.innerHTML = '<button type="button" id="xpc-gear" aria-label="Tampilan dan musik" hidden>⚙</button><button type="button" id="xpc-music-toggle" aria-label="Tampilkan atau sembunyikan musik" hidden>🎵</button>';
        row.appendChild(mb);
        dock.appendChild(row);
        document.getElementById('xpc-gear').onclick = openPage;
        document.getElementById('xpc-music-toggle').onclick = function () { set('xpc-player', get('xpc-player', '1') === '1' ? '0' : '1'); paint(); };
        q('input').oninput = function () { audio.currentTime = +this.value; };
        player.addEventListener('click', function (e) {
            var a = e.target.getAttribute('data-a');
            if (a === 'play') { if (audio.paused) audio.play().catch(function () {}); else audio.pause(); }
            if (a === 'prev') select(index - 1, !audio.paused);
            if (a === 'next') select(index + 1, !audio.paused);
            if (a === 'mute') { audio.muted = !audio.muted; set('xpc-muted', audio.muted ? '1' : '0'); paint(); }
            if (a === 'hide') { set('xpc-player', '0'); paint(); }
        });
        applyBg();
        reload();
        adminLinks();
        new MutationObserver(function (c) {
            if (c.every(function (x) { return dock.contains(x.target); })) return;
            adminLinks();
        }).observe(document.body, { childList: true, subtree: true });
        window.addEventListener('hashchange', function () { if (location.hash === '#xpc-tampilan') openPage(); });
        if (location.hash === '#xpc-tampilan') openPage();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// Teks baris pada halaman admin Users dan Servers, diambil dari data React baris itu
(function () {
    'use strict';
    function find(value, test, depth, seen) {
        if (!value || typeof value !== 'object' || Array.isArray(value) || value.nodeType || value.$$typeof || seen.indexOf(value) > -1 || seen.length > 400) return null;
        seen.push(value);
        var data = value.attributes || value;
        if (test(data)) return data;
        if (!depth) return null;
        for (var key in value) {
            if (key === 'children' || key.charAt(0) === '_') continue;
            var hit = find(value[key], test, depth - 1, seen);
            if (hit) return hit;
        }
        return null;
    }
    function rowData(row, test) {
        var key = Object.keys(row).filter(function (k) { return k.indexOf('__reactFiber$') === 0; })[0];
        if (!key) return null;
        // isi baris dulu, lalu paling jauh 3 induknya
        var queue = [row[key]], count = 0, fiber, hit;
        while (queue.length && count++ < 150) {
            fiber = queue.shift();
            hit = find(fiber.memoizedProps, test, 3, []);
            if (hit) return hit;
            if (fiber.child) queue.push(fiber.child);
            if (fiber !== row[key] && fiber.sibling) queue.push(fiber.sibling);
        }
        for (fiber = row[key].return, count = 0; fiber && count < 3; fiber = fiber.return, count++) {
            hit = find(fiber.memoizedProps, test, 2, []);
            if (hit) return hit;
        }
        return null;
    }
    function isUser(d) { return typeof d.email === 'string' && typeof d.username === 'string'; }
    function isServer(d) { return typeof d.name === 'string' && Boolean(d.identifier || d.uuid) && !d.email; }
    function line(box, tag, text) {
        if (!text) return;
        var el = document.createElement(tag);
        el.textContent = text;
        box.appendChild(el);
    }
    function render() {
        var match = location.pathname.match(/^\/(?:panel|admin)\/(users|servers)\/?$/);
        if (!match) return;
        var users = match[1] === 'users';
        Array.prototype.forEach.call(document.querySelectorAll('#app tbody tr'), function (row) {
            var d = rowData(row, users ? isUser : isServer);
            if (!d) return;
            var cell = Array.prototype.filter.call(row.cells, function (c) { return !c.querySelector('input, [role="checkbox"]'); })[0];
            if (!cell) return;
            var signature = JSON.stringify([d.email, d.username, d.name, d.uuid, d.rootAdmin, d.root_admin]);
            var box = cell.querySelector('.xpc-info');
            if (box && box.getAttribute('data-sig') === signature) return;
            if (box) box.remove();
            box = document.createElement('div');
            box.className = 'xpc-info';
            box.setAttribute('data-sig', signature);
            if (users) {
                line(box, 'b', d.username);
                line(box, 'small', d.email);
                line(box, 'small', [d.firstName || d.name_first || d.first_name, d.lastName || d.name_last || d.last_name].filter(Boolean).join(' '));
                if (d.rootAdmin || d.root_admin) line(box, 'em', '👑 Admin');
            } else {
                var owner = d.user || d.owner || (d.relationships && d.relationships.user) || {};
                owner = owner.attributes || owner;
                line(box, 'b', d.name);
                line(box, 'small', owner.email || owner.username);
                line(box, 'small', 'ID: ' + (d.identifier || String(d.uuid).slice(0, 8)));
                line(box, 'small', d.description);
            }
            cell.classList.add('xpc-has-info');
            cell.appendChild(box);
        });
    }
    var queued = false;
    new MutationObserver(function () {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(function () { queued = false; render(); });
    }).observe(document.body, { childList: true, subtree: true });
    render();
}());

// Halaman login bergaya XS-Pedia (tanpa tombol Daftar)
(function () {
    'use strict';
    function rename(el, from, to) {
        if (!el) return;
        var walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
        while ((n = walk.nextNode())) if (from.test(n.nodeValue.trim())) n.nodeValue = to;
    }
    function render() {
        var pass = document.querySelector('#app input[name="password"], #app input[type="password"]');
        var form = /^\/(auth|login)/.test(location.pathname) && pass && pass.closest('form');
        document.body.classList.toggle('xpc-xs-login', Boolean(form));
        if (!form) return;
        var head = form.querySelector('.xpc-xs-head');
        if (!head) {
            head = document.createElement('div');
            head.className = 'xpc-xs-head';
            head.innerHTML = '<div class="xpc-xs-brand"><img alt=""><strong>XS-PEDIA</strong></div><div class="xpc-xs-tab">Masuk</div><div class="xpc-xs-title">Masuk ke akun XS-Pedia</div>';
            form.insertBefore(head, form.firstChild);
            var font = document.createElement('link');
            font.rel = 'stylesheet';
            font.href = 'https://fonts.googleapis.com/css2?family=Bangers&display=swap';
            document.head.appendChild(font);
        }
        var logo = '';
        try { logo = JSON.parse(localStorage.getItem('xspedia-comic-theme-settings-v1')).logo || ''; } catch (e) {}
        var img = head.querySelector('img');
        img.hidden = !logo;
        if (logo && img.getAttribute('src') !== logo) img.src = logo;
        var user = form.querySelector('input:not([type="password"]):not([type="checkbox"]):not([type="hidden"])');
        if (user && !user.placeholder) user.placeholder = 'Masukkan username atau email';
        if (user) user.classList.add('xpc-xs-user');
        pass.classList.add('xpc-xs-pass');
        if (!pass.placeholder) pass.placeholder = 'Masukkan password';
        Array.prototype.forEach.call(form.querySelectorAll('label'), function (l) { rename(l, /^username or email$/i, 'Username atau Email'); });
        rename(form.querySelector('button[type="submit"]'), /^(login|sign in)$/i, 'Masuk Sekarang');
        rename(form.parentElement, /^forgot password\??$/i, 'Lupa password?');
        if (!form.querySelector('.xpc-xs-eye')) {
            var eye = document.createElement('button');
            eye.type = 'button';
            eye.className = 'xpc-xs-eye';
            eye.textContent = '👁';
            eye.setAttribute('aria-label', 'Lihat password');
            eye.onclick = function () { var p = form.querySelector('.xpc-xs-pass'); p.type = p.type === 'password' ? 'text' : 'password'; };
            pass.parentElement.style.position = 'relative';
            pass.insertAdjacentElement('afterend', eye);
        }
    }
    var queued = false;
    new MutationObserver(function () {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(function () { queued = false; render(); });
    }).observe(document.body, { childList: true, subtree: true });
    render();
}());

// 2.3.0: sidebar (tombol garis 3) dan kotak kosong memanjang
(function () {
    'use strict';
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
    // Klik tombol asli, supaya fungsi panel tetap sama
    function press(node) {
        if (node.getAttribute('aria-haspopup') && window.PointerEvent) node.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
        else node.click();
    }
    function label(node, i, total) {
        var svg = node.querySelector('svg'), href = node.getAttribute('href') || '';
        var hint = [href, node.getAttribute('aria-label'), node.title, svg && svg.getAttribute('class')].join(' ').toLowerCase();
        var map = [[/search/, 'Cari'], [/log-?out|sign-?out/, 'Keluar'], [/moon|sun|theme/, 'Ganti tema'], [/admin/, 'Admin'], [/account|profile/, 'Akun'], [/layers|server|dashboard|^\/ /, 'Server']];
        for (var m = 0; m < map.length; m++) if (map[m][0].test(hint)) return map[m][1];
        return node.getAttribute('aria-label') || node.title || node.textContent.trim() ||
            (total === 6 ? ['Cari', 'Server', 'Admin', 'Akun', 'Ganti tema', 'Keluar'][i] : 'Menu ' + (i + 1));
    }
    function close() {
        var s = document.getElementById('xpc-side'), dock = document.getElementById('xpc-dock');
        if (!s) return;
        var player = s.querySelector('.xpc-player');
        if (player && dock) dock.insertBefore(player, dock.firstChild); // kembalikan supaya lagu tetap jalan
        s.remove();
    }
    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function logo(bar) {
        var custom = getComputedStyle(document.documentElement).getPropertyValue('--xpc-logo').trim();
        var img = bar.querySelector('.xpc-brand-link img, a[href="/"] img');
        if (!custom && !img) return null;
        var box = el('div', 'xpc-side-logo');
        if (custom) box.style.backgroundImage = custom; else box.appendChild(img.cloneNode(true));
        return box;
    }
    function item(panel, icon, text, action) {
        var b = el('button', 'xpc-side-item'), box = el('span', 'xpc-side-icon');
        b.type = 'button';
        if (typeof icon === 'string') box.textContent = icon; else if (icon) box.appendChild(icon.cloneNode(true));
        b.appendChild(box); b.appendChild(el('span', '', text));
        b.onclick = action;
        panel.appendChild(b);
        return b;
    }
    function music(panel) {
        var toggle = document.getElementById('xpc-music-toggle'), player = document.querySelector('#xpc-dock .xpc-player');
        if (player && toggle && !toggle.hidden) { // ada lagu
            set('xpc-player', '1'); player.hidden = false; panel.appendChild(player);
        } else {
            item(panel, '🎵', 'Musik', function () { close(); if (window.__xpcOpenSettings) window.__xpcOpenSettings(); });
        }
    }
    function isAdmin() { return /^\/(panel|admin)(\/|$)/.test(location.pathname); }
    // Dropdown admin asli: tombol[aria-controls] + daftar link
    function adminDrop() {
        var closed = null, buttons = document.querySelectorAll('#app button[aria-controls]');
        for (var i = 0; i < buttons.length; i++) {
            var b = buttons[i], box = b.parentElement;
            if (b.closest('.xpc-comic-topbar, table, form') || box.querySelector('h1')) continue;
            if (box.querySelector('a[href*="/panel"], a[href*="/admin"]')) return { box: box, button: b };
            if (!closed && b.getAttribute('aria-expanded') === 'false' && !box.querySelector('a')) closed = { box: box, button: b };
        }
        return closed;
    }
    function markAdminDrop() {
        var drop = isAdmin() ? adminDrop() : null;
        if (drop && !drop.box.querySelector('a[href]')) drop = null; // jangan sembunyikan sebelum pasti itu menu
        Array.prototype.forEach.call(document.querySelectorAll('.xpc-admin-drop'), function (n) { if (!drop || n !== drop.box) n.classList.remove('xpc-admin-drop'); });
        if (drop && !drop.box.classList.contains('xpc-admin-drop')) drop.box.classList.add('xpc-admin-drop');
    }
    function adminSidebar(panel, bar) {
        var drop = adminDrop();
        var links = drop ? drop.box.querySelectorAll('a[href]') : document.querySelectorAll('#app a[data-nav-item]');
        var mark = logo(bar);
        if (mark) { mark.title = 'Kembali ke dashboard'; mark.onclick = function () { close(); location.assign('/'); }; panel.appendChild(mark); }
        // Akun dan Dashboard di atas, lalu sekat
        var items = Array.prototype.filter.call(bar.querySelectorAll('a[href], button'), function (n) { return !n.classList.contains('xpc-brand-link'); });
        var account = items.filter(function (n, i) { return label(n, i, items.length) === 'Akun'; })[0];
        item(panel, account ? account.querySelector('img, svg') || account.firstElementChild : '👤', 'Akun', function () { close(); if (account) press(account); else location.assign('/account'); });
        item(panel, '🏠', 'Dashboard', function () {
            close();
            var home = document.querySelector('#app .xpc-comic-topbar a[href="/"]:not(.xpc-brand-link)');
            if (home) home.click(); else location.assign('/');
        });
        panel.appendChild(el('hr', 'xpc-side-divider'));
        var hasLook = false;
        Array.prototype.forEach.call(links, function (a) {
            if (a.getAttribute('href') === '#xpc-tampilan') hasLook = true;
            var b = item(panel, a.querySelector('svg'), a.textContent.trim(), function () { close(); a.click(); });
            if (a.getAttribute('aria-current') === 'page') b.classList.add('xpc-active');
        });
        if (!hasLook) item(panel, '⚙', 'Tampilan & Musik', function () { close(); if (window.__xpcOpenSettings) window.__xpcOpenSettings(); });
    }
    function open(bar, retried) {
        close();
        var drop = isAdmin() && adminDrop();
        // Kalau daftar belum dirender (dropdown tertutup), buka dulu lalu ulangi
        if (drop && !retried && !drop.box.querySelector('a[href]')) { drop.button.click(); window.setTimeout(function () { open(bar, true); }, 80); return; }
        var wrap = el('div'), panel = el('nav'), brand = bar.querySelector('.xpc-brand-link');
        wrap.id = 'xpc-side';
        wrap.onclick = function (e) { if (e.target === wrap) close(); };
        var shut = el('button', 'xpc-side-close', '✕ Tutup'); shut.type = 'button'; shut.onclick = close;
        panel.appendChild(shut);
        var items = Array.prototype.filter.call(bar.querySelectorAll('a[href], button'), function (n) { return n.id !== 'xpc-burger' && n !== brand; });
        if (isAdmin()) adminSidebar(panel, bar);
        else {
            var mark = logo(bar); if (mark) panel.appendChild(mark);
            var list = items.map(function (node, i) { return { node: node, text: label(node, i, items.length) }; });
            list.sort(function (x, y) { return (y.text === 'Akun') - (x.text === 'Akun'); });
            list.forEach(function (entry) {
                var node = entry.node, text = entry.text;
                var icon = node.querySelector('img, svg') || node.firstElementChild;
                var mode = text === 'Ganti tema' && document.getElementById('xpc-mode');
                if (mode) text = document.documentElement.getAttribute('data-xpc-theme') === 'light' ? 'Mode gelap' : 'Mode terang';
                item(panel, icon, text, function () { close(); if (mode) mode.click(); else press(node); });
                if (entry.text === 'Akun') panel.appendChild(el('hr', 'xpc-side-divider'));
            });
            music(panel);
        }
        wrap.appendChild(panel);
        document.body.appendChild(wrap);
    }
    function findBar() {
        var bar = document.querySelector('#app .xpc-comic-topbar');
        return bar && bar.querySelectorAll('a[href], button').length >= 2 ? bar : null;
    }
    function sidebar() {
        var bar = findBar(), burger = document.getElementById('xpc-burger');
        document.body.classList.toggle('xpc-has-side', Boolean(bar));
        if (!bar) { if (burger) burger.remove(); return; }
        if (!bar.classList.contains('xpc-sidenav-bar')) bar.classList.add('xpc-sidenav-bar');
        if (getComputedStyle(bar).position === 'static') bar.style.position = 'relative';
        var title = bar.querySelector('.xpc-head-title');
        if (!title) { title = el('span', 'xpc-head-title'); bar.appendChild(title); }
        var text = get('xpc-head-text') || 'Pterodactyl', color = get('xpc-head-color') || 'var(--xpc-blue, #2864e8)';
        if (title.textContent !== text) title.textContent = text;
        if (title.getAttribute('data-color') !== color) { title.setAttribute('data-color', color); title.style.color = color; }
        if (burger) return;
        burger = el('button', '', '☰');
        burger.id = 'xpc-burger'; burger.type = 'button'; burger.setAttribute('aria-label', 'Buka menu');
        burger.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var b = findBar(); if (b) open(b); };
        document.body.appendChild(burger);
    }
    // Bagian "Menu header" di dialog pengaturan admin
    document.addEventListener('xpc:panel', function (event) {
        var foot = event.detail.querySelector('.xpc-theme-dialog-foot');
        if (!foot) return;
        var s = el('section', 'xpc-theme-section xpc-head-settings');
        s.innerHTML = '<h3>Menu header</h3><p>Teks di bar atas. Langsung tersimpan di browser ini.</p>' +
            '<input type="text" maxlength="30" placeholder="Pterodactyl" aria-label="Teks header">' +
            '<label><input type="checkbox"> Warna teks ikut warna utama</label><input type="color" aria-label="Warna teks header">';
        var input = s.querySelector('input[type=text]'), follow = s.querySelector('input[type=checkbox]'), color = s.querySelector('input[type=color]');
        input.value = get('xpc-head-text');
        follow.checked = !get('xpc-head-color');
        color.value = get('xpc-head-color') || '#ffd02f';
        color.disabled = follow.checked;
        input.oninput = function () { set('xpc-head-text', input.value.trim()); queue(); };
        follow.onchange = color.oninput = function () { color.disabled = follow.checked; set('xpc-head-color', follow.checked ? '' : color.value); queue(); };
        foot.previousElementSibling.appendChild(s);
    });
    function adminMenu() {
        var menu = document.querySelector('.main-sidebar .sidebar-menu');
        if (!menu || menu.querySelector('.xpc-head-menu') || !window.__xpcOpenSettings) return;
        var li = el('li', 'xpc-theme-menu-item xpc-head-menu');
        li.innerHTML = '<a href="#xpc-header"><i class="fa fa-header" aria-hidden="true"></i><span>Menu Header</span></a>';
        li.onclick = function (e) {
            e.preventDefault(); window.__xpcOpenSettings();
            var s = document.querySelector('.xpc-head-settings'); if (s) s.scrollIntoView();
        };
        menu.appendChild(li);
    }
    function emptyBox() {
        var title = Array.prototype.filter.call(document.querySelectorAll('#app h1, #app h2, #app h3, #app h4, #app p, #app div'), function (n) {
            return !n.children.length && !n.closest('.xpc-empty-row') && /^no\b[^.]{0,30}\bservers?( yet| found)?$/i.test(n.textContent.trim());
        })[0];
        Array.prototype.forEach.call(document.querySelectorAll('.xpc-empty'), function (c) {
            if (title && c.contains(title)) return;
            c.classList.remove('xpc-empty');
            var old = c.querySelector('.xpc-empty-row'); if (old) old.remove();
        });
        if (!title) return;
        function findNew(n) { return Array.prototype.filter.call(n.querySelectorAll('a, button'), function (b) { return !b.closest('.xpc-empty-row') && /new server/i.test(b.textContent); })[0]; }
        var card = title.closest('.xpc-empty');
        if (!card) {
            card = title.parentElement;
            while (card.parentElement && card.parentElement.id !== 'app' && !findNew(card) && card.parentElement.textContent.indexOf('Showing') < 0 && !card.parentElement.querySelector('h1')) card = card.parentElement;
            while (parseFloat(getComputedStyle(card).borderTopWidth) === 0 && card.parentElement.children.length === 1 && card.parentElement.id !== 'app') card = card.parentElement;
            card.classList.add('xpc-empty');
        }
        var row = card.querySelector('.xpc-empty-row');
        if (!row) {
            row = el('div', 'xpc-empty-row');
            var box = el('div', 'xpc-empty-text');
            box.appendChild(el('strong')); box.appendChild(el('small'));
            row.appendChild(el('span', 'xpc-empty-icon', '▤'));
            row.appendChild(box);
            var add = el('button', 'xpc-empty-new', '+ New server'); add.type = 'button';
            add.onclick = function () { var n = findNew(card); if (n) press(n); };
            row.appendChild(add);
            card.appendChild(row);
        }
        // Teks mengikuti panel (berubah saat tombol Showing on/off)
        var desc = title.nextElementSibling;
        [['strong', title.textContent.trim()], ['small', desc ? desc.textContent.trim() : ''], ['.xpc-empty-new', null]].forEach(function (p) {
            var node = row.querySelector(p[0]);
            if (p[1] === null) { if (node.hidden === Boolean(findNew(card))) node.hidden = !findNew(card); }
            else if (node.textContent !== p[1]) node.textContent = p[1];
        });
    }
    var queued = false;
    function run() { queued = false; if (document.body.classList.contains('skin-blue')) adminMenu(); else { sidebar(); markAdminDrop(); emptyBox(); } }
    function queue() { if (!queued) { queued = true; window.requestAnimationFrame(run); } }
    function start() {
        new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
        window.addEventListener('popstate', close);
        window.addEventListener('load', queue);
        queue();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
}());
