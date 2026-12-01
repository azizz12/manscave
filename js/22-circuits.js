// MAN'SCAVE — 22-circuits.js
// =====================================================================
// 12. CHANGER DE CIRCUIT : le circuit actif suit l'étage où l'on est (le haut, ou le TRIP au niveau -3)
// =====================================================================
function changerCircuit(c) {
  const ancien = circuitActif;
  // Une course en cours sur l'ancien circuit est annulée (adversaires, objets lancés, musique)
  if (depart.etat !== 'attente' || depart.arme) {
    if (depart.etat === 'course' || depart.etat === 'sequence') { annoncer('Course annulée', 'faux'); arreterMusique(1.5); }
    Object.assign(depart, { etat: 'attente', arme: false, t: 0 });
  }
  retirerBots();
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles.length = 0;
  ancien.feux.allumer(0);
  ancien.console.bouton.material = matBoutonOff;
  ancien.console.ecran('COURSE', 'Appuie sur E', '#ff4a55');
  for (const k of ancien.caisses) k.mesh.visible = false;
  // On passe sur le nouveau circuit
  activerCircuit(c);
  caisses = c.caisses;
  for (const k of caisses) k.mesh.visible = k.actif;
  preparerCarte(c);
  for (const v of voitures) v.auto.indicePiste = undefined;   // les repères sur l'ancienne piste ne veulent plus rien dire
  indicePrecedentJoueur = -1;
}
function majCircuit(cible) {
  const voulu = cible.y < Y_TRIP ? CIRCUIT_TRIP : CIRCUIT_HAUT;
  if (voulu !== circuitActif) changerCircuit(voulu);
}

// Les voitures garées loin de la caméra ne sont pas dessinées (une voiture = une centaine de pièces à dessiner)
animations.push(() => {
  for (const v of voitures) {
    const p = v.groupe.position;
    v.groupe.visible = v.visibleEtage !== false && ((enVoiture && v === voitureActive) || camera.position.distanceToSquared(p) < 150 * 150);
  }
});

// La première descente au -3 ne doit pas « bégayer » : on prépare dès maintenant les matériaux du hangar
{
  for (const o of objetsTrip) o.visible = true;
  renderer.compile(scene, camera);
  for (const o of objetsTrip) o.visible = false;
}

// =====================================================================
// DÉMARRAGE DU JEU (en dernier : tous les fichiers sont chargés)
// =====================================================================
appliquerCouleurs();
appliquerDirection();
appliquerQualite();
NB_TOURS = reglages.tours || 3;
document.getElementById('fps').style.display = reglages.fps !== false ? 'block' : 'none';
majSurnom();
ouvrirMenu();
boucle();

// La taille de l'écran : on suit les changements (fenêtre, rotation du téléphone, plein écran).
// Sur iPhone, la taille arrive parfois APRÈS l'événement de rotation : on revérifie un peu plus tard, et à chaque seconde.
function ajusterEcran() {
  const l = document.documentElement.clientWidth || innerWidth, h = document.documentElement.clientHeight || innerHeight;
  const toile = renderer.domElement;
  if (toile.clientWidth === l && toile.clientHeight === h && Math.abs(camera.aspect - l / h) < 1e-3) return;
  camera.aspect = l / h;
  camera.updateProjectionMatrix();
  renderer.setSize(l, h);
}
for (const ev of ['resize', 'orientationchange', 'fullscreenchange', 'pageshow']) addEventListener(ev, () => { ajusterEcran(); setTimeout(ajusterEcran, 250); setTimeout(ajusterEcran, 800); });
if (window.visualViewport) visualViewport.addEventListener('resize', ajusterEcran);
setInterval(ajusterEcran, 1000);

// --- Mise à jour automatique : si une nouvelle version du jeu est en ligne (le téléphone a gardé l'ancienne page
// en mémoire), on recharge une fois avec une adresse neuve pour obtenir la dernière version.
if (location.protocol.startsWith('http')) {
  const ici = (document.querySelector('link[href*="style.css"]').getAttribute('href').match(/v=(\w+)/) || [])[1];
  fetch(location.pathname + '?verif=' + Date.now(), { cache: 'no-store' }).then(r => r.text()).then(t => {
    const enLigne = (t.match(/style\.css\?v=(\w+)/) || [])[1];
    if (ici && enLigne && enLigne !== ici && !sessionStorage.getItem('maj-' + enLigne)) {
      sessionStorage.setItem('maj-' + enLigne, '1');
      location.replace(location.pathname + '?v=' + enLigne + location.hash);
    }
  }).catch(() => {});
}
