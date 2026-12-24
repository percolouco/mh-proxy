/* Decor saisonnier, allume pour tous (POUR_TOUS).
   Couper sur un navigateur : #volves=0 a l'adresse (#volves=1 pour remettre) ; dans le jeu, case de la page Options.
   Meme fichier dans mh (assets/js/deco.js) et mh-proxy (custom/deco.js) : garder les deux identiques. ASCII seulement. */
(function () {
    'use strict';

    var POUR_TOUS = true;
    // Ajouter #volves=... a l'adresse ne recharge pas la page : on le fait ici.
    window.addEventListener('hashchange', function () { if (/volves=[01]/.test(location.hash)) location.reload(); });

    var choix = null;
    try {
        var adresses = location.search + location.hash;
        try { adresses += window.top.location.search + window.top.location.hash; } catch (e) {}
        if (/[?#&]volves=1/.test(adresses)) localStorage.setItem('mh-volves', '1');
        if (/[?#&]volves=0/.test(adresses)) localStorage.setItem('mh-volves', '0');
        choix = localStorage.getItem('mh-volves');
        // Proxy : case "decor" decochee dans les Options du jeu.
        var coupes = JSON.parse(localStorage.getItem('mhx-features') || '{}');
        for (var t in coupes) if (coupes[t] && coupes[t].indexOf('decor') !== -1) return;
    } catch (e) {}
    if (choix === '0' || (!POUR_TOUS && choix !== '1')) return;

    var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var COULEURS = ['#e23b4e', '#2fa36b', '#f2b134', '#4c6ef5'];
    var NS = 'http://www.w3.org/2000/svg';

    function style() {
        var s = document.createElement('style');
        s.textContent =
            '.deco-fil{position:absolute;top:0;width:34px;pointer-events:none;overflow:visible;z-index:9000}' +
            '.deco-fil .amp{animation:deco-clignote 2.4s ease-in-out infinite}' +
            '.deco-fil .halo{animation:deco-halo 2.4s ease-in-out infinite;opacity:.25}' +
            '@keyframes deco-clignote{0%,100%{opacity:1}50%{opacity:.35}}' +
            '@keyframes deco-halo{0%,100%{opacity:.45}50%{opacity:.05}}' +
            '#deco-neige{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:8990}' +
            '#deco-bonhomme{position:fixed;left:0;top:0;width:40px;height:48px;padding:0;margin:0;border:0;background:none;cursor:pointer;z-index:9001;min-width:0;box-shadow:none}' +
            '#deco-bonhomme svg{display:block;overflow:visible}' +
            '#deco-bonhomme .j{transform-box:fill-box;transform-origin:50% 0}' +
            '#deco-bonhomme.marche .jg{animation:deco-pas .36s ease-in-out infinite alternate}' +
            '#deco-bonhomme.marche .jd{animation:deco-pas .36s ease-in-out infinite alternate-reverse}' +
            '#deco-bonhomme.assis .jg{animation:deco-balance 1.6s ease-in-out infinite alternate}' +
            '#deco-bonhomme.assis .jd{animation:deco-balance 1.6s ease-in-out -.8s infinite alternate}' +
            '@keyframes deco-pas{from{transform:rotate(26deg)}to{transform:rotate(-26deg)}}' +
            '@keyframes deco-balance{from{transform:rotate(12deg)}to{transform:rotate(-14deg)}}' +
            (calme ? '.deco-fil *,#deco-bonhomme *{animation:none!important}' : '') +
            '@media print{.deco-fil,#deco-neige,#deco-bonhomme{display:none}}';
        document.head.appendChild(s);
    }

    function el(nom, attrs, parent) {
        var e = document.createElementNS(NS, nom);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
    }

    /* ---------- Guirlande ---------- */
    function fil(hote, hauteur, cote) {
        var svg = el('svg', { 'class': 'deco-fil', width: 34, height: hauteur, 'aria-hidden': 'true' });
        svg.style[cote] = '0';
        var pas = 46, d = 'M17 0', n = Math.floor(hauteur / pas);
        for (var i = 0; i < n; i++) d += ' Q' + (i % 2 ? 29 : 5) + ' ' + (i * pas + pas / 2) + ' 17 ' + (i + 1) * pas;
        el('path', { d: d, fill: 'none', stroke: '#1f4a28', 'stroke-width': 2.4 }, svg);
        for (var j = 0; j < n; j++) {
            var g = el('g', { transform: 'translate(' + (j % 2 ? 23 : 11) + ' ' + (j * pas + pas / 2) + ') rotate(' + (j % 2 ? -25 : 25) + ')' }, svg);
            var c = COULEURS[j % 4], retard = (-(j % 4) * 0.6) + 's';
            el('circle', { 'class': 'halo', cy: 10, r: 11, fill: c }, g).style.animationDelay = retard;
            el('rect', { x: -2, y: 0, width: 4, height: 4, rx: 1, fill: '#4a4a4a' }, g);
            el('path', { 'class': 'amp', d: 'M0 3.5C6 6 6.5 14 0 20C-6.5 14 -6 6 0 3.5Z', fill: c, stroke: '#fff8e0', 'stroke-width': 0.8 }, g).style.animationDelay = retard;
        }
        hote.appendChild(svg);
        return svg;
    }

    function guirlande() {
        var menu = document.getElementById('mh-side-menu');
        var posees = [];
        function poser() {
            posees.forEach(function (s) { s.remove(); });
            posees = [];
            // Petit ecran : le long de la barre laterale. Sinon : bord gauche de la page.
            var bouton = document.getElementById('mh-mobile-btn');
            var lateral = menu && bouton && getComputedStyle(bouton).display !== 'none';
            if (lateral) posees.push(fil(menu, Math.max(menu.scrollHeight, 200), 'right'));
            else {
                var s = fil(document.body, window.innerHeight, 'left');
                s.style.position = 'fixed';
                posees.push(s);
            }
        }
        poser();
        var t;
        window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(poser, 250); });
    }

    /* ---------- Flocons pousses par la souris (ou le doigt) ---------- */
    function neige() {
        var cv = document.createElement('canvas');
        cv.id = 'deco-neige';
        cv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cv);
        var ctx = cv.getContext('2d'), L, H, flocons = [], vx = 0, vy = 0, px = null, py = null;
        function taille() {
            var r = window.devicePixelRatio || 1;
            L = window.innerWidth; H = window.innerHeight;
            cv.width = L * r; cv.height = H * r;
            ctx.setTransform(r, 0, 0, r, 0, 0);
        }
        taille();
        window.addEventListener('resize', taille);
        for (var i = 0, n = L < 700 ? 45 : 90; i < n; i++) {
            flocons.push({ x: Math.random() * L, y: Math.random() * H, p: 0.4 + Math.random() * 0.8, f: Math.random() * 6.28 });
        }
        function borne(v) { return Math.max(-6, Math.min(6, v)); }
        window.addEventListener('pointermove', function (e) {
            if (px !== null) { vx = borne(vx + (e.clientX - px) * 0.05); vy = borne(vy + (e.clientY - py) * 0.05); }
            px = e.clientX; py = e.clientY;
        }, { passive: true });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) {
            document.addEventListener(n, function () { px = py = null; });
        });
        var avant = 0;
        (function image(t) {
            var k = Math.min(3, (t - avant) / 16.7 || 1);
            avant = t;
            vx *= Math.pow(0.975, k); vy *= Math.pow(0.975, k);
            ctx.clearRect(0, 0, L, H);
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = 'rgba(80,115,160,.55)';
            ctx.lineWidth = 0.8;
            flocons.forEach(function (o) {
                o.f += 0.02 * k;
                o.x = (o.x + (vx * o.p + Math.sin(o.f) * 0.35) * k + L) % L;
                o.y = (o.y + (0.7 + vy) * o.p * k + H) % H;
                ctx.beginPath();
                ctx.arc(o.x, o.y, 1.2 + o.p * 1.8, 0, 6.2832);
                ctx.fill(); ctx.stroke();
            });
            requestAnimationFrame(image);
        })(0);
    }

    /* ---------- Le bonhomme ---------- */
    var DESSIN =
        '<svg viewBox="0 0 40 48" width="40" height="48" aria-hidden="true">' +
        '<ellipse cx="9" cy="24" rx="7" ry="8.5" fill="#8a5a2b"/><path d="M6 17q3-4 7-1" stroke="#5e3a18" stroke-width="2" fill="none"/>' +
        '<g class="j jg"><rect x="13.5" y="36" width="5" height="8" rx="2" fill="#9b1b2e"/><path d="M13 42h6a3 3 0 0 1 3 3v1h-9z" fill="#2b2b2b"/></g>' +
        '<g class="j jd"><rect x="21.5" y="36" width="5" height="8" rx="2" fill="#9b1b2e"/><path d="M21 42h6a3 3 0 0 1 3 3v1h-9z" fill="#2b2b2b"/></g>' +
        '<ellipse cx="20" cy="29" rx="11.5" ry="10" fill="#c8233a"/>' +
        '<rect x="9" y="31" width="22" height="3.4" fill="#2b2b2b"/><rect x="17.5" y="30.4" width="5" height="4.6" rx="1" fill="none" stroke="#f2c14e" stroke-width="1.3"/>' +
        '<circle cx="30.5" cy="29" r="2.8" fill="#2f6b3a"/><circle cx="10" cy="29" r="2.8" fill="#2f6b3a"/>' +
        '<circle cx="20" cy="16" r="7" fill="#f0c39a"/>' +
        '<path d="M12.5 17c-1 8 4 12 7.5 12s8.5-4 7.500-12q-3 3-7.500 1.500q-4.500 1.500-7.500-1.500z" fill="#fff" stroke="#cfd6de" stroke-width=".6"/>' +
        '<circle cx="17.3" cy="14.5" r="1" fill="#222"/><circle cx="22.700" cy="14.500" r="1" fill="#222"/><circle cx="20" cy="17" r="1.800" fill="#e2836f"/>' +
        '<path d="M12 11C13 3 22 0 27 4q5 4 6 10q-4-4-7-3z" fill="#c8233a"/>' +
        '<rect x="11" y="9" width="18" height="3.800" rx="1.900" fill="#fff" stroke="#cfd6de" stroke-width=".6"/>' +
        '<circle cx="33" cy="15" r="3" fill="#fff" stroke="#cfd6de" stroke-width=".6"/></svg>';

    function bonhomme() {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'deco-bonhomme';
        b.title = 'Ho ho ho';
        b.innerHTML = DESSIN;
        document.body.appendChild(b);
        var x = -50, y = window.innerHeight - 50, depart = null, cible = null, debut = 0, duree = 1, fin = 0, sens = 1;

        function perchoirs() {
            var liste = document.querySelectorAll('.nav-container nav, h1, h2, h3, table, fieldset, .card, button:not(#deco-bonhomme), select, input[type=submit]');
            return Array.prototype.filter.call(liste, function (e) {
                var r = e.getBoundingClientRect();
                return r.width > 60 && r.height > 10 && r.top > 50 && r.top < window.innerHeight - 20 && r.right > 60 && r.left < window.innerWidth - 60;
            });
        }
        function partir() {
            var p = perchoirs(), e = p[Math.floor(Math.random() * p.length)] || null;
            cible = { e: e, part: 0.1 + Math.random() * 0.8 };
            depart = { x: x, y: y };
            var a = arrivee();
            sens = a.x >= x ? 1 : -1;
            duree = Math.max(900, Math.hypot(a.x - x, a.y - y) * 9);
            debut = performance.now();
            fin = 0;
            b.className = 'marche';
        }
        // Position recalculee a chaque image : le bonhomme suit son perchoir quand la page defile.
        function arrivee() {
            if (!cible.e || !cible.e.isConnected) return { x: (window.innerWidth - 40) * cible.part, y: window.innerHeight - 48 };
            var r = cible.e.getBoundingClientRect();
            var gauche = Math.max(r.left, 20), droite = Math.min(r.right, window.innerWidth) - 40;
            return { x: gauche + Math.max(0, droite - gauche) * cible.part, y: r.top - 37 }; // assis : bas du manteau sur le bord
        }
        function image(t) {
            var a = arrivee();
            var k = Math.min(1, (t - debut) / duree);
            if (k < 1) {
                var saut = Math.abs(a.y - depart.y) > 20 ? Math.sin(Math.PI * k) * 60 : 0;
                x = depart.x + (a.x - depart.x) * k;
                y = depart.y + (a.y - depart.y) * k - saut;
            } else {
                x = a.x; y = a.y;
                if (!fin) { fin = t + 6000 + Math.random() * 8000; b.className = 'assis'; }
                if (t > fin || y < -60 || y > window.innerHeight) partir();
            }
            b.style.transform = 'translate(' + x + 'px,' + y + 'px) scaleX(' + sens + ')';
            requestAnimationFrame(image);
        }
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); partir(); });
        if (calme) {
            b.className = 'assis';
            b.style.transform = 'translate(' + (window.innerWidth - 60) + 'px,' + (window.innerHeight - 56) + 'px)';
            return;
        }
        partir();
        requestAnimationFrame(image);
    }

    // Qui affiche quoi. Jeu (cadres) : guirlande dans le menu etroit, flocons et bonhomme dans le cadre "Contenu".
    function roles() {
        if (!document.body || document.body.tagName !== 'BODY') return null; // jeu de cadres
        if (window.self === window.top) return { fil: true, neige: true, bonhomme: true };
        // IT ouverte depuis le jeu : elle remplace le cadre "Contenu" (la guirlande est deja dans le menu du jeu).
        try { void window.parent.location.href; } catch (e) { return window.name === 'Contenu' ? { neige: true, bonhomme: true } : null; }
        if (window.name === 'Contenu') return { neige: true, bonhomme: true };
        if (window.innerWidth < 260 && window.innerHeight > 300) return { fil: true };
        return null; // cadres internes (onglets de la Vue 2D, etc.)
    }
    function lancer() {
        var r = roles();
        if (!r) return;
        style();
        if (r.fil) guirlande();
        if (r.neige && !calme) neige();
        if (r.bonhomme) bonhomme();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lancer);
    else lancer();
})();
