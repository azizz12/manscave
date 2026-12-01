// MAN'SCAVE — 11-controles.js
// =====================================================================
// 6. LES CONTRÔLES : clavier, souris et tactile
// =====================================================================
// --- 6a. Les réglages du joueur (enregistrés dans le navigateur)
const TOUCHES_PAR_DEFAUT = { avancer: 'z', reculer: 's', gauche: 'q', droite: 'd', freinMain: ' ', utiliser: 'f', chat: 't', entrer: 'e', replacer: 'r', vue: 'v', courir: 'shift', sauter: ' ' };
const NOMS_ACTIONS = { avancer: 'Avancer / accélérer', reculer: 'Reculer / freiner', gauche: 'Gauche', droite: 'Droite',
  freinMain: 'Frein à main (voiture)', utiliser: 'Utiliser l\'objet', chat: 'Chat (multijoueur)', entrer: 'Monter / sortir · bouton de course', replacer: 'Remettre sur la piste', vue: 'Vue 1re / 3e personne', courir: 'Courir (à pied)', sauter: 'Sauter (à pied)' };

let reglages = { surnom: '', touches: { ...TOUCHES_PAR_DEFAUT }, sensi: 1, inverse: false, volume: 0.6,
                 adversaires: 3, tours: 3, couleurs: {}, qualite: 'haute', carte: true, fps: true, qualiteAuto: true, volMusique: 0.7 };
try { Object.assign(reglages, JSON.parse(localStorage.getItem('monde3d-reglages')) || {}); } catch (e) {}
reglages.touches = { ...TOUCHES_PAR_DEFAUT, ...reglages.touches };   // ajoute les nouvelles commandes si besoin
function sauverReglages() { try { localStorage.setItem('monde3d-reglages', JSON.stringify(reglages)); } catch (e) {} }

// Transforme une touche en texte lisible
function nomTouche(t) {
  return ({ ' ': 'Espace', shift: 'Maj', control: 'Ctrl', alt: 'Alt', enter: 'Entrée', tab: 'Tab',
            arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→' })[t] || t.toUpperCase();
}

// --- 6b. Le menu
const menu = document.getElementById('menu');
const champSurnom = document.getElementById('surnom');
let enJeu = false, actionEcoutee = null;

function afficherTouches() {
  document.getElementById('liste-touches').innerHTML = Object.keys(NOMS_ACTIONS).map(a =>
    `<div class="ligne"><span>${NOMS_ACTIONS[a]}</span>
     <button class="touche${actionEcoutee === a ? ' ecoute' : ''}" data-action="${a}">
       ${actionEcoutee === a ? 'Appuie…' : nomTouche(reglages.touches[a])}</button></div>`).join('');
}
document.getElementById('liste-touches').addEventListener('click', e => {
  const b = e.target.closest('.touche');
  if (!b) return;
  actionEcoutee = b.dataset.action;   // le prochain appui de touche sera la nouvelle commande
  afficherTouches();
});

// Onglets du menu
document.querySelectorAll('.onglet').forEach(o => o.addEventListener('click', () => {
  document.querySelectorAll('.onglet').forEach(x => x.classList.toggle('actif', x === o));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('actif', p.dataset.page === o.dataset.onglet));
}));
// Petits boutons de choix (adversaires, tours)
function boutonsChoix(id, valeurs, cle) {
  const boite = document.getElementById(id);
  boite.innerHTML = valeurs.map(v => `<button data-v="${v}">${v}</button>`).join('');
  const maj = () => boite.querySelectorAll('button').forEach(b => b.classList.toggle('actif', Number(b.dataset.v) === reglages[cle]));
  boite.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; reglages[cle] = Number(b.dataset.v); maj(); });
  return maj;
}
const majChoixAdversaires = boutonsChoix('choix-adversaires', [0, 1, 2, 3], 'adversaires');
const majChoixTours = boutonsChoix('choix-tours', [1, 2, 3, 4, 5], 'tours');
// Garage : une carte par voiture, avec ses couleurs
const PALETTE = ['#6a3cff', '#c8102e', '#f2f4f7', '#141516', '#1f6feb', '#18b6a5', '#f2a516', '#e0408a', '#3fa34d'];
const ACCELERATION = { volt: '2,1 s', furia: '3,7 s', sprint: '5,5 s', toro: '2,8 s', kaiser: '6,7 s' };
function appliquerCouleurs() {
  for (const v of voitures) v.modele.peinture.color.set(v.couleurFixe || reglages.couleurs[v.nom] || DESIGNS[v.nom].couleur);
}
function afficherGarage() {
  const boite = document.getElementById('cartes-voitures');
  boite.innerHTML = voitures.filter(v => !v.couleurFixe).map(v => {
    const actuelle = reglages.couleurs[v.nom] || DESIGNS[v.nom].couleur;
    return `<div class="voiture-carte"><div><h3>${v.specs.nom}</h3><div class="caract">${v.specs.moteur} · 0 à 100 km/h en ${ACCELERATION[v.nom]}</div></div>
      <div class="vmax">${v.specs.kmh}<small> km/h</small></div>
      <div class="couleurs">${PALETTE.map(c => `<button aria-label="Couleur ${c}" data-voiture="${v.nom}" data-c="${c}" class="${c === actuelle ? 'actif' : ''}" style="background:${c}"></button>`).join('')}</div></div>`;
  }).join('');
}
document.getElementById('cartes-voitures').addEventListener('click', e => {
  const b = e.target.closest('button[data-c]'); if (!b) return;
  reglages.couleurs[b.dataset.voiture] = b.dataset.c;
  appliquerCouleurs(); afficherGarage(); sauverReglages();
});
// Records
function afficherRecords() {
  let rec = {};
  try { rec = JSON.parse(localStorage.getItem('monde3d-records')) || {}; } catch (e) {}
  const texte = t => (typeof t === 'number' ? `${Math.floor(t / 60)}:${(t % 60 < 10 ? '0' : '') + (t % 60).toFixed(2)}` : '—');
  // Une ligne par modèle de voiture : record sur le circuit du haut, puis sur le TRIP
  document.getElementById('liste-records').innerHTML = '<div class="record record-tete"><span>Voiture</span><b>Circuit</b><b>TRIP</b></div>' +
    Object.keys(SPECS).map(nom => `<div class="record"><span>${SPECS[nom].nom}</span><b>${texte(rec[nom])}</b><b>${texte(rec['trip:' + nom])}</b></div>`).join('');
}
document.getElementById('btn-effacer-records').onclick = () => {
  try { localStorage.removeItem('monde3d-records'); } catch (e) {}
  if (typeof records === 'object') for (const k in records) delete records[k];
  afficherRecords();
};
// Qualité graphique : ombres et finesse de l'image
// Sur téléphone, l'image est calculée au plus à 1,5× la finesse « normale » (au-delà, l'œil ne voit presque pas la différence
// mais la puce graphique travaille deux fois plus) ; ensuite la résolution s'adapte toute seule pour rester à 60 images/s
const surTelephone = matchMedia('(pointer: coarse)').matches;
const finesseMax = () => (reglages.qualite === 'haute' ? Math.min(devicePixelRatio, surTelephone ? 1.5 : 2) : reglages.qualite === 'moyenne' ? 1 : 0.75);
let finesse = 0;
function appliquerQualite() {
  const q = reglages.qualite;
  finesse = finesseMax();
  renderer.setPixelRatio(finesse);
  soleil.castShadow = q !== 'basse';
  ciel.material.uniforms.nuages.value = q === 'basse' ? 0 : 1;
  const taille = q === 'haute' && !surTelephone ? 2048 : 1024;
  if (soleil.shadow.mapSize.x !== taille) { soleil.shadow.mapSize.set(taille, taille); if (soleil.shadow.map) { soleil.shadow.map.dispose(); soleil.shadow.map = null; } }
}
// Les touches affichées dans le texte d'aide suivent les réglages
function majAidesTouches() {
  document.querySelectorAll('kbd[data-touche]').forEach(k => { k.textContent = nomTouche(reglages.touches[k.dataset.touche]); });
}

let menuOuvertA = 0;
function ouvrirMenu() {
  menuOuvertA = performance.now();
  enJeu = false;
  if (document.pointerLockElement) { liberationVoulue = true; document.exitPointerLock(); }
  for (const k in touches) touches[k] = false;
  champSurnom.value = reglages.surnom;
  document.getElementById('sensi').value = reglages.sensi;
  document.getElementById('inverse').checked = reglages.inverse;
  document.getElementById('volume').value = reglages.volume;
  document.getElementById('vol-musique').value = reglages.volMusique ?? 0.7;
  $('mode-musique').value = reglages.modeMusique || 'hasard';
  document.getElementById('qualite').value = reglages.qualite;
  document.getElementById('direction').value = reglages.direction || 'joystick';
  document.getElementById('inverse-inclinaison').checked = !!reglages.inverseInclinaison;
  document.getElementById('option-carte').checked = reglages.carte;
  document.getElementById('option-fps').checked = reglages.fps !== false;
  document.getElementById('option-auto').checked = reglages.qualiteAuto !== false;
  document.getElementById('btn-jouer').textContent = premiereFois ? 'Jouer' : 'Reprendre';
  majChoixAdversaires(); majChoixTours(); afficherGarage(); afficherRecords(); majAidesTouches();
  afficherTouches();
  menu.classList.remove('cache');
}
function fermerMenu() {
  reglages.surnom = champSurnom.value.trim().slice(0, 16);
  reglages.sensi = parseFloat(document.getElementById('sensi').value);
  reglages.inverse = document.getElementById('inverse').checked;
  reglages.volume = parseFloat(document.getElementById('volume').value);
  reglages.volMusique = parseFloat(document.getElementById('vol-musique').value);
  reglages.modeMusique = $('mode-musique').value;
  if (!fondu) musique.volume = reglages.volMusique;
  arreterApercu();
  reglages.qualite = document.getElementById('qualite').value;
  reglages.direction = document.getElementById('direction').value;
  reglages.inverseInclinaison = document.getElementById('inverse-inclinaison').checked;
  appliquerDirection();
  reglages.carte = document.getElementById('option-carte').checked;
  reglages.fps = document.getElementById('option-fps').checked;
  reglages.qualiteAuto = document.getElementById('option-auto').checked;
  document.getElementById('fps').style.display = reglages.fps ? 'block' : 'none';
  if (depart.etat !== 'course' && depart.etat !== 'sequence') NB_TOURS = reglages.tours;   // pas en pleine course
  document.getElementById('carte').style.visibility = reglages.carte ? 'visible' : 'hidden';
  actionEcoutee = null;
  initAudio();                                          // le clic sur « Jouer » autorise le son
  appliquerQualite();
  sauverReglages();
  majSurnom();
  premiereFois = false;
  menu.classList.add('cache');
  enJeu = true;
  capturerSouris();                                     // le clic sur « Jouer » permet de capturer la souris
}
let premiereFois = true;
document.getElementById('btn-jouer').onclick = () => { passerEnPaysage(); reglages.direction = document.getElementById('direction').value; autoriserInclinaison(); fermerMenu(); };
// Sur téléphone : en appuyant sur Jouer, on passe en plein écran et on bloque l'écran à l'horizontale
// (ça marche sur Android ; sur iPhone, Safari ne le permet pas : il faut tourner le téléphone soi-même)
function passerEnPaysage() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const el = document.documentElement, plein = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!document.fullscreenElement && plein) {
    Promise.resolve(plein.call(el)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
  }
}
document.getElementById('tourner-quand-meme').addEventListener('click', () => document.body.classList.add('portrait-ok'));
// Sur iPhone, Safari n'a pas de vrai plein écran : on explique (une fois) comment installer le jeu sur l'écran d'accueil
const surIPhone = /iPhone|iPod/.test(navigator.userAgent), installe = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
try { if (surIPhone && !installe && !localStorage.getItem('astuce-iphone-vue')) document.body.classList.add('montrer-astuce'); } catch (e) {}
document.getElementById('astuce-fermer').addEventListener('click', () => {
  document.body.classList.remove('montrer-astuce');
  try { localStorage.setItem('astuce-iphone-vue', '1'); } catch (e) {}
});
document.getElementById('btn-menu').onclick = ouvrirMenu;
champSurnom.addEventListener('keydown', e => { if (e.key === 'Enter') fermerMenu(); });
document.getElementById('btn-reset').onclick = () => {
  reglages.touches = { ...TOUCHES_PAR_DEFAUT };
  actionEcoutee = null;
  afficherTouches(); majAidesTouches();
};

// --- 6c. Le clavier
const touches = {};
addEventListener('keydown', e => {
  const t = e.key.toLowerCase();
  // Si on est en train de changer une commande dans le menu
  if (actionEcoutee) {
    e.preventDefault();
    if (t !== 'escape') reglages.touches[actionEcoutee] = t;
    actionEcoutee = null;
    afficherTouches();
    return;
  }
  if (chatOuvert()) return;                              // on est en train d'écrire un message
  if (dj.ouvert) { if (t === 'escape' || t === reglages.touches.entrer) { e.preventDefault(); fermerDJ(); } return; }
  if (clavier.ouvert) {
    e.preventDefault();
    const chiffre = /^[0-9]$/.test(e.key) ? e.key : CHIFFRES_AZERTY[e.key];
    if (chiffre) toucheClavier(chiffre);
    else if (t === 'backspace') toucheClavier('effacer');
    else if (t === 'enter') toucheClavier('ok');
    else if (t === 'escape') fermerClavier();
    return;
  }
  if (t === reglages.touches.chat && enJeu && !actionEcoutee) { e.preventDefault(); ouvrirChat(); return; }
  if (t === 'escape') {
    if (!enJeu && performance.now() - menuOuvertA < 500) return;   // ce Échap vient de libérer la souris
    enJeu ? ouvrirMenu() : (!premiereFois && fermerMenu()); return;
  }
  if (!enJeu) return;
  if (t === ' ') e.preventDefault();
  touches[t] = true;
  if (t === reglages.touches.sauter && !enVoiture) sauter();
  if (t === reglages.touches.entrer) actionE();
  if (t === reglages.touches.vue) changerVue();
  if (t === reglages.touches.utiliser) utiliserObjetJoueur();
  if (t === reglages.touches.replacer) { if (enVoiture) replacerVoiture(); else recharger(); }
  if (t === '1' || t === '&') appelerAscenseur('-1');           // « & » : la touche 1 d'un clavier AZERTY sans Maj
  if (t === '2' || t === 'é') appelerAscenseur('-2');
  if (t === '3' || t === '"') appelerAscenseur('-3');           // niveau -3 (TRIP) : demande le code
  if (t === '4' || t === "'") appelerAscenseur('-4');           // niveau -4 (hangar vide) : même code
});
document.querySelectorAll('#ascenseur button').forEach(b => b.addEventListener('click', () => appelerAscenseur(b.dataset.niveau)));
addEventListener('keyup', e => { touches[e.key.toLowerCase()] = false; });
const appuye = action => !!touches[reglages.touches[action]];

// --- 6d. La caméra tourne autour du personnage quand on glisse
let angleCamera = 0, hauteurCamera = 0.45;
let glisse = null;
const toile3D = renderer.domElement;
const sourisCapturee = () => document.pointerLockElement === toile3D;
// Capturer la souris : le curseur disparaît et chaque mouvement tourne la caméra (Échap pour la libérer)
function capturerSouris() {
  if (matchMedia('(pointer: coarse)').matches || !toile3D.requestPointerLock) return;
  try { const r = toile3D.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
document.addEventListener('mousemove', e => {
  if (!sourisCapturee() || !enJeu) return;
  const s = reglages.sensi, sens = reglages.inverse ? -1 : 1;
  angleCamera -= e.movementX * 0.0035 * s;
  hauteurCamera = Math.min(enVoiture ? 1.1 : 1.35, Math.max(enVoiture ? 0.15 : -0.45, hauteurCamera + e.movementY * 0.0028 * s * sens));
});
// Clic droit : en voiture on regarde derrière (tant qu'on tient), à pied avec une arme on vise
let regardArriere = false, viser = false;
toile3D.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (enJeu) e.preventDefault(); });
document.addEventListener('mousedown', e => {
  if (!enJeu || !sourisCapturee()) return;
  if (e.button === 2) { if (enVoiture) regardArriere = true; else viser = true; }
  if (e.button === 0 && !enVoiture) tirer();
});
document.addEventListener('mouseup', e => { if (e.button === 2) { regardArriere = false; viser = false; } });
// Si la souris est libérée (touche Échap) pendant le jeu, on ouvre le menu, comme dans les jeux PC
let liberationVoulue = false;
document.addEventListener('pointerlockchange', () => {
  if (!sourisCapturee() && enJeu && !liberationVoulue) ouvrirMenu();
  liberationVoulue = false;
  $('aide-souris').style.display = enJeu && !sourisCapturee() && !chatOuvert() && !matchMedia('(pointer: coarse)').matches ? 'block' : 'none';
});
toile3D.addEventListener('click', () => { if (enJeu && !sourisCapturee()) capturerSouris(); });
toile3D.addEventListener('pointerdown', e => { if (!sourisCapturee()) glisse = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => {
  if (!glisse || e.pointerId !== glisse.id || !enJeu || sourisCapturee()) return;
  const s = reglages.sensi, sens = reglages.inverse ? -1 : 1;
  angleCamera -= (e.clientX - glisse.x) * 0.006 * s;
  hauteurCamera = Math.min(enVoiture ? 1.1 : 1.35, Math.max(enVoiture ? 0.15 : -0.45, hauteurCamera + (e.clientY - glisse.y) * 0.004 * s * sens));
  glisse.x = e.clientX; glisse.y = e.clientY;
});
addEventListener('pointerup', e => { if (glisse && e.pointerId === glisse.id) glisse = null; });

// Joystick tactile
const joy = document.getElementById('joy'), bouton = joy.querySelector('span');
const joystick = { x: 0, y: 0, id: null };
function bougerJoy(e) {
  const r = joy.getBoundingClientRect(), max = r.width * 0.35;
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > max) { dx *= max / d; dy *= max / d; }
  if (enVoiture) { dy = 0; dx = clamp(e.clientX - (r.left + r.width / 2), -max, max); }   // en voiture : un volant gauche / droite
  bouton.style.transform = `translate(${dx}px, ${dy}px)`;
  joystick.x = dx / max; joystick.y = dy / max;
}
joy.addEventListener('pointerdown', e => { e.stopPropagation(); joystick.id = e.pointerId; joy.setPointerCapture(e.pointerId); bougerJoy(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId === joystick.id) bougerJoy(e); });
const lacherJoy = () => { joystick.id = null; joystick.x = joystick.y = 0; bouton.style.transform = ''; };
joy.addEventListener('pointerup', lacherJoy); joy.addEventListener('pointercancel', lacherJoy);

// Bouton tactile : « Saut » à pied, « Frein » (frein à main) en voiture
let freinTactile = false;
const btnSaut = document.getElementById('saut');
btnSaut.addEventListener('pointerdown', e => { e.stopPropagation(); if (enVoiture) freinTactile = true; else sauter(); });
btnSaut.addEventListener('pointerup', () => { freinTactile = false; });
btnSaut.addEventListener('pointercancel', () => { freinTactile = false; });
document.getElementById('btn-e').addEventListener('pointerdown', e => { e.stopPropagation(); actionE(); });
document.getElementById('btn-objet').addEventListener('pointerdown', e => { e.stopPropagation(); utiliserObjetJoueur(); });
document.getElementById('btn-vue').addEventListener('click', e => { e.stopPropagation(); changerVue(); e.currentTarget.blur(); });

// --- Direction en voiture sur téléphone : joystick, volant à l'écran, ou téléphone qu'on penche comme un volant
// directionTactile.valeur va de -1 (à fond à gauche) à 1 (à fond à droite) ; null = le joystick décide
const directionTactile = { valeur: null, volantTenu: false, angleVolant: 0, saisie: 0, angleDepart: 0, inclinaison: 0, centre: null, ok: false };
function appliquerDirection() {
  const d = reglages.direction || 'joystick';
  document.body.classList.toggle('dir-volant', d === 'volant');
  document.body.classList.toggle('dir-inclinaison', d === 'inclinaison');
  directionTactile.centre = null;                     // on recalibre le centre
}
// Le volant : on le tourne avec le doigt (jusqu'à 110° de chaque côté) ; lâché, il revient au centre
const volant = document.getElementById('volant');
const angleDoigt = e => { const r = volant.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
volant.addEventListener('pointerdown', e => {
  e.preventDefault(); e.stopPropagation(); volant.setPointerCapture(e.pointerId);
  directionTactile.volantTenu = true; directionTactile.saisie = angleDoigt(e); directionTactile.angleDepart = directionTactile.angleVolant;
});
volant.addEventListener('pointermove', e => {
  if (!directionTactile.volantTenu) return;
  let d = angleDoigt(e) - directionTactile.saisie;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  directionTactile.angleVolant = clamp(directionTactile.angleDepart + d, -1.92, 1.92);
});
const lacherVolant = () => { directionTactile.volantTenu = false; };
volant.addEventListener('pointerup', lacherVolant); volant.addEventListener('pointercancel', lacherVolant);
// L'inclinaison : la gravité vue dans le repère de l'écran donne l'angle du téléphone (comme un volant tenu à deux mains)
const surIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
addEventListener('devicemotion', e => {
  const g = e.accelerationIncludingGravity;
  if (!g || g.x === null) return;
  const signe = surIOS ? -1 : 1;                       // iPhone et Android ne comptent pas la gravité dans le même sens
  const x = g.x * signe, y = g.y * signe;
  const a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180;
  const sx = x * Math.cos(a) - y * Math.sin(a), sy = x * Math.sin(a) + y * Math.cos(a);
  directionTactile.inclinaison = -Math.atan2(sx, sy);
  directionTactile.ok = true;
});
function autoriserInclinaison() {                       // sur iPhone, il faut demander la permission (après un appui)
  if (reglages.direction === 'inclinaison' && window.DeviceMotionEvent && DeviceMotionEvent.requestPermission)
    DeviceMotionEvent.requestPermission().catch(() => {});
}
document.getElementById('btn-recentrer').addEventListener('pointerdown', e => { e.stopPropagation(); directionTactile.centre = directionTactile.inclinaison; });
// Chaque image : la valeur de direction selon le mode choisi
function majDirectionTactile(dt) {
  const d = reglages.direction || 'joystick';
  if (!directionTactile.volantTenu) directionTactile.angleVolant *= Math.exp(-dt * 9);   // le volant revient tout seul
  volant.querySelector('svg').style.transform = `rotate(${directionTactile.angleVolant}rad)`;
  if (!enVoiture) directionTactile.centre = null;      // en remontant dans une voiture, la position du téléphone sert de centre
  if (!enVoiture || d === 'joystick' || !matchMedia('(pointer: coarse)').matches) { directionTactile.valeur = null; return; }
  if (d === 'volant') { directionTactile.valeur = clamp(directionTactile.angleVolant / 1.75, -1, 1); return; }
  if (!directionTactile.ok) { directionTactile.valeur = null; return; }
  if (directionTactile.centre === null) directionTactile.centre = directionTactile.inclinaison;
  let angle = directionTactile.inclinaison - directionTactile.centre;
  angle = Math.atan2(Math.sin(angle), Math.cos(angle)) * (reglages.inverseInclinaison ? -1 : 1);
  const v = Math.abs(angle) < 0.03 ? 0 : clamp(angle / 0.5, -1, 1);   // à fond vers 30°, petite zone morte au centre
  directionTactile.valeur = v;
  document.getElementById('inclinaison-curseur').style.left = (50 + v * 45) + '%';
}

// --- Commandes tactiles de la voiture et du pistolet
// maintenir(bouton, quandAppuye, quandLache) : le bouton reste « enfoncé » tant que le doigt est dessus
const pedales = { gaz: false, frein: false };
function maintenir(id, quandAppuye, quandLache = () => {}) {
  const b = document.getElementById(id);
  const lacher = e => { if (!b.classList.contains('appuye')) return; b.classList.remove('appuye'); quandLache(e); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); b.classList.add('appuye'); quandAppuye(e); });
  b.addEventListener('pointerup', lacher); b.addEventListener('pointercancel', lacher); b.addEventListener('lostpointercapture', lacher);
}
maintenir('pv-gaz', () => { pedales.gaz = true; }, () => { pedales.gaz = false; });
maintenir('pv-frein', () => { pedales.frein = true; }, () => { pedales.frein = false; });
maintenir('pv-fm', () => { freinTactile = true; }, () => { freinTactile = false; });
maintenir('pv-arriere', () => { regardArriere = true; }, () => { regardArriere = false; });
maintenir('pv-piste', () => { if (enJeu && enVoiture) replacerVoiture(); });
maintenir('pa-tir', () => { if (enJeu) tirer(); });
maintenir('pa-viser', () => { viser = !viser; document.getElementById('pa-viser').classList.toggle('actif', viser); });   // un appui : viser ; un autre : arrêter
maintenir('pa-recharger', () => { if (enJeu) recharger(); });

function sauter() {
  if (enJeu && etat.auSol) { etat.vitesseY = 5.6; etat.auSol = false; }
}

// --- 6e. Le surnom au-dessus de la tête
// On dessine le texte sur une petite image (canvas), puis on l'affiche dans la 3D
// avec un « sprite » : une image toujours tournée vers la caméra.
const toile = document.createElement('canvas');
toile.width = 512; toile.height = 128;
const texture = new THREE.CanvasTexture(toile);
const etiquette = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
etiquette.position.y = 3.45;
perso.add(etiquette);

function majSurnom() {
  const ctx = toile.getContext('2d');
  ctx.clearRect(0, 0, toile.width, toile.height);
  const texte = reglages.surnom;
  etiquette.visible = texte.length > 0;
  if (!texte) return;
  ctx.font = '700 56px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const largeur = Math.min(ctx.measureText(texte).width + 56, toile.width - 8);
  const x = (toile.width - largeur) / 2;
  ctx.fillStyle = 'rgba(23, 50, 74, 0.78)';            // fond arrondi
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, 20, largeur, 88, 44); else ctx.rect(x, 20, largeur, 88);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(texte, toile.width / 2, 66, toile.width - 60);
  texture.needsUpdate = true;
  etiquette.scale.set(1.5, 0.375, 1);                    // taille dans le monde 3D
}
