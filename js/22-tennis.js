// MAN'SCAVE — 22-tennis.js
// =====================================================================
// 14. LE TENNIS AU NIVEAU -4 : un court, une balle qui rebondit pour de vrai, un adversaire robot et le score du tennis
// =====================================================================
// Le joueur est toujours sur la moitié ouest (x < centre) et regarde vers l'est (+X) ; le robot est en face.
const COURT = { x: -25, z: 135, y: ETAGE4.y, demiLong: 11.885, demiSimple: 4.115, demiDouble: 5.485, service: 6.4, filet: 0.95 };
const BORNE = { x: COURT.x + 26, z: COURT.z - 9 };     // la borne pour lancer une partie (côté ascenseur)
const G_BALLE = 9.8, RAYON_BALLE = 0.07;
const NIVEAUX_BOT = {
  facile: { vitesse: 5.2, frappe: 11, erreur: 1.6, rate: 0.18 },
  moyen: { vitesse: 6.6, frappe: 13.5, erreur: 1.0, rate: 0.08 },
  difficile: { vitesse: 8.0, frappe: 16, erreur: 0.55, rate: 0.03 },
};
const NOMS_POINTS = ['0', '15', '30', '40'];

const tennis = {
  actif: false, niveau: 'moyen', phase: 'service', attente: 0, message: '',
  serveur: 'joueur', points: [0, 0], jeux: [0, 0],     // [joueur, bot]
  joueur: { x: 0, z: 0, swing: 0, pas: 0, vitesse: 0 },
  bot: { x: 0, z: 0, swing: 0, pas: 0, vitesse: 0, cible: null, reaction: 0 },
  balle: { p: new THREE.Vector3(), v: new THREE.Vector3(), vivante: false, frappeur: null, rebonds: 0, service: false, auFilet: false },
  demandeFrappe: 0, demandeLob: false, dejaAnnonce: '',
};
const coteDe = x => (x < COURT.x ? 'joueur' : 'bot');

// =====================================================================
// Le court : surface bleue, pourtour vert, lignes, filet, gradins, tableau des scores, borne
// =====================================================================
const debutTennis = scene.children.length;
const mursTennis = [];
{
  const { x, z, y } = COURT;
  const plat = (l, p, px, pz, dy, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, p).rotateX(-Math.PI / 2), mat); m.position.set(px, y + dy, pz); scene.add(m); return m; };
  plat(44, 24, x, z, 0.01, new THREE.MeshStandardMaterial({ color: '#2f7a55', roughness: 0.8 }));          // le pourtour vert
  plat(COURT.demiLong * 2 + 0.1, COURT.demiDouble * 2 + 0.1, x, z, 0.015, new THREE.MeshStandardMaterial({ color: '#2d63b8', roughness: 0.7 }));   // le court bleu
  // Les lignes blanches (une seule pièce pour toutes)
  const L = COURT.demiLong, S = COURT.demiSimple, D = COURT.demiDouble, sv = COURT.service, e = 0.05;
  const lignes = [
    [2 * L, e, x, z - D], [2 * L, e, x, z + D], [2 * L, e, x, z - S], [2 * L, e, x, z + S],   // côtés (double et simple)
    [e * 2, 2 * D, x - L, z], [e * 2, 2 * D, x + L, z],                                       // fonds de court
    [e, 2 * S, x - sv, z], [e, 2 * S, x + sv, z],                                             // lignes de service
    [2 * sv, e, x, z],                                                                        // ligne médiane de service
    [0.3, e, x - L + 0.15, z], [0.3, e, x + L - 0.15, z],                                     // petites marques au centre du fond
  ].map(([l, p, px, pz]) => new THREE.PlaneGeometry(l, p).rotateX(-Math.PI / 2).translate(px, y + 0.02, pz));
  scene.add(new THREE.Mesh(fusionnerFormes(lignes), new THREE.MeshBasicMaterial({ color: '#f4f6fa' })));
  // Le filet : poteaux, toile en mailles (transparente), bande blanche
  const t = document.createElement('canvas'); t.width = t.height = 32;
  const c = t.getContext('2d'); c.strokeStyle = 'rgba(20,20,24,.9)'; c.lineWidth = 2; c.strokeRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(t); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2 * (D + 0.9) / 0.1, COURT.filet / 0.1);
  const toile = new THREE.Mesh(new THREE.PlaneGeometry(2 * (D + 0.9), COURT.filet).rotateY(Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  toile.position.set(x, y + COURT.filet / 2, z); scene.add(toile);
  const bande = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 2 * (D + 0.9)), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
  bande.position.set(x, y + COURT.filet, z); scene.add(bande);
  for (const s of [-1, 1]) {
    const poteau = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.07, 10), new THREE.MeshStandardMaterial({ color: '#2a2f38', metalness: 0.6, roughness: 0.4 }));
    poteau.position.set(x, y + 0.535, z + s * (D + 0.9)); scene.add(poteau);
  }
  obstacles.push({ boite: true, niveau: 'etage4', minX: x - 0.08, maxX: x + 0.08, minZ: z - D - 0.95, maxZ: z + D + 0.95 });   // on ne traverse pas le filet à pied
  // Des gradins de chaque côté (3 marches) avec des sièges colorés
  const marches = [], sieges = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const zz = z + s * (D + 4.5 + k * 1.1), hh = 0.45 * (k + 1);
    marches.push(new THREE.BoxGeometry(22, hh, 1.1).translate(x, y + hh / 2, zz));
    for (let i = -10; i <= 10; i += 1.25) sieges.push(new THREE.BoxGeometry(0.5, 0.35, 0.45).translate(x + i, y + hh + 0.17, zz));
    obstacles.push({ boite: true, niveau: 'etage4', minX: x - 11, maxX: x + 11, minZ: zz - 0.55, maxZ: zz + 0.55 });
  }
  const gradins = new THREE.Mesh(fusionnerFormes(marches), new THREE.MeshStandardMaterial({ color: '#cfd3da', roughness: 0.8 })); scene.add(gradins); mursTennis.push(gradins);
  scene.add(new THREE.Mesh(fusionnerFormes(sieges), new THREE.MeshStandardMaterial({ color: '#d8262f', roughness: 0.6 })));
}
// Le tableau des scores (au-dessus des gradins nord)
const tableauTennis = (() => {
  const toile = document.createElement('canvas'); toile.width = 512; toile.height = 192;
  const tex = new THREE.CanvasTexture(toile);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(COURT.x, COURT.y + 6.2, COURT.z + COURT.demiDouble + 8.2); m.rotation.y = Math.PI; scene.add(m);
  const cadre = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.4, 0.3), new THREE.MeshStandardMaterial({ color: '#1b1f27' }));
  cadre.position.set(COURT.x, COURT.y + 6.2, COURT.z + COURT.demiDouble + 8.4); scene.add(cadre);
  const pied = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6, 0.3), cadre.material); pied.position.set(COURT.x, COURT.y + 2.3, COURT.z + COURT.demiDouble + 8.5); scene.add(pied);
  let dernier = '';
  return (l1, l2) => {
    if (l1 + l2 === dernier) return; dernier = l1 + l2;
    const k = toile.getContext('2d');
    k.fillStyle = '#0b0e14'; k.fillRect(0, 0, 512, 192);
    k.textAlign = 'center'; k.textBaseline = 'middle';
    k.fillStyle = '#ffd23f'; k.font = '900 58px system-ui, sans-serif'; k.fillText(l1, 256, 70);
    k.fillStyle = '#e8ecf2'; k.font = '700 34px system-ui, sans-serif'; k.fillText(l2, 256, 146);
    tex.needsUpdate = true;
  };
})();
tableauTennis('TENNIS', 'Viens jouer !');
// La borne pour lancer une partie
{
  const g = new THREE.Group();
  const corps = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.5), new THREE.MeshStandardMaterial({ color: '#1b1f27', roughness: 0.4 }));
  corps.position.y = 0.6; g.add(corps);
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.5), new THREE.MeshBasicMaterial({ color: '#b6ff3a' }));
  ecran.position.set(0, 1.0, 0.26); g.add(ecran);
  const balleDeco = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: '#d7ff3a', emissive: '#6f8f00', roughness: 0.6 }));
  balleDeco.position.y = 1.45; g.add(balleDeco);
  g.position.set(BORNE.x, COURT.y, BORNE.z); g.rotation.y = -Math.PI / 2; scene.add(g);
  obstacles.push({ x: BORNE.x, z: BORNE.z, rayon: 0.6, niveau: 'etage4' });
  const panneau = creerPanneau('🎾 Tennis', 'Approche-toi et appuie sur E');
  panneau.position.set(BORNE.x, COURT.y + 2.6, BORNE.z); panneau.scale.multiplyScalar(0.7); scene.add(panneau);
}
// La balle (jaune fluo) et son ombre au sol (pour savoir où elle va tomber)
const balleTennis = new THREE.Mesh(new THREE.SphereGeometry(RAYON_BALLE * 1.6, 16, 12), new THREE.MeshStandardMaterial({ color: '#d7ff3a', emissive: '#7a9a00', emissiveIntensity: 0.6, roughness: 0.6 }));
scene.add(balleTennis);
const ombreBalle = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
scene.add(ombreBalle);
// Le repère d'aide : où la balle va rebondir de ton côté
const repereRebond = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d7ff3a', transparent: true, opacity: 0.7, depthWrite: false }));
scene.add(repereRebond);
// Le robot adversaire (une copie du pilote) et les raquettes
function creerRaquette() {
  const g = new THREE.Group();
  const manche = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 8), new THREE.MeshStandardMaterial({ color: '#1b1f27' }));
  manche.position.y = -0.15; g.add(manche);
  const tamis = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 6, 24), new THREE.MeshStandardMaterial({ color: '#d8262f', metalness: 0.3 }));
  tamis.scale.set(1, 1.3, 1); tamis.position.y = -0.47; g.add(tamis);
  const cordage = new THREE.Mesh(new THREE.CircleGeometry(0.125, 20), new THREE.MeshBasicMaterial({ color: '#f2f2f2', transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
  cordage.scale.set(1, 1.3, 1); cordage.position.y = -0.47; g.add(cordage);
  g.position.y = -0.27; g.rotation.x = -0.3;
  return g;
}
const robotTennis = creerAvatarPieton();
robotTennis.ref.bandeTorse.material = robotTennis.ref.bandeTorse.material.clone(); robotTennis.ref.bandeTorse.material.color.set('#d8262f');   // le robot a une bande rouge
robotTennis.groupe.visible = false; scene.add(robotTennis.groupe);
robotTennis.ref.brasD.bas.add(creerRaquette());
const raquetteJoueur = creerRaquette(); raquetteJoueur.visible = false; brasD.bas.add(raquetteJoueur);

const objetsTennis = scene.children.slice(debutTennis).filter(o => o !== robotTennis.groupe && o !== balleTennis && o !== ombreBalle && o !== repereRebond);
objetsEtage4.push(...objetsTennis);
for (const o of objetsTennis) o.visible = false;
mursTrip.push(...mursTennis);
for (const o of [balleTennis, ombreBalle, repereRebond]) o.visible = false;

// =====================================================================
// La balle : vol, rebonds, filet, fautes
// =====================================================================
// Lance la balle de p0 vers la cible (au sol), avec une vitesse horizontale donnée ; on ralentit si elle ne passe pas le filet
function lancerBalle(p0, cible, vitesseH, hauteurMin = 1.25) {
  const b = tennis.balle;
  for (let essai = 0; essai < 12; essai++, vitesseH *= 0.9) {
    const dx = cible.x - p0.x, dz = cible.z - p0.z, d = Math.hypot(dx, dz), T = d / vitesseH;
    const vy = (0 - (p0.y - COURT.y) + 0.5 * G_BALLE * T * T) / T;
    const vx = dx / T, vz = dz / T;
    const tFilet = (COURT.x - p0.x) / vx;                // passe-t-elle au-dessus du filet ?
    const yFilet = p0.y - COURT.y + vy * tFilet - 0.5 * G_BALLE * tFilet * tFilet;
    b.p.copy(p0); b.v.set(vx, vy, vz);
    if (!(tFilet > 0 && tFilet < T) || yFilet > hauteurMin) break;
  }
  b.vivante = true; b.rebonds = 0; b.auFilet = false;
}
// Où la balle va-t-elle rebondir la prochaine fois ? (petite simulation)
function prochainRebond() {
  const b = tennis.balle, p = b.p.clone(), v = b.v.clone();
  for (let k = 0; k < 400; k++) {
    v.y -= G_BALLE / 60; p.addScaledVector(v, 1 / 60);
    if (p.y - COURT.y < RAYON_BALLE) return p;
  }
  return null;
}
const dansSimple = (p, marge = 0.05) => Math.abs(p.x - COURT.x) <= COURT.demiLong + marge && Math.abs(p.z - COURT.z) <= COURT.demiSimple + marge;
function dansCarreService(p, serveur, cotePoint) {
  // Le carré visé : de l'autre côté, en diagonale du serveur
  const dx = p.x - COURT.x, dz = p.z - COURT.z;
  const bonCote = serveur === 'joueur' ? dx > 0 && dx <= COURT.service + 0.05 : dx < 0 && dx >= -COURT.service - 0.05;
  const zVoulu = serveur === 'joueur' ? -cotePoint : cotePoint;   // le joueur sert depuis +Z (côté droit) quand cotePoint = 1
  return bonCote && Math.sign(dz || 1) === zVoulu && Math.abs(dz) <= COURT.demiSimple + 0.05;
}
function majBalle(dt) {
  const b = tennis.balle;
  if (!b.vivante) return;
  const avantX = b.p.x;
  b.v.y -= G_BALLE * dt;
  b.p.addScaledVector(b.v, dt);
  // Le filet
  if (!b.auFilet && (avantX - COURT.x) * (b.p.x - COURT.x) < 0 && b.p.y - COURT.y < COURT.filet + RAYON_BALLE && Math.abs(b.p.z - COURT.z) < COURT.demiDouble + 0.9) {
    b.auFilet = true; b.p.x = avantX; b.v.x *= -0.15; b.v.z *= 0.3; sonTennis('filet');
    finDePoint(b.frappeur === 'joueur' ? 'bot' : 'joueur', 'Filet');
    return;
  }
  // Le rebond au sol
  if (b.p.y - COURT.y < RAYON_BALLE && b.v.y < 0) {
    b.p.y = COURT.y + RAYON_BALLE; b.v.y = -b.v.y * 0.72; b.v.x *= 0.82; b.v.z *= 0.82;
    if (Math.abs(b.v.y) < 0.6) b.v.y = 0;
    sonTennis('rebond', b.p);
    if (tennis.phase === 'jeu') {
      const cote = coteDe(b.p.x), receveur = b.frappeur === 'joueur' ? 'bot' : 'joueur';
      b.rebonds++;
      if (b.rebonds === 1) {
        const bon = b.service ? dansCarreService(b.p, b.frappeur, tennis.cotePoint) : dansSimple(b.p) && cote === receveur;
        if (!bon) { faute(b.service ? 'Faute' : 'Dehors'); return; }
      } else if (b.rebonds === 2) { finDePoint(b.frappeur, ''); return; }   // deux rebonds : le receveur n'a pas renvoyé
    }
  }
}
function faute(texte) {
  const b = tennis.balle;
  if (b.service && !tennis.deuxiemeBalle) {             // 1re balle de service ratée : on a une 2e balle
    tennis.deuxiemeBalle = true; tennis.phase = 'pause'; tennis.attente = 1.2; tennis.message = 'Faute · 2e balle';
    return;
  }
  finDePoint(b.frappeur === 'joueur' ? 'bot' : 'joueur', b.service ? 'Double faute' : texte);
}

// =====================================================================
// Le score (0, 15, 30, 40, égalité, avantage, jeu) — une manche en 4 jeux (5 si 3-3)
// =====================================================================
function finDePoint(gagnant, raison) {
  if (tennis.phase !== 'jeu') return;
  const g = gagnant === 'joueur' ? 0 : 1, p = tennis.points;
  p[g]++;
  let texte = raison ? raison + ' · ' : '';
  if (p[g] >= 4 && p[g] - p[1 - g] >= 2) {              // jeu gagné
    tennis.jeux[g]++; tennis.points = [0, 0];
    tennis.serveur = tennis.serveur === 'joueur' ? 'bot' : 'joueur';
    const [a, b] = tennis.jeux;
    if ((Math.max(a, b) >= 4 && Math.abs(a - b) >= 2) || Math.max(a, b) >= 5) {
      tennis.phase = 'fin'; tennis.attente = 0;
      tennis.message = (a > b ? '🏆 Tu as gagné la manche !' : 'Le robot gagne la manche') + (surTelephone ? ' · FRAPPER pour rejouer' : ' · Espace pour rejouer');
      sonTennis(a > b ? 'bravo' : 'rebond');
      majScoreTennis();
      return;
    }
    texte += g === 0 ? 'Jeu pour toi' : 'Jeu pour le robot';
    sonTennis('bravo');
  } else texte += gagnant === 'joueur' ? 'Point pour toi' : 'Point pour le robot';
  tennis.phase = 'pause'; tennis.attente = 1.8; tennis.message = texte; tennis.deuxiemeBalle = false;
  majScoreTennis();
}
function texteScore() {
  const [a, b] = tennis.points;
  if (a >= 3 && b >= 3) return a === b ? 'Égalité' : a > b ? 'Avantage toi' : 'Avantage robot';
  return `${NOMS_POINTS[a]} – ${NOMS_POINTS[b]}`;
}
function majScoreTennis() {
  const s = texteScore(), j = `Jeux ${tennis.jeux[0]} – ${tennis.jeux[1]}`;
  tableauTennis(s, `TOI ${tennis.jeux[0]} – ${tennis.jeux[1]} ROBOT`);
  $('tn-score').textContent = s; $('tn-jeux').textContent = j;
}

// =====================================================================
// Le service, les frappes, le robot
// =====================================================================
function placerPourService() {
  const total = tennis.points[0] + tennis.points[1];
  tennis.cotePoint = total % 2 === 0 ? 1 : -1;          // côté droit (égalité) puis côté gauche (avantage)
  const j = tennis.joueur, r = tennis.bot;
  // Le joueur regarde +X : sa droite est +Z. Le robot regarde -X : sa droite est -Z.
  j.x = COURT.x - COURT.demiLong - 0.6; j.z = COURT.z + tennis.cotePoint * (tennis.serveur === 'joueur' ? 1.6 : 2.6);
  r.x = COURT.x + COURT.demiLong + 0.6; r.z = COURT.z - tennis.cotePoint * (tennis.serveur === 'bot' ? 1.6 : 2.6);
  const b = tennis.balle;
  b.vivante = false; b.service = true; b.frappeur = tennis.serveur;
  const s = tennis.serveur === 'joueur' ? j : r;
  b.p.set(s.x + (tennis.serveur === 'joueur' ? 0.3 : -0.3), COURT.y + 1.0, s.z);
  b.v.set(0, 0, 0);
  tennis.phase = 'service'; tennis.attente = tennis.serveur === 'bot' ? 1.1 : 0;
  tennis.message = tennis.serveur === 'joueur' ? (surTelephone ? 'À toi de servir : bouton FRAPPER' : 'À toi de servir : Espace') : 'Le robot sert…';
}
function servir(qui) {
  const b = tennis.balle, s = qui === 'joueur' ? tennis.joueur : tennis.bot, sens = qui === 'joueur' ? 1 : -1;
  const zCarre = COURT.z + (qui === 'joueur' ? -tennis.cotePoint : tennis.cotePoint) * COURT.demiSimple * 0.5;
  let cible = new THREE.Vector3(COURT.x + sens * COURT.service * 0.7, COURT.y, zCarre);
  if (qui === 'bot') {                                   // le robot peut rater son service
    const n = NIVEAUX_BOT[tennis.niveau];
    cible.x += (Math.random() - 0.4) * n.erreur * 1.6; cible.z += (Math.random() - 0.5) * n.erreur * 2.4;
  } else cible.z += (tennis.visee || 0) * 1.2;
  lancerBalle(new THREE.Vector3(s.x + sens * 0.2, COURT.y + 2.7, s.z), cible, qui === 'joueur' ? 17 : NIVEAUX_BOT[tennis.niveau].frappe + 2, 1.15);
  b.service = true; b.frappeur = qui;
  s.swing = 0.35;
  tennis.phase = 'jeu'; tennis.message = '';
  sonTennis('frappe', b.p);
}
// Frappe du joueur : vers l'autre côté ; la direction suit le joystick (gauche, centre, droite)
function frappeJoueur(lob) {
  const b = tennis.balle, j = tennis.joueur;
  const cible = new THREE.Vector3(COURT.x + (lob ? 9.5 : 7.8 + Math.random() * 1.6), COURT.y, COURT.z + clamp((tennis.visee || 0) * 3.0 + (Math.random() - 0.5) * 0.8, -3.7, 3.7));
  lancerBalle(new THREE.Vector3(b.p.x, Math.max(b.p.y, COURT.y + 0.5), b.p.z), cible, lob ? 8.5 : 15.5, lob ? 4.5 : 1.25);
  b.frappeur = 'joueur'; b.service = false; j.swing = 0.35;
  sonTennis('frappe', b.p);
}
function frappeBot() {
  const b = tennis.balle, r = tennis.bot, n = NIVEAUX_BOT[tennis.niveau], j = tennis.joueur;
  // Il vise plutôt loin du joueur, avec une erreur selon son niveau
  const zVise = clamp(COURT.z - Math.sign(j.z - COURT.z || 1) * (1.5 + Math.random() * 2), COURT.z - 3.6, COURT.z + 3.6);
  const cible = new THREE.Vector3(COURT.x - (7 + Math.random() * 3), COURT.y, zVise);
  cible.x += (Math.random() - 0.5) * n.erreur * 2; cible.z += (Math.random() - 0.5) * n.erreur * 2;
  lancerBalle(new THREE.Vector3(b.p.x, Math.max(b.p.y, COURT.y + 0.5), b.p.z), cible, n.frappe * (0.9 + Math.random() * 0.2));
  b.frappeur = 'bot'; b.service = false; r.swing = 0.35;
  sonTennis('frappe', b.p);
}
// Le robot : il court vers l'endroit où il pourra frapper la balle, sinon il revient au centre de sa ligne de fond
function majBot(dt) {
  const r = tennis.bot, b = tennis.balle, n = NIVEAUX_BOT[tennis.niveau];
  let cx = COURT.x + COURT.demiLong + 0.8, cz = COURT.z;
  const versLui = b.vivante && b.frappeur === 'joueur' && tennis.phase === 'jeu';
  if (versLui) {
    r.reaction -= dt;
    if (!r.cible) {                                      // une fois par frappe : où la balle sera-t-elle bonne à prendre ?
      const rebond = prochainRebond();
      r.cible = rebond ? rebond.clone().addScaledVector(new THREE.Vector3(b.v.x, 0, b.v.z).normalize(), 2.2) : null;
      r.reaction = 0.15 + (1 - n.vitesse / 8) * 0.25;
      r.rate = Math.random() < n.rate;                 // parfois, il ne la touchera pas
    }
    if (r.cible && r.reaction <= 0) { cx = clamp(r.cible.x + 0.5, COURT.x + 1, COURT.x + COURT.demiLong + 4); cz = r.cible.z + 0.4; }
    else if (!r.cible) { cx = r.x; cz = r.z; }
  } else r.cible = null;
  const dx = cx - r.x, dz = cz - r.z, d = Math.hypot(dx, dz), pas = Math.min(d, n.vitesse * dt);
  if (d > 0.05) { r.x += dx / d * pas; r.z += dz / d * pas; }
  r.vitesse = d > 0.1 ? Math.min(n.vitesse, d * 4) : 0;
  // La frappe : la balle est à portée (après le rebond, ou en volée près du filet)
  if (versLui && coteDe(b.p.x) === 'bot' && (b.rebonds === 1 || b.p.x - COURT.x < 3) && !r.rate) {
    const dist = Math.hypot(b.p.x - r.x, b.p.z - (r.z - 0.4));
    if (dist < 1.6 && b.p.y - COURT.y < 2.4 && b.p.y - COURT.y > 0.15) frappeBot();
  }
}

// =====================================================================
// Chaque image : le joueur, le robot, la balle, la caméra
// =====================================================================
function majTennis(dt, avant, cote) {
  const j = tennis.joueur, b = tennis.balle;
  tennis.visee = cote;                                  // gauche / droite au moment de frapper = direction du coup
  // Déplacement du joueur (dans sa moitié) ; en attendant le service, il reste sur sa ligne
  const vitesse = 6.5, force = Math.min(1, Math.hypot(avant, cote));
  if (tennis.phase !== 'service' || tennis.serveur !== 'joueur') {
    j.x = clamp(j.x + avant * vitesse * dt, COURT.x - COURT.demiLong - 5, COURT.x - 0.6);
    j.z = clamp(j.z + cote * vitesse * dt, COURT.z - COURT.demiDouble - 3, COURT.z + COURT.demiDouble + 3);
  }
  j.vitesse = force * vitesse;
  // Les étapes du jeu
  tennis.attente -= dt;
  if (tennis.phase === 'pause' && tennis.attente <= 0) placerPourService();
  if (tennis.phase === 'service') {
    const s = tennis.serveur === 'joueur' ? j : tennis.bot;
    b.p.set(s.x + (tennis.serveur === 'joueur' ? 0.3 : -0.3), COURT.y + 1.0 + Math.abs(Math.sin(performance.now() / 300)) * 0.4, s.z);
    if (tennis.serveur === 'joueur' && tennis.demandeFrappe > 0) servir('joueur');
    if (tennis.serveur === 'bot' && tennis.attente <= 0) servir('bot');
  } else if (tennis.phase === 'jeu') {
    // Frappe du joueur : bouton appuyé il y a moins de 0,4 s, balle à portée, de son côté
    if (tennis.demandeFrappe > 0 && b.frappeur === 'bot' && coteDe(b.p.x) === 'joueur') {
      const dist = Math.hypot(b.p.x - j.x, b.p.z - (j.z + 0.4));
      if (dist < 2.6 && b.p.y - COURT.y < 2.8) { frappeJoueur(tennis.demandeLob); tennis.demandeFrappe = 0; }
    }
  } else if (tennis.phase === 'fin' && tennis.demandeFrappe > 0 && tennis.attente < -1) {   // nouvelle manche
    tennis.points = [0, 0]; tennis.jeux = [0, 0]; tennis.serveur = 'joueur'; majScoreTennis(); placerPourService();
  }
  if (tennis.demandeFrappe > 0) j.swing = Math.max(j.swing, 0.2);
  tennis.demandeFrappe = Math.max(0, tennis.demandeFrappe - dt);
  majBalle(dt);
  majBot(dt);
  // Les personnages : marche + geste de frappe (le bras droit balaie vers l'avant)
  for (const [qui, ref, groupe, angle] of [[j, refsPerso, perso, Math.PI / 2], [tennis.bot, robotTennis.ref, robotTennis.groupe, -Math.PI / 2]]) {
    qui.pas += dt * (2.2 + qui.vitesse * 1.15);
    animerPerso(qui.pas, qui.vitesse, false, tempsJeu, ref);
    if (qui.swing > 0) {
      qui.swing -= dt;
      const f = 1 - qui.swing / 0.35;                    // 0 → 1 pendant le geste
      ref.brasD.rotation.x = -0.4 - Math.sin(f * Math.PI) * 1.4; ref.brasD.rotation.z = 0.9 - f * 1.8; ref.brasD.bas.rotation.x = -0.4;
    } else { ref.brasD.rotation.z = 0.35; ref.brasD.rotation.x = -0.5; }
    groupe.position.set(qui.x, COURT.y, qui.z); groupe.rotation.y = angle;
  }
  etat.x = j.x; etat.z = j.z; etat.y = COURT.y; etat.angle = Math.PI / 2;
  ombre.position.set(j.x, COURT.y + 0.06, j.z);
  // La balle, son ombre, le repère de rebond (seulement quand elle vient vers toi)
  balleTennis.position.copy(b.p);
  ombreBalle.position.set(b.p.x, COURT.y + 0.03, b.p.z);
  const rebond = b.vivante && b.frappeur === 'bot' && b.rebonds === 0 && tennis.phase === 'jeu' ? prochainRebond() : null;
  repereRebond.visible = !!rebond;
  if (rebond) repereRebond.position.set(rebond.x, COURT.y + 0.03, rebond.z);
  if (tennis.message !== tennis.dejaAnnonce) { $('tn-message').textContent = tennis.message; tennis.dejaAnnonce = tennis.message; }
}
// La caméra : derrière le joueur, un peu en hauteur, elle regarde le court
function placerCameraTennis() {
  const j = tennis.joueur;
  camera.position.set(j.x - 7.5, COURT.y + 4.4, COURT.z + (j.z - COURT.z) * 0.6);
  camera.lookAt(COURT.x + 4, COURT.y + 0.6, COURT.z + (j.z - COURT.z) * 0.25);
  camPos.copy(camera.position);
}

// =====================================================================
// Entrer / sortir du mode tennis, commandes
// =====================================================================
const presTennis = () => !enVoiture && !tennis.actif && niveauDe(etat.y) === 'etage4' && Math.hypot(etat.x - BORNE.x, etat.z - BORNE.z) < 2.6;
function demarrerTennis() {
  tennis.niveau = reglages.niveauTennis || 'moyen';
  tennis.actif = true; tennis.points = [0, 0]; tennis.jeux = [0, 0]; tennis.serveur = 'joueur'; tennis.deuxiemeBalle = false;
  tennis.bot.cible = null;
  robotTennis.groupe.visible = true; raquetteJoueur.visible = true;
  for (const o of [balleTennis, ombreBalle]) o.visible = true;
  if (armeEnMain()) prendreOuRangerArme();
  document.body.classList.add('en-tennis');
  majScoreTennis(); placerPourService();
  sonClic();
}
function quitterTennis() {
  tennis.actif = false;
  robotTennis.groupe.visible = false; raquetteJoueur.visible = false;
  for (const o of [balleTennis, ombreBalle, repereRebond]) o.visible = false;
  refsPerso.brasD.rotation.set(0, 0, 0);
  document.body.classList.remove('en-tennis');
  etat.x = BORNE.x - 2; etat.z = BORNE.z;
  tableauTennis('TENNIS', 'Viens jouer !');
}
const frapperTennis = lob => { if (!tennis.actif) return; tennis.demandeFrappe = 0.4; tennis.demandeLob = lob; };
// Clavier : Espace = frapper, Maj = lob, E ou Échap = quitter (on passe avant les autres commandes)
addEventListener('keydown', e => {
  if (!tennis.actif || !enJeu) return;
  const t = e.key.toLowerCase();
  if (t === ' ' || t === 'shift' || t === 'e' || t === 'escape') { e.preventDefault(); e.stopImmediatePropagation(); }
  if (t === ' ') frapperTennis(false);
  else if (t === 'shift') frapperTennis(true);
  else if (t === 'e' || t === 'escape') quitterTennis();
}, true);
addEventListener('mousedown', e => { if (tennis.actif && enJeu && e.button === 0 && !e.target.closest('button, #menu')) frapperTennis(false); }, true);
// Boutons tactiles
maintenir('tn-frapper', () => frapperTennis(false));
maintenir('tn-lob', () => frapperTennis(true));
document.getElementById('tn-quitter').addEventListener('click', e => { e.stopPropagation(); quitterTennis(); });
document.getElementById('tn-niveau').addEventListener('change', e => { reglages.niveauTennis = e.target.value; tennis.niveau = e.target.value; sauverReglages(); e.target.blur(); });

// Les sons (fabriqués, comme le reste du jeu) : frappe « pok », rebond, filet, applaudissements
function sonTennis(type, p) {
  if (!audio) return;
  const ctx = audio.ctx, t = ctx.currentTime;
  const proche = p ? clamp(1 - camera.position.distanceTo(p) / 40, 0.25, 1) : 1;
  if (type === 'bravo') {                                // applaudissements : beaucoup de petits claquements
    const n = Math.floor(ctx.sampleRate * 1.8), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() < 0.012 ? (Math.random() * 2 - 1) : 0) * Math.pow(1 - i / n, 1.5);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0.9;
    s.connect(f); f.connect(g); g.connect(audio.master); s.start(t);
    return;
  }
  const freq = type === 'frappe' ? 1300 : type === 'filet' ? 300 : 650, duree = type === 'frappe' ? 0.07 : 0.05;
  const n = Math.floor(ctx.sampleRate * duree), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.18));
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2;
  const g = ctx.createGain(); g.gain.value = (type === 'frappe' ? 0.9 : 0.5) * proche;
  s.connect(f); f.connect(g); g.connect(audio.master); s.start(t);
}
