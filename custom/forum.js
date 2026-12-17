// Script du relais forum (mh2.forum...) : bouton "cloche" pour faire suivre un sujet par le groupe.
// Charge uniquement sur les pages de sujet et de redaction de message (jamais sur les pages de connexion).
// Ne lit AUCUN champ de formulaire : seuls ForumID / TopicID (dans les liens de la page) sont envoyes a nos serveurs.
(function () {
  'use strict';
  function demarrer() {
  var API = '/_mhx/api/forum/suivre', FLAG = 'mhx-forum-poste';
  var path = location.pathname;
  function appel(corps, cb) {
    fetch(API, { method: 'POST', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: corps })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(cb);
  }
  if (/\/post_[a-z_]*\.php$/i.test(path)) {
    // Redaction d'un message : au moment de l'envoi, le sujet est suivi tout de suite (mode « acteur »), sans attendre le retour sur la page du sujet.
    // ForumID / TopicID viennent de l'adresse de la page, sinon des champs caches portant ces deux noms (valeur numerique seulement) ou de la page precedente.
    // Aucun texte saisi n'est lu ni envoye.
    var trouve = function () {
      var f = null, t = null, src = [location.search, document.referrer || ''];
      src.forEach(function (u) { var a = /[?&]ForumID=(\d+)/i.exec(u), b = /[?&]TopicID=(\d+)/i.exec(u); if (a && b && !f) { f = a[1]; t = b[1]; } });
      if (!f) {
        var hf = document.querySelector('input[type=hidden][name="ForumID" i]'), ht = document.querySelector('input[type=hidden][name="TopicID" i]');
        if (hf && ht && /^\d+$/.test(hf.value) && /^\d+$/.test(ht.value)) { f = hf.value; t = ht.value; }
      }
      return f && t ? { f: f, t: t } : null;
    };
    document.querySelectorAll('form').forEach(function (fo) {
      if (fo.querySelector('input[type=password]')) return;
      fo.addEventListener('submit', function () {
        try { sessionStorage.setItem(FLAG, String(Date.now())); } catch (e) { /* ignore */ }
        var id = trouve();
        if (id) { try { fetch(API, { method: 'POST', keepalive: true, referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: 'forum_id=' + id.f + '&topic_id=' + id.t + '&source=poste' }); } catch (e) { /* ignore */ } }
      });
    });
    return;
  }
  if (!/\/display_topic_threads\.php$/i.test(path)) return;
  var forum = null, topic = null;
  var m = /[?&]ForumID=(\d+)/.exec(location.search), n = /[?&]TopicID=(\d+)/.exec(location.search);
  if (m && n) { forum = m[1]; topic = n[1]; }
  else {
    var liens = document.querySelectorAll('a[href*="ForumID="][href*="TopicID="]');
    for (var i = 0; i < liens.length && !forum; i++) {
      var h = liens[i].getAttribute('href') || '', a = /ForumID=(\d+)/.exec(h), b = /TopicID=(\d+)/.exec(h);
      if (a && b) { forum = a[1]; topic = b[1]; }
    }
  }
  if (!forum || !topic) return;
  var corps = function (extra) { return 'forum_id=' + forum + '&topic_id=' + topic + (extra || ''); };
  var titre = document.querySelector('.forumTitle_3');
  var bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.style.cssText = 'margin-left:12px;padding:2px 8px;border:1px solid #888;border-radius:12px;background:#fff;cursor:pointer;font-size:12px';
  var etat = function (suivi, texte) {
    bouton.textContent = texte || (suivi ? '\ud83d\udd14 Suivi par le groupe \u2713' : '\ud83d\udd14 Suivre ce sujet');
    bouton.disabled = !!suivi;
    bouton.style.opacity = suivi ? '.7' : '1';
    bouton.title = suivi ? 'Ce sujet est suivi : les r\u00e9ponses de personnes ext\u00e9rieures au groupe sont signal\u00e9es dans le jeu' : 'Le groupe sera pr\u00e9venu dans le jeu des r\u00e9ponses \u00e0 ce sujet';
  };
  etat(false, '\ud83d\udd14 \u2026');
  if (titre && titre.parentNode) titre.parentNode.appendChild(bouton);
  else return;
  bouton.addEventListener('click', function () {
    bouton.disabled = true;
    appel(corps('&source=cloche'), function (j) { if (j && j.ok) etat(true); else { bouton.disabled = false; etat(false, '\ud83d\udd14 Impossible, r\u00e9essayer'); } });
  });
  var poste = 0; try { poste = parseInt(sessionStorage.getItem(FLAG) || '0', 10) || 0; sessionStorage.removeItem(FLAG); } catch (e) { /* ignore */ }
  if (poste && Date.now() - poste < 180000) {
    appel(corps('&source=poste'), function (j) { etat(!!(j && j.ok), (j && j.ok) ? '\ud83d\udd14 Suivi automatiquement (vous avez post\u00e9) \u2713' : null); });
  } else {
    appel(corps('&action=statut'), function (j) { etat(!!(j && j.suivi)); });
  }
  }
  // Option "Suivi du forum MH" (page Options du jeu, cle forum_suivi) : si le troll l'a desactivee, rien n'est ajoute a la page.
  // Sans reponse du serveur, la fonction reste active (comme dans le jeu).
  function lancer() { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer(); }
  fetch('/_mhx/api/forum/option', { referrerPolicy: 'no-referrer' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (j && Array.isArray(j.desactivees) && j.desactivees.indexOf('forum_suivi') !== -1) return; lancer(); });
})();
