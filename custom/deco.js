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
    var ECHELLE = window.innerWidth < 700 ? 0.8 : 1, LARG = Math.round(140 * ECHELLE), HAUT = Math.round(52 * ECHELLE);

    function style() {
        var s = document.createElement('style');
        s.textContent =
            '.deco-fil{position:absolute;top:0;width:34px;pointer-events:none;overflow:visible;z-index:9000}' +
            // Chenillard : chaque ampoule s'allume apres la precedente (vague qui descend).
            '.deco-fil .amp{animation:deco-clignote 1.6s linear infinite;opacity:.25}' +
            '.deco-fil .halo{animation:deco-halo-fil 1.6s linear infinite;opacity:0}' +
            '@keyframes deco-clignote{0%,18%{opacity:1}30%,92%{opacity:.25}100%{opacity:1}}' +
            '@keyframes deco-halo-fil{0%,18%{opacity:.55}30%,92%{opacity:0}100%{opacity:.55}}' +
            '@keyframes deco-halo{0%,100%{opacity:.45}50%{opacity:.05}}' +
            '#deco-neige{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:8990}' +
            '#deco-bonhomme{position:fixed;left:0;top:0;width:' + LARG + 'px;height:' + HAUT + 'px;padding:0;margin:0;border:0;background:none;cursor:pointer;z-index:9001;min-width:0;box-shadow:none}' +
            '#deco-bonhomme svg{display:block;overflow:visible}' +
            '#deco-bonhomme .j{transform-box:fill-box;transform-origin:50% 0}' +
            '#deco-bonhomme.marche .jg{animation:deco-pas .3s ease-in-out infinite alternate}' +
            '#deco-bonhomme.marche .jd{animation:deco-pas .3s ease-in-out infinite alternate-reverse}' +
            '#deco-bonhomme.assis .nez{animation:deco-halo 1.4s ease-in-out infinite}' +
            '@keyframes deco-pas{from{transform:rotate(38deg)}to{transform:rotate(-38deg)}}' +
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
            var c = COULEURS[j % 4], retard = ((j % 8) * 0.2 - 1.6).toFixed(1) + 's';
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
    // Vrais cristaux a six branches, dessines une fois puis recopies (3 modeles).
    function cristal(barbes) {
        var c = document.createElement('canvas'), t = 64;
        c.width = c.height = t;
        var g = c.getContext('2d');
        g.translate(t / 2, t / 2);
        g.lineCap = 'round';
        g.beginPath();
        for (var i = 0; i < 6; i++) {
            var a = i * Math.PI / 3, ux = Math.cos(a), uy = Math.sin(a);
            g.moveTo(0, 0); g.lineTo(ux * 28, uy * 28);
            for (var j = 0; j < barbes.length; j++) {
                var d = barbes[j][0], l = barbes[j][1];
                [-1, 1].forEach(function (sens) {
                    var b = a + sens * Math.PI / 4;
                    g.moveTo(ux * d, uy * d); g.lineTo(ux * d + Math.cos(b) * l, uy * d + Math.sin(b) * l);
                });
            }
        }
        g.strokeStyle = 'rgba(70,120,180,.75)'; g.lineWidth = 6.5; g.stroke();
        g.strokeStyle = '#fff'; g.lineWidth = 3.2; g.stroke();
        return c;
    }
    function neige() {
        var cv = document.createElement('canvas');
        cv.id = 'deco-neige';
        cv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cv);
        var ctx = cv.getContext('2d'), L, H, flocons = [], vx = 0, vy = 0, px = null, py = null;
        var modeles = [cristal([[17, 10]]), cristal([[12, 8], [21, 7]]), cristal([[9, 6], [17, 11], [24, 4]])];
        function taille() {
            var r = window.devicePixelRatio || 1;
            L = window.innerWidth; H = window.innerHeight;
            cv.width = L * r; cv.height = H * r;
            ctx.setTransform(r, 0, 0, r, 0, 0);
        }
        taille();
        window.addEventListener('resize', taille);
        for (var i = 0, n = L < 700 ? 28 : 55; i < n; i++) {
            flocons.push({ x: Math.random() * L, y: Math.random() * H, p: 0.4 + Math.random() * 0.8, f: Math.random() * 6.28,
                m: i % 3, a: Math.random() * 6.28, r: (Math.random() - 0.5) * 0.03 });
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
            flocons.forEach(function (o) {
                o.f += 0.02 * k;
                o.x = (o.x + (vx * o.p + Math.sin(o.f) * 0.35) * k + L) % L;
                o.y = (o.y + (0.7 + vy) * o.p * k + H) % H;
                o.a += o.r * k;
                var d = 6 + o.p * 11;
                ctx.save();
                ctx.translate(o.x, o.y);
                ctx.rotate(o.a);
                ctx.drawImage(modeles[o.m], -d / 2, -d / 2, d, d);
                ctx.restore();
            });
            requestAnimationFrame(image);
        })(0);
    }

    /* ---------- Le bonhomme ---------- */
    function renne(x, nez) {
        function patte(dx, c) { return '<g class="j ' + c + '"><rect x="' + dx + '" y="33" width="2.6" height="13" rx="1.2" fill="#6b4423"/><rect x="' + dx + '" y="44" width="2.6" height="3" fill="#2b2b2b"/></g>'; }
        return '<g transform="translate(' + x + ' 0)">' + patte(4, 'jg') + patte(18, 'jd') +
            '<ellipse cx="13" cy="31" rx="12" ry="7" fill="#9a6633"/>' + patte(8, 'jd') + patte(22, 'jg') +
            '<path d="M2 28l-4-4" stroke="#f3e6d3" stroke-width="3" stroke-linecap="round"/>' +
            '<path d="M19 30l5-13l6 2l-4 14z" fill="#9a6633"/><ellipse cx="29" cy="18" rx="7" ry="5" fill="#a8733d"/>' +
            '<path d="M24 14l-3-5l1-4M21 9l-4-2M27 13l1-6l4-3M28 7l-2-4" stroke="#6b4423" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
            '<circle cx="29" cy="16.500" r="1" fill="#222"/>' +
            '<circle class="' + (nez ? 'nez-halo' : '') + '" cx="35.500" cy="19" r="' + (nez ? 2.6 : 1.6) + '" fill="' + (nez ? '#ff2f2f' : '#3a2a1a') + '"/>' +
            (nez ? '<circle class="nez" cx="35.500" cy="19" r="5" fill="#ff2f2f" opacity=".3"/>' : '') +
            '<path d="M18 27q4 6 9 -1" stroke="#c8233a" stroke-width="2.200" fill="none"/><circle cx="23" cy="30.500" r="1.600" fill="#f2c14e"/></g>';
    }
    var DESSIN =
        '<svg viewBox="0 0 140 52" width="' + LARG + '" height="' + HAUT + '" aria-hidden="true">' +
        // renes au bout des renes (attaches), puis le traineau
        '<path d="M37 31Q55 40 70 30T108 29" stroke="#7a1420" stroke-width="1.200" fill="none"/>' +
        renne(62, false) + renne(98, true) +
        '<ellipse cx="9" cy="23" rx="8" ry="9" fill="#8a5a2b"/><path d="M5 15q4-4 8-1" stroke="#5e3a18" stroke-width="2" fill="none"/>' +
        '<ellipse cx="24" cy="29" rx="8" ry="8" fill="#c8233a"/><circle cx="24" cy="17" r="6" fill="#f0c39a"/>' +
        '<path d="M17.500 18c-1 7 3 11 6.500 11s7.500-4 6.500-11q-3 3-6.500 1.500q-3.500 1.500-6.500-1.500z" fill="#fff" stroke="#cfd6de" stroke-width=".6"/>' +
        '<circle cx="22" cy="15.500" r=".9" fill="#222"/><circle cx="26.500" cy="15.500" r=".9" fill="#222"/><circle cx="24.500" cy="18" r="1.600" fill="#e2836f"/>' +
        '<path d="M17 12C18 5 26 2 30 6q4 3 4 9q-3-4-6-3z" fill="#c8233a"/><rect x="16" y="10" width="16" height="3.400" rx="1.700" fill="#fff" stroke="#cfd6de" stroke-width=".6"/><circle cx="34" cy="16" r="2.600" fill="#fff" stroke="#cfd6de" stroke-width=".6"/>' +
        '<path d="M2 26q6-2 12 3h16q4-1 7-6q5 3 2 11q-3 8-12 8H12q-9 0-10-16z" fill="#b3172c" stroke="#f2c14e" stroke-width="1.400"/>' +
        '<path d="M10 42v5M30 42v5" stroke="#8a6a1f" stroke-width="2"/><path d="M1 46q2 3 8 2.500h30q7-1 5-8" stroke="#d9a521" stroke-width="2.400" fill="none" stroke-linecap="round"/></svg>';

    function bonhomme() {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'deco-bonhomme';
        b.title = 'Ho ho ho';
        b.innerHTML = DESSIN;
        document.body.appendChild(b);
        var x = -LARG - 10, y = window.innerHeight * 0.3, depart = null, cible = null, debut = 0, duree = 1, fin = 0, sens = 1;

        function perchoirs() {
            var liste = document.querySelectorAll('.nav-container nav, h1, h2, h3, table, fieldset, .card, button:not(#deco-bonhomme), select, input[type=submit]');
            return Array.prototype.filter.call(liste, function (e) {
                var r = e.getBoundingClientRect();
                return r.width > 60 && r.height > 10 && r.top > 50 && r.top < window.innerHeight - 20 && r.right > 60 && r.left < window.innerWidth - 60 && r.top > HAUT;
            });
        }
        function partir() {
            var p = perchoirs(), e = p[Math.floor(Math.random() * p.length)] || null;
            cible = { e: e, part: 0.1 + Math.random() * 0.8 };
            depart = { x: x, y: y };
            var a = arrivee();
            sens = a.x >= x ? 1 : -1;
            duree = Math.max(1400, Math.hypot(a.x - x, a.y - y) * 6);
            debut = performance.now();
            fin = 0;
            b.className = 'marche';
        }
        // Position recalculee a chaque image : le bonhomme suit son perchoir quand la page defile.
        function arrivee() {
            if (!cible.e || !cible.e.isConnected) return { x: Math.max(0, window.innerWidth - LARG) * cible.part, y: window.innerHeight - HAUT };
            var r = cible.e.getBoundingClientRect();
            var gauche = Math.max(r.left, 4), droite = Math.min(r.right, window.innerWidth) - LARG;
            var px = gauche + Math.max(0, droite - gauche) * cible.part;
            return { x: Math.max(0, Math.min(px, window.innerWidth - LARG)), y: r.top - HAUT + 2 }; // patins poses sur le bord
        }
        function image(t) {
            var a = arrivee();
            var k = Math.min(1, (t - debut) / duree);
            if (k < 1) {
                var saut = Math.sin(Math.PI * k) * Math.min(90, 30 + Math.hypot(a.x - depart.x, a.y - depart.y) / 6); // il vole
                x = depart.x + (a.x - depart.x) * k;
                y = depart.y + (a.y - depart.y) * k - saut;
            } else {
                x = a.x; y = a.y;
                if (!fin) { fin = t + 6000 + Math.random() * 8000; b.className = 'assis'; }
                if (t > fin || y < -HAUT || y > window.innerHeight) partir();
            }
            b.style.transform = 'translate(' + x + 'px,' + y + 'px) scaleX(' + sens + ')';
            requestAnimationFrame(image);
        }
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); partir(); });
        if (calme) {
            b.className = 'assis';
            b.style.transform = 'translate(' + (window.innerWidth - LARG - 8) + 'px,' + (window.innerHeight - HAUT - 8) + 'px)';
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
