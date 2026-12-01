// MAN'SCAVE — 21-habillage.js
// =====================================================================
// 13. L'HABILLAGE MODERNE DES DEUX CIRCUITS
// Trajectoire gommée, traces de freinage, panneaux 300/200/100, portiques à écran géant, et (en haut) des mâts d'éclairage.
// Tout est calculé à partir du tracé : si un circuit change, l'habillage suit tout seul.
// =====================================================================

// Réunit des formes en gardant leurs coordonnées de texture (pour les panneaux et les écrans)
function fusionnerAvecUV(geos) {
  const pos = [], nor = [], uv = [], idx = [];
  let decalage = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); uv.push(t.getX(k), t.getY(k)); }
    for (let k = 0; k < g.index.count; k++) idx.push(g.index.getX(k) + decalage);
    decalage += p.count;
    g.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  r.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  r.setIndex(idx);
  return r;
}
// Rotation qui tourne la face avant d'un panneau (+Z) vers les pilotes qui arrivent
const faceAuxPilotes = s => Math.atan2(-s.tx, -s.tz);

// Les virages du circuit actif : l'indice du point le plus serré (« corde ») de chaque virage
function cordesDesVirages() {
  const k = piste.map((s, i) => { let m = 0; for (let d = -2; d <= 2; d++) m += piste[(i + d + NB) % NB].courbure; return m / 5; });
  const cordes = [];
  for (let i = 0; i < NB; i++) {
    const a = Math.abs(k[i]);
    if (a < 1 / 75) continue;
    let max = true;
    for (let d = -8; d <= 8 && max; d++) if (d && Math.abs(k[(i + d + NB) % NB]) > a) max = false;
    if (max && (!cordes.length || i - cordes[cordes.length - 1].i > 10)) cordes.push({ i, k: k[i] });
  }
  return { cordes, k };
}

// Un panneau : le texte dessiné sur un petit canevas
function texturePanneau(texte, fond, encre, cadre) {
  const t = document.createElement('canvas'); t.width = 128; t.height = 96;
  const c = t.getContext('2d');
  c.fillStyle = fond; c.fillRect(0, 0, 128, 96);
  c.strokeStyle = cadre; c.lineWidth = 6; c.strokeRect(3, 3, 122, 90);
  c.fillStyle = encre; c.font = '900 54px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(texte, 64, 52);
  const tex = new THREE.CanvasTexture(t); tex.anisotropy = 4;
  return tex;
}

// L'écran géant : un canevas partagé par les portiques d'un circuit, redessiné deux fois par seconde quand on est près
function creerEcranGeant(style) {
  const toile = document.createElement('canvas'); toile.width = 512; toile.height = 128;
  const tex = new THREE.CanvasTexture(toile);
  let dernier = '';
  const dessiner = (l1, l2) => {
    if (l1 + l2 === dernier) return;
    dernier = l1 + l2;
    const c = toile.getContext('2d');
    c.fillStyle = '#05060a'; c.fillRect(0, 0, 512, 128);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = style.encre1; c.font = '900 52px system-ui, sans-serif'; c.fillText(l1, 256, 44);
    c.fillStyle = style.encre2; c.font = '800 30px system-ui, sans-serif'; c.fillText(l2, 256, 98);
    c.fillStyle = 'rgba(0,0,0,.45)';                   // la grille de « pixels » d'un écran LED
    for (let x = 0; x < 512; x += 4) c.fillRect(x, 0, 1, 128);
    for (let y = 0; y < 128; y += 4) c.fillRect(0, y, 512, 1);
    tex.needsUpdate = true;
  };
  return { tex, dessiner };
}

const habillage = [];                                  // par circuit : { circuit, objets, portiques, ecran }
function habiller(circuit, style) {
  activerCircuit(circuit);
  const debut = scene.children.length;
  const ySol = circuit.ySol;
  const normal = i => piste[i].type === 'piste' && piste[i].y > ySol - 1 && !surTremplin(i);
  const { cordes, k } = cordesDesVirages();

  // --- 1. La trajectoire idéale, plus sombre (le caoutchouc des pneus) : extérieur → corde → extérieur
  // Un « chapeau mexicain » sur la courbure : positif au virage, négatif avant et après → la ligne se déporte au bon moment
  const latIdeale = piste.map((s, i) => {
    let somme = 0;
    for (let d = -30; d <= 30; d++) { const u = d / 10; somme += (1 - u * u) * Math.exp(-u * u / 2) * k[(i + d + NB) % NB]; }
    return clamp(somme * 6, -1, 1) * (s.w - 2.4);
  });
  const matGomme = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: style.gomme, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const ligne = (lat, demi) => s => { const i = piste.indexOf(s); return [auSolT(s, latIdeale[i] + lat - demi, 0.045), auSolT(s, latIdeale[i] + lat + demi, 0.045)]; };
  rubanTrip(matGomme, normal, ligne(0, 1.15)).renderOrder = 1;
  // --- 2. Traces de freinage avant chaque virage (deux bandes de pneus)
  const freinage = new Set();
  for (const c of cordes) for (let d = 3; d <= 14; d++) freinage.add((c.i - d + NB) % NB);
  const matTraces = matGomme.clone(); matTraces.opacity = style.traces;
  for (const e of [-0.8, 0.8]) rubanTrip(matTraces, i => freinage.has(i) && normal(i), ligne(e, 0.14)).renderOrder = 1;

  // --- 3. Panneaux de distance avant les gros freinages (côté extérieur du virage) :
  // 300 / 200 / 100 m si la ligne droite est assez longue, sinon 150 / 100 / 50, ou 100 / 50
  const panneaux = {}, poteaux = [];
  for (const c of cordes) {
    if (Math.abs(c.k) < 1 / 55) continue;              // seulement les vrais freinages
    let iFrein = c.i, garde = 0;                        // on recule jusqu'à l'entrée du virage : c'est là qu'on freine
    while (Math.abs(k[(iFrein + NB) % NB]) > 1 / 90 && garde++ < 30) iFrein--;
    iFrein -= 2;
    const cote = -Math.sign(c.k);
    let droit = 0;                                      // longueur de ligne droite avant le point de freinage (en m)
    while (droit < 320 && Math.abs(k[(iFrein - Math.round(droit / PAS_PISTE) + NB) % NB]) < 1 / 90) droit += PAS_PISTE;   // (une courbe légère compte comme ligne droite)
    const serie = droit >= 310 ? [300, 200, 100] : droit >= 160 ? [150, 100, 50] : droit >= 105 ? [100, 50] : null;
    if (!serie) continue;
    for (const m of serie) {
      panneaux[m] = panneaux[m] || [];
      const i = (iFrein - Math.round(m / PAS_PISTE) + NB) % NB, s = piste[i];
      if (!normal(i) || s.pont) continue;
      const lat = cote * (s.w + 1.4), base = solPiste(s, cote * s.w) + 0.9;
      const x = s.x + s.lx * lat, z = s.z + s.lz * lat, rot = faceAuxPilotes(s);
      panneaux[m].push(new THREE.PlaneGeometry(1.7, 1.25).rotateY(rot).translate(x, base + 1.5, z));
      poteaux.push(new THREE.BoxGeometry(0.12, 2.2, 0.12).translate(x, base + 0.3, z));
    }
  }
  for (const m in panneaux) if (panneaux[m].length)
    scene.add(new THREE.Mesh(fusionnerAvecUV(panneaux[m]), new THREE.MeshBasicMaterial({ map: texturePanneau(m, style.fondPanneau, style.encrePanneau, style.cadrePanneau), side: THREE.DoubleSide })));
  if (poteaux.length) scene.add(new THREE.Mesh(fusionnerFormes(poteaux), new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.5, metalness: 0.6 })));

  // --- 4. Portiques à écran géant au-dessus des plus longues lignes droites
  const ecran = creerEcranGeant(style);
  const portiques = [];
  const occupes = [0, ...(style.eviter || []).map(([x, z]) => indiceProche(x, z))];
  const candidats = [];
  // Pas sous un toit (bâtiment, pont…) : on regarde s'il y a quelque chose au-dessus de la piste
  const rayon = new THREE.Raycaster(), murs = circuit.id === 'trip' ? mursTrip : mursCamera;
  scene.updateMatrixWorld(true);
  const couvert = i => { const s = piste[i]; rayon.set(new THREE.Vector3(s.x, s.y + 1, s.z), new THREE.Vector3(0, 1, 0)); rayon.far = 30; return rayon.intersectObjects(murs, false).length > 0; };
  for (let i = 0; i < NB; i += 2) {
    let droit = 0;
    while (droit < 40 && Math.abs(k[(i + droit) % NB]) < 1 / 300 && normal((i + droit) % NB) && !piste[(i + droit) % NB].pont) droit++;
    if (droit >= 18) candidats.push({ i: (i + 6) % NB, droit });
  }
  candidats.sort((a, b) => b.droit - a.droit || a.i - b.i);
  const matCadre = new THREE.MeshStandardMaterial({ color: style.cadre, roughness: 0.45, metalness: 0.6, emissive: style.cadreLumiere, emissiveIntensity: 0.4 });
  const matEcran = new THREE.MeshBasicMaterial({ map: ecran.tex, toneMapped: false });
  for (const c of candidats) {
    if (portiques.length >= 2) break;
    if (occupes.some(o => Math.abs(modulo(c.i - o + NB / 2, NB) - NB / 2) < NB / 8) || couvert(c.i) || couvert((c.i + 3) % NB)) continue;
    const s = piste[c.i], g = new THREE.Group(), demi = s.w + 1.6, H = 7;
    for (const cote of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, H + 3, 0.6), matCadre); p.position.set(cote * demi, (H + 3) / 2, 0); g.add(p); }
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(11, 3.2, 0.7), matCadre); caisson.position.set(0, H + 1.5, -0.1); g.add(caisson);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 2.6), matEcran); face.position.set(0, H + 1.5, 0.26); g.add(face);
    const poutre = new THREE.Mesh(new THREE.BoxGeometry(2 * demi, 0.5, 0.5), matCadre); poutre.position.set(0, H - 0.3, -0.1); g.add(poutre);
    g.position.set(s.x, s.y, s.z); g.rotation.y = Math.atan2(-s.lz, s.lx);   // face vers les pilotes qui arrivent
    scene.add(g);
    for (const cote of [-1, 1]) obstacles.push({ x: s.x + s.lx * cote * demi, z: s.z + s.lz * cote * demi, rayon: 0.5, niveau: niveauDe(s.y + 0.5) });
    portiques.push(g); occupes.push(c.i);
  }

  // --- 5. Mâts d'éclairage (seulement dehors, sur le circuit du haut) : de grands projecteurs le long de la piste
  if (style.projecteurs) {
    const mats = [], panneauxLum = [];
    for (let i = 20; i < NB; i += 55) {
      const s = piste[i];
      if (!normal(i) || dansVille(s.x, s.z)) continue;
      for (const cote of [1, -1]) {
        const lat = cote * (s.w + 9), x = s.x + s.lx * lat, z = s.z + s.lz * lat;
        const info = trouverPiste(x, s.y, z);
        if (info && info.dist < info.w + 5) continue;     // trop près d'une autre partie du circuit
        const y = hauteurTerrain(x, z), rot = Math.atan2(-s.lx * cote, -s.lz * cote);   // les projecteurs regardent la piste
        mats.push(new THREE.CylinderGeometry(0.22, 0.38, 17, 8).translate(x, y + 8.5, z));
        mats.push(new THREE.BoxGeometry(3.4, 1.9, 0.35).rotateX(0.35).rotateY(rot).translate(x, y + 17.4, z));   // penché vers le sol
        panneauxLum.push(new THREE.PlaneGeometry(3.1, 1.6).rotateX(0.35).rotateY(rot)                       // la face qui éclaire, côté piste
          .translate(x + Math.sin(rot) * 0.19, y + 17.4, z + Math.cos(rot) * 0.19));
        break;                                          // un seul mât à cet endroit
      }
    }
    if (mats.length) {
      scene.add(new THREE.Mesh(fusionnerFormes(mats), new THREE.MeshStandardMaterial({ color: '#8b9099', roughness: 0.4, metalness: 0.8 })));
      scene.add(new THREE.Mesh(fusionnerFormes(panneauxLum), new THREE.MeshBasicMaterial({ color: '#fff6dc', side: THREE.DoubleSide })));
    }
  }

  const objets = scene.children.slice(debut);
  habillage.push({ circuit, objets, portiques, ecran });
  return objets;
}

// Nettoyage : un bâtiment qui empiète sur la piste (après l'élargissement, ou mal placé) est retiré du décor
{
  activerCircuit(CIRCUIT_HAUT);
  const v = new THREE.Vector3(), retires = new Set();
  for (const m of mursCamera.slice()) {
    if (!m.geometry || m.geometry.type !== 'BoxGeometry' || m.parent !== scene) continue;   // (les murs des passages couverts suivent déjà la piste)
    m.updateMatrixWorld(true); m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if (b.max.x - b.min.x < 8 || b.max.z - b.min.z < 8 || b.max.x - b.min.x > 150) continue;   // seulement les bâtiments
    for (let i = 0; i < NB && !retires.has(m); i += 2) {
      const s = piste[i];
      for (const lat of [-s.w + 0.3, 0, s.w - 0.3]) {
        v.set(s.x + s.lx * lat, solPiste(s, lat) + 1.2, s.z + s.lz * lat);
        if (b.containsPoint(v)) { retires.add(m); break; }
      }
    }
  }
  for (const m of retires) { scene.remove(m); mursCamera.splice(mursCamera.indexOf(m), 1); }
}

// Le circuit du haut : style « Grand Prix » (panneaux bleus, écrans blancs et jaunes, projecteurs)
const objetsHabillageHaut = habiller(CIRCUIT_HAUT, {
  gomme: 0.2, traces: 0.32, fondPanneau: '#1f5fd6', encrePanneau: '#ffffff', cadrePanneau: '#ffffff',
  cadre: '#2b3038', cadreLumiere: '#000000', encre1: '#ffffff', encre2: '#ffd23f', projecteurs: true,
});
// Le TRIP : style néon (panneaux sombres et roses, écrans cyan et roses)
const objetsHabillageTrip = habiller(CIRCUIT_TRIP, {
  gomme: 0.3, traces: 0.4, fondPanneau: '#120a20', encrePanneau: NEON.rose, cadrePanneau: NEON.cyan,
  cadre: '#1a1228', cadreLumiere: NEON.violet, encre1: NEON.cyan, encre2: NEON.rose, eviter: [[-15, 207]],
});
activerCircuit(CIRCUIT_HAUT);
objetsHorsTrip.push(...objetsHabillageHaut);           // on les range avec le reste de leur étage (cachés quand on est à l'autre)
objetsTrip.push(...objetsHabillageTrip);

// Les écrans affichent la course en direct (position, tour, temps), ou le nom du circuit et ton record
let prochainEcran = 0;
animations.push(() => {
  const t = performance.now();
  if (t < prochainEcran) return;
  prochainEcran = t + 500;
  const h = habillage.find(e => e.circuit === circuitActif);
  if (!h || !h.portiques.some(g => g.position.distanceToSquared(camera.position) < 320 * 320)) return;
  if (depart.etat === 'course' && enVoiture) h.ecran.dessiner(`P${positionJoueur()} / ${bots.length + 1}`, `TOUR ${depart.tour}/${NB_TOURS} · ${formatTemps(depart.tempsTour)}`);
  else if (depart.etat === 'arrivee') h.ecran.dessiner('ARRIVÉE !', `P${positionJoueur()} · ${formatTemps(depart.chrono)}`);
  else {
    const rec = enVoiture ? records[cleRecord(voitureActive.nom)] : null;
    h.ecran.dessiner(circuitActif.id === 'trip' ? 'TRIP' : "MAN'SCAVE GP", rec ? `RECORD ${voitureActive.specs.nom} · ${formatTemps(rec)}` : 'PRENDS LE DÉPART !');
  }
});
