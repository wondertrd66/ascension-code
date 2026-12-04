/* L'Ascension — appli de Léo. Tout tient dans ce fichier : état, écrans, audio, répétition espacée.
   Méthode : docs/methode-apprentissage.md. Règles : CLAUDE.md. */
"use strict";

// ---------- Données fixes ----------
const CAMPS = [
  { id: "camp1", num: 1, titre: "Mécanique et équipements", guide: "Rivet", poids: 4 },
  { id: "camp2", num: 2, titre: "Prendre et quitter son véhicule", guide: "Rivet", poids: 3 },
  { id: "camp3", num: 3, titre: "Sécurité des passagers", guide: "Rivet", poids: 3 },
  { id: "camp4", num: 4, titre: "La route", guide: "Pivot", poids: 4 },
  { id: "camp5", num: 5, titre: "Les autres usagers", guide: "Pivot", poids: 5 },
  { id: "camp6", num: 6, titre: "La circulation", guide: "Pivot", poids: 4 },
  { id: "camp7", num: 7, titre: "Le conducteur", guide: "Nova", poids: 10 },
  { id: "camp8", num: 8, titre: "L'environnement", guide: "Nova", poids: 3 },
  { id: "camp9", num: 9, titre: "Les premiers secours", guide: "Doc", poids: 1 },
  { id: "camp10", num: 10, titre: "Permis et papiers", guide: "Doc", poids: 3 },
];
const INTERVALLES = [1, 3, 7, 14, 30]; // jours avant la prochaine révision, boîte 1 à 5
const COULEURS = { orange: "#C2541E", vert: "#1C6E62", bleu: "#2F5D9E", violet: "#5B3E8F", noir: "#1B2838" };
const STYLES = { casquette: "Casquette", capuche: "Capuche", masque: "Masque de plongée", casque: "Casque audio" };
const XP_MISSION = 50, XP_BONNE = 5, XP_DEFI = 20, XP_PAR_NIVEAU = 300;

// ---------- État (enregistré sur le téléphone) ----------
const CLE = "ascension-etat-v1";
const ETAT_VIDE = {
  profil: null,
  reglages: { texte: 2, fond: "creme", vitesse: 0.9, auto: true },
  xp: 0, serie: 0, derniereDate: null, jokerSemaine: null,
  missions: {}, cartes: {}, camps: {},
};
let etat = charger();
function charger() {
  try { const s = localStorage.getItem(CLE); if (s) return Object.assign(structuredClone(ETAT_VIDE), JSON.parse(s)); } catch (e) {}
  return structuredClone(ETAT_VIDE);
}
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) {} }

// ---------- Outils ----------
const $app = () => document.getElementById("app");
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const aujourdhui = () => dateIso(new Date());
function dateIso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function plusJours(n) { const d = new Date(); d.setDate(d.getDate() + n); return dateIso(d); }
function ecartJours(a, b) { return Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 86400000); }
function semaine(iso) { const d = new Date(iso + "T12:00"); const j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + "-" + Math.ceil(((d - j) / 86400000 + j.getDay() + 1) / 7); }
const melanger = (t) => t.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const hasard = (t) => t[Math.floor(Math.random() * t.length)];
const niveau = () => 1 + Math.floor(etat.xp / XP_PAR_NIVEAU);

let CONTENU = {}; // camp -> contenu JSON
function toutesQuestions(campId) {
  const c = CONTENU[campId]; if (!c) return [];
  return c.missions.flatMap((m) => m.questions.map((q) => Object.assign({ mission: m.id, camp: campId }, q)));
}
function question(id) { for (const c in CONTENU) for (const q of toutesQuestions(c)) if (q.id === id) return q; return null; }

// ---------- Réglages appliqués ----------
function appliquerReglages() {
  const b = document.body;
  b.classList.remove("texte-1", "texte-3", "fond-bleu", "fond-sombre");
  if (etat.reglages.texte !== 2) b.classList.add("texte-" + etat.reglages.texte);
  if (etat.reglages.fond !== "creme") b.classList.add("fond-" + etat.reglages.fond);
}

// ---------- Audio (voix Orus enregistrée, voix de l'iPhone en secours) ----------
const lecteur = new Audio();
let fileAudio = [];
let elementLu = null;
function jouer(ids, texteSecours, element) {
  arreterAudio();
  fileAudio = (Array.isArray(ids) ? ids : [ids]).slice();
  elementLu = element || null;
  suivant(texteSecours);
}
function suivant(texteSecours) {
  const id = fileAudio.shift();
  if (!id) { finLecture(); return; }
  if (elementLu) elementLu.classList.add("en-lecture");
  lecteur.src = "audio/" + id.campDossier + "/" + id.fichier + ".mp3";
  lecteur.playbackRate = etat.reglages.vitesse;
  lecteur.onended = () => suivant(texteSecours);
  lecteur.onerror = () => { if (texteSecours && fileAudio.length === 0) parlerSecours(texteSecours); else suivant(texteSecours); };
  lecteur.play().catch(() => {});
}
function finLecture() { if (elementLu) elementLu.classList.remove("en-lecture"); }
function arreterAudio() {
  lecteur.onended = null; lecteur.onerror = null; lecteur.pause();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  fileAudio = []; finLecture();
}
function parlerSecours(texte) {
  if (!("speechSynthesis" in window)) return finLecture();
  const p = new SpeechSynthesisUtterance(texte);
  p.lang = "fr-FR"; p.rate = etat.reglages.vitesse;
  const v = speechSynthesis.getVoices().filter((x) => x.lang && x.lang.startsWith("fr"));
  p.voice = v.find((x) => x.name.startsWith("Daniel")) || v[0] || null;
  p.onend = finLecture;
  speechSynthesis.speak(p);
}
const clip = (campId, fichier) => ({ campDossier: campId, fichier });

// ---------- Progression : série « Kaizen », XP, répétition espacée ----------
function activiteDuJour() {
  const j = aujourdhui();
  if (etat.derniereDate === j) return;
  const ecart = etat.derniereDate ? ecartJours(etat.derniereDate, j) : 99;
  if (ecart === 1) etat.serie += 1;
  else if (ecart === 2 && etat.jokerSemaine !== semaine(j)) { etat.serie += 1; etat.jokerSemaine = semaine(j); }
  else etat.serie = 1;
  etat.derniereDate = j;
}
function serieAffichee() {
  if (!etat.derniereDate) return 0;
  const ecart = ecartJours(etat.derniereDate, aujourdhui());
  return ecart <= 1 || (ecart === 2 && etat.jokerSemaine !== semaine(aujourdhui())) ? etat.serie : 0;
}
function noterCarte(qid, juste) {
  const c = etat.cartes[qid] || { boite: 0, vues: 0, justes: 0 };
  c.vues += 1;
  if (juste) { c.justes += 1; c.boite = Math.min(5, Math.max(1, c.boite) + 1); }
  else c.boite = 1;
  c.due = plusJours(INTERVALLES[c.boite - 1]);
  etat.cartes[qid] = c;
}
function cartesDues(max, exclureMission) {
  const j = aujourdhui();
  return Object.entries(etat.cartes)
    .filter(([id, c]) => c.due <= j && question(id) && question(id).mission !== exclureMission)
    .sort((a, b) => a[1].boite - b[1].boite || (a[1].due < b[1].due ? -1 : 1))
    .slice(0, max).map(([id]) => question(id));
}
function maitrise(campId) {
  const qs = toutesQuestions(campId);
  if (!qs.length) return 0;
  return qs.filter((q) => (etat.cartes[q.id] || {}).boite >= 3).length / qs.length;
}
function note(campId) {
  const qs = toutesQuestions(campId).filter((q) => etat.cartes[q.id]);
  if (!qs.length) return null;
  return Math.round(qs.reduce((s, q) => s + etat.cartes[q.id].boite, 0) / (toutesQuestions(campId).length * 5) * 99);
}
function pretExamen() { return Math.round(CAMPS.reduce((s, c) => s + maitrise(c.id) * c.poids, 0) / 40 * 100); }

// ---------- Avatar ----------
function avatarSvg(style, taille) {
  const t = taille || 34;
  const extra = {
    casquette: '<path d="M7.5 8.5c0-3 2-4.5 4.5-4.5s4.5 1.5 4.5 4.5h3"/>',
    capuche: '<path d="M6 14c0-5.5 2.5-9 6-9s6 3.5 6 9"/>',
    masque: '<rect x="8" y="7.5" width="8" height="3" rx="1.5"/>',
    casque: '<path d="M6.5 10a5.5 5.5 0 0 1 11 0"/><rect x="5.5" y="9.5" width="2" height="3.5" rx="1"/><rect x="16.5" y="9.5" width="2" height="3.5" rx="1"/>',
  }[style] || "";
  return `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="10" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>${extra}</svg>`;
}
function avatar(taille) {
  const p = etat.profil;
  const px = taille || 56;
  return `<div class="avatar" style="background:${COULEURS[p.couleur]};width:${px}px;min-width:${px}px;height:${px}px">${avatarSvg(p.style, Math.round(px * 0.6))}</div>`;
}
const ICONE_SON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>';
const ICONE_FERMER = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// ---------- Rendu ----------
let ecran = { nom: "accueil" };
function aller(nouveau) {
  arreterAudio();
  ecran = nouveau;
  rendre();
  window.scrollTo(0, 0);
}
function rendre() {
  appliquerReglages();
  const vues = { accueil: vueAccueil, creation: vueCreation, montagne: vueMontagne, mission: vueMission, fin: vueFin, campValide: vueCampValide, fiche: vueFiche, reglages: vueReglages };
  $app().innerHTML = (vues[ecran.nom] || vueAccueil)();
  brancher();
}
function brancher() {
  $app().querySelectorAll("[data-action]").forEach((el) => el.addEventListener("click", () => ACTIONS[el.dataset.action](el.dataset.val, el)));
  if (ecran.apresRendu) { const f = ecran.apresRendu; ecran.apresRendu = null; f(); }
}
function navigation(actif) {
  const b = (nom, txt, svg) => `<button type="button" data-action="nav" data-val="${nom}" class="${actif === nom ? "actif" : ""}" aria-current="${actif === nom ? "page" : "false"}">${svg}${txt}</button>`;
  return `<nav class="bas" aria-label="Navigation">
    ${b("montagne", "Montagne", '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 20 L10 7 L14 13 L16 10 L21 20 Z"/></svg>')}
    ${b("fiche", "Fiche joueur", '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/></svg>')}
    ${b("reglages", "Réglages", '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>')}
  </nav>`;
}

// Accueil : création du joueur au premier lancement, sinon la montagne.
function vueAccueil() { ecran = etat.profil ? { nom: "montagne" } : { nom: "creation", couleur: "orange", style: "casquette" }; return ecran.nom === "montagne" ? vueMontagne() : vueCreation(); }

function vueCreation() {
  const e = ecran;
  return `<div class="apparait" style="display:flex;flex-direction:column;gap:18px">
    <div><p class="etiquette">AVANT L'ASCENSION</p><h1>Crée ton joueur</h1></div>
    <div class="ligne" style="justify-content:center">${`<div class="avatar" style="background:${COULEURS[e.couleur]};width:130px;height:130px;border-radius:36px">${avatarSvg(e.style, 84)}</div>`}</div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <label for="pseudo">Ton pseudo</label>
      <input id="pseudo" type="text" maxlength="20" autocomplete="off" placeholder="Ton nom de joueur" value="${esc(e.pseudo || "")}">
      <p class="discret">Un vrai nom ou un surnom, comme tu veux. Tu peux le dicter avec le micro du clavier.</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <p style="font-weight:700">Couleur</p>
      <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px">
        ${Object.entries(COULEURS).map(([n, c]) => `<button type="button" class="pastille ${e.couleur === n ? "choisi" : ""}" style="background:${c}" aria-label="${n}" aria-pressed="${e.couleur === n}" data-action="couleur" data-val="${n}"></button>`).join("")}
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <p style="font-weight:700">Style</p>
      <div class="grille2">
        ${Object.entries(STYLES).map(([n, t]) => `<button type="button" class="${e.style === n ? "" : "secondaire"} petit" aria-pressed="${e.style === n}" data-action="style" data-val="${n}">${t}</button>`).join("")}
      </div>
      <p class="discret">D'autres tenues se débloquent en montant.</p>
    </div>
    <button type="button" class="principal" data-action="creerJoueur">C'est mon joueur</button>
  </div>`;
}

function vueMontagne() {
  const p = etat.profil;
  const xpNiv = etat.xp % XP_PAR_NIVEAU;
  const prochaine = prochaineMission("camp1");
  const dues = cartesDues(5).length;
  const camp1Fini = CONTENU.camp1 && CONTENU.camp1.missions.every((m) => etat.missions[m.id]);
  const lignesCamps = CAMPS.map((c) => {
    const valide = etat.camps[c.id] && etat.camps[c.id].valide;
    const ouvert = c.id === "camp1" || (CAMPS[c.num - 2] && etat.camps[CAMPS[c.num - 2].id] && etat.camps[CAMPS[c.num - 2].id].valide && CONTENU[c.id]);
    const cls = valide ? "valide" : ouvert ? "ouvert" : "ferme";
    const detail = valide ? "Validé" : ouvert ? (c.id === "camp1" ? `${CONTENU.camp1.missions.filter((m) => etat.missions[m.id]).length} / ${CONTENU.camp1.missions.length} missions` : "Ouvert") : "Bientôt";
    return `<div class="camp ${cls}"><span class="num">${c.num}</span><div class="pousse"><div style="font-weight:700">${esc(c.titre)}</div><div class="discret">${detail}</div></div></div>`;
  }).reverse().join("");
  return `<div class="entete apparait">
      <div class="ligne">${avatar()}<div class="pousse"><div style="font-size:1.05em;font-weight:700">${esc(p.pseudo)}</div><div style="font-size:0.8em;color:#E6E9EE">Niveau ${niveau()}</div></div>
        <div style="background:#22344F;border-radius:12px;padding:8px 12px;text-align:center"><div style="font-weight:700;color:#F2B544">${serieAffichee()} j</div><div style="font-size:0.65em">Kaizen</div></div></div>
      <div><div class="ligne" style="justify-content:space-between;font-size:0.75em;color:#E6E9EE"><span>Expérience</span><span>${xpNiv} / ${XP_PAR_NIVEAU} XP</span></div>
      <div class="barre"><span style="width:${Math.round(xpNiv / XP_PAR_NIVEAU * 100)}%"></span></div></div>
    </div>
    ${prochaine ? `<div class="carte"><p class="discret">Prochaine mission · avec Rivet</p><h2>${esc(prochaine.id)} · ${esc(prochaine.titre)}</h2>
      <button type="button" class="principal" data-action="lancerMission" data-val="${prochaine.id}">C'est parti · 5 min</button></div>`
      : camp1Fini && !(etat.camps.camp1 && etat.camps.camp1.valide) ? `<div class="carte"><p class="discret">Toutes les missions du camp 1 sont faites</p><h2>Défi du camp 1</h2><p>8 questions. Montre ce que tu as appris.</p>
      <button type="button" class="principal" data-action="lancerDefiCamp" data-val="camp1">Lancer le défi</button></div>`
      : `<div class="carte"><h2>Camp 1 validé</h2><p>Les prochains camps arrivent bientôt. En attendant, garde le rythme avec le défi du jour.</p></div>`}
    ${dues ? `<div class="carte"><div class="ligne"><div class="pousse"><h2>Défi du jour</h2><p class="discret">${dues} question${dues > 1 ? "s" : ""} à revoir · 1 à 2 min</p></div>
      <button type="button" data-action="lancerRevision">Go</button></div></div>` : ""}
    <div style="display:flex;flex-direction:column;gap:8px"><p class="etiquette">L'ASCENSION · LE SOMMET, C'EST L'EXAMEN</p>${lignesCamps}</div>
    ${CONTENU.camp1 && Object.keys(etat.missions).length ? `<div class="carte"><p class="etiquette">MISSIONS DU CAMP 1</p>${CONTENU.camp1.missions.map((m) => `<button type="button" class="secondaire petit" data-action="lancerMission" data-val="${m.id}">${etat.missions[m.id] ? "✓ " : ""}${esc(m.id)} · ${esc(m.titre)}</button>`).join("")}</div>` : ""}
    ${navigation("montagne")}`;
}
function prochaineMission(campId) { const c = CONTENU[campId]; return c ? c.missions.find((m) => !etat.missions[m.id]) : null; }

// --- Mission / défi : une suite d'étapes ---
function etapesMission(m, campId) {
  const e = [];
  cartesDues(2, m.id).forEach((q) => e.push({ type: "question", q, revision: true }));
  e.push({ type: "texte", titre: m.titre, texte: m.accroche, audio: m.id + "-accroche", guide: true });
  m.decouverte.forEach((d, i) => e.push({ type: "texte", titre: m.titre, texte: d.texte, dire: d.dire, image: d.image, audio: m.id + "-d" + (i + 1) }));
  e.push({ type: "texte", titre: "Le truc à retenir", texte: m.memo.texte, dire: m.memo.dire, image: m.memo.image, audio: m.id + "-memo", memo: true });
  m.questions.forEach((q) => e.push({ type: "question", q: Object.assign({ mission: m.id, camp: campId }, q) }));
  return e;
}
function demarrer(sorte, id, etapes, campId) {
  aller({ nom: "mission", sorte, id, campId, etapes, i: 0, phase: null, justes: 0, total: etapes.filter((x) => x.type === "question").length, apresRendu: lireEtape });
}
function lireEtape() {
  if (!etat.reglages.auto) return;
  const e = ecran.etapes[ecran.i];
  const zone = document.getElementById("zone-lue");
  if (e.type === "texte") jouer(clip(ecran.campId, e.audio), e.dire || e.texte, zone);
  else if (!ecran.phase) jouer(clip(e.q.camp, e.q.id + "-question"), texteQuestion(e.q), zone);
}
function texteQuestion(q) { return q.question + " " + q.choix.map((c, i) => "ABCD"[i] + " : " + c + ".").join(" "); }

function vueMission() {
  const e = ecran.etapes[ecran.i];
  const n = ecran.etapes.length;
  const barres = ecran.etapes.map((_, k) => `<span class="${k < ecran.i ? "fait" : k === ecran.i ? "encours" : ""}"></span>`).join("");
  const haut = `<div class="ligne"><button type="button" class="icone-btn" aria-label="Quitter (ta progression est gardée)" data-action="quitter">${ICONE_FERMER}</button>
    <div class="progres" style="grid-template-columns:repeat(${n},minmax(0,1fr))" role="img" aria-label="Étape ${ecran.i + 1} sur ${n}">${barres}</div></div>`;
  if (e.type === "texte") {
    return `${haut}<div class="apparait" style="display:flex;flex-direction:column;gap:16px">
      <p class="discret">${e.memo ? "Le truc à retenir" : "Rivet · " + esc(e.titre)}</p>
      ${e.image ? `<div class="illustration" role="img" aria-label="${esc(e.image)}">Illustration : ${esc(e.image)}</div>` : ""}
      <p id="zone-lue" class="texte-mission"${e.memo ? ' style="font-weight:700"' : ""}>${esc(e.texte)}</p>
    </div><div class="pousse"></div>
    <div class="ligne"><button type="button" class="secondaire pousse" data-action="reecouter">${ICONE_SON}Réécouter</button></div>
    <button type="button" data-action="etapeSuivante">${ecran.i === n - 1 ? "Terminer" : "Suivant"}</button>`;
  }
  // Question
  const q = e.q, ph = ecran.phase;
  const boutons = q.choix.map((c, k) => {
    let cls = "choix", etiquette = "";
    if (ph === "correction") { if (k === q.bonne) { cls += " bonne"; etiquette = "La bonne"; } else if (k === ecran.reponse) { cls += " donnee"; etiquette = "Ton choix"; } }
    else if (ph === "certitude" && k === ecran.reponse) cls += " choisi";
    const act = ph ? "" : `data-action="repondre" data-val="${k}"`;
    return `<button type="button" class="${cls}" ${act} ${ph ? 'aria-disabled="true"' : ""}><span class="lettre">${"ABCD"[k]}</span><span class="pousse">${esc(c)}</span>${etiquette ? `<span class="discret">${etiquette}</span>` : ""}</button>`;
  }).join("");
  let bas = "";
  if (ph === "certitude") bas = `<p style="font-weight:700">Tu es sûr de ta réponse ?</p><div class="grille2"><button type="button" data-action="certitude" data-val="sur">Sûr</button><button type="button" class="secondaire" data-action="certitude" data-val="pas-sur">Pas sûr</button></div>`;
  if (ph === "correction") {
    const juste = ecran.reponse === q.bonne;
    bas = `<div class="carte" id="zone-correction"><h2>${juste ? esc(ecran.motBravo) : "Pas tout à fait"}</h2><p>${esc(q.correction)}</p>
      ${!juste && ecran.sur ? `<p class="discret">Tu étais sûr : c'est le meilleur moment pour corriger, ça va bien rester.</p>` : ""}
      ${!juste ? `<p class="discret">Cette question reviendra demain.</p>` : ""}</div>
      <div class="ligne"><button type="button" class="secondaire pousse" data-action="reecouterCorrection">${ICONE_SON}Écouter</button></div>
      <button type="button" data-action="etapeSuivante">${ecran.i === n - 1 ? "Terminer" : "Suivant"}</button>`;
  }
  return `${haut}<div class="apparait" style="display:flex;flex-direction:column;gap:14px">
    <p class="discret">${e.revision ? "Révision" : ecran.sorte === "mission" ? "Question" : "Défi"}</p>
    <div class="ligne" style="align-items:flex-start"><h1 id="zone-lue" class="pousse texte-mission">${esc(q.question)}</h1>
      <button type="button" class="icone-btn" aria-label="Écouter la question" data-action="ecouterQuestion">${ICONE_SON}</button></div>
    ${boutons}</div><div class="pousse"></div>${bas}
    ${!ph ? `<p class="discret" style="text-align:center">Prends ton temps. Pas de chrono.</p>` : ""}`;
}

function vueFin() {
  const f = ecran;
  const camp = CONTENU.camp1;
  const faites = camp.missions.filter((m) => etat.missions[m.id]).length;
  return `<div class="ecran-sombre apparait">
    <h1>${esc(f.titre)}</h1><p style="color:#E6E9EE">${esc(f.sousTitre)}</p>
    <div class="grille2"><div class="stat"><div class="gros">+${f.xp} XP</div><div>gagnés</div></div>
    <div class="stat"><div class="gros">${serieAffichee()} j</div><div>Kaizen</div></div></div>
    ${f.total ? `<div class="stat">${f.justes} bonne${f.justes > 1 ? "s" : ""} réponse${f.justes > 1 ? "s" : ""} sur ${f.total}. Les autres reviendront au bon moment.</div>` : ""}
    <div class="stat" style="text-align:left">Camp 1 : ${faites} / ${camp.missions.length} missions
      <div class="barre" style="margin-top:8px"><span style="width:${Math.round(faites / camp.missions.length * 100)}%"></span></div></div>
  </div><div class="pousse"></div>
  <button type="button" class="secondaire" data-action="nav" data-val="montagne">Stop pour aujourd'hui</button>
  ${prochaineMission("camp1") ? `<button type="button" class="principal" data-action="lancerMission" data-val="${prochaineMission("camp1").id}">Encore une mission · 5 min</button>` : ""}`;
}

function vueCampValide() {
  return `<div class="ecran-sombre apparait">
    <p style="color:#F2B544;font-weight:700;letter-spacing:0.06em">PALIER ATTEINT</p>
    <h1>Camp 1 validé</h1><p style="color:#E6E9EE">Mécanique · défi réussi ${ecran.justes} / ${ecran.total}</p>
    <div class="grille2"><div class="stat"><div class="gros">Mécano</div><div>badge gagné</div></div><div class="stat"><div class="gros">+${XP_DEFI + ecran.justes * XP_BONNE}</div><div>XP</div></div></div>
  </div><div class="pousse"></div><button type="button" data-action="nav" data-val="montagne">Retour à la montagne</button>`;
}

function vueFiche() {
  const p = etat.profil;
  const notes = CAMPS.map((c) => ({ c, n: note(c.id) }));
  const connues = notes.filter((x) => x.n !== null);
  const globale = connues.length ? Math.round(connues.reduce((s, x) => s + x.n, 0) / connues.length) : 0;
  const pret = pretExamen();
  return `<div class="entete apparait"><div class="ligne">
      <div style="text-align:center;min-width:64px"><div style="font-size:1.8em;font-weight:700;color:#F2B544;line-height:1">${globale}</div><div style="font-size:0.6em;letter-spacing:0.06em">GLOBAL</div></div>
      ${avatar(64)}<div><div style="font-weight:700">${esc(p.pseudo)}</div><div style="font-size:0.75em;color:#E6E9EE">Niveau ${niveau()} · ${Object.values(etat.camps).filter((x) => x.valide).length} badge(s)</div></div></div></div>
    <div class="carte"><div class="ligne" style="justify-content:space-between"><h2>Prêt pour l'examen</h2><strong>${pret} %</strong></div>
      <div class="barre claire"><span style="width:${pret}%"></span></div><p class="discret">Examens blancs débloqués à 70 %.</p></div>
    <div class="carte"><p class="etiquette">TES NOTES PAR THÈME</p>
      ${notes.map(({ c, n }) => `<div class="ligne"><span class="pousse" style="font-size:0.85em;${n === null ? "color:var(--doux)" : "font-weight:600"}">${esc(c.titre)}</span>
        <div class="barre claire" style="width:90px"><span style="width:${n || 0}%;background:var(--vert)"></span></div><strong style="width:32px;text-align:right">${n === null ? "—" : n}</strong></div>`).join("")}
    </div>${navigation("fiche")}`;
}

function vueReglages() {
  const r = etat.reglages;
  const opt = (action, val, actuel, txt, style) => `<button type="button" class="${String(val) === String(actuel) ? "" : "secondaire"} petit" aria-pressed="${String(val) === String(actuel)}" data-action="${action}" data-val="${val}" ${style ? `style="${style}"` : ""}>${txt}</button>`;
  return `<h1 class="apparait">Réglages de confort</h1>
    <div class="carte"><h2>Taille du texte</h2><div class="grille3">${opt("texte", 1, r.texte, "Aa", "font-size:17px")}${opt("texte", 2, r.texte, "Aa", "font-size:21px")}${opt("texte", 3, r.texte, "Aa", "font-size:25px")}</div></div>
    <div class="carte"><h2>Couleur du fond</h2><div class="grille3">${opt("fond", "creme", r.fond, "Crème")}${opt("fond", "bleu", r.fond, "Bleu")}${opt("fond", "sombre", r.fond, "Sombre")}</div></div>
    <div class="carte"><h2>Vitesse de la voix</h2><div class="grille3">${opt("vitesse", 0.8, r.vitesse, "Lente")}${opt("vitesse", 0.9, r.vitesse, "Normale")}${opt("vitesse", 1.1, r.vitesse, "Rapide")}</div>
      <button type="button" class="secondaire petit" data-action="essaiVoix">${ICONE_SON}Écouter un essai</button></div>
    <div class="carte"><h2>Lecture automatique</h2><p class="discret">La voix lit chaque écran dès qu'il s'affiche.</p><div class="grille2">${opt("auto", "oui", r.auto ? "oui" : "non", "Oui")}${opt("auto", "non", r.auto ? "oui" : "non", "Non")}</div></div>
    <div class="carte"><h2>Ton joueur</h2><button type="button" class="secondaire petit" data-action="modifierJoueur">Changer pseudo ou avatar</button></div>
    ${navigation("reglages")}`;
}

// ---------- Actions ----------
const ACTIONS = {
  nav: (v) => aller({ nom: v }),
  couleur: (v) => { ecran.pseudo = (document.getElementById("pseudo") || {}).value; ecran.couleur = v; rendre(); },
  style: (v) => { ecran.pseudo = (document.getElementById("pseudo") || {}).value; ecran.style = v; rendre(); },
  creerJoueur: () => {
    const pseudo = (document.getElementById("pseudo").value || "").trim();
    if (!pseudo) { document.getElementById("pseudo").focus(); return; }
    etat.profil = { pseudo, couleur: ecran.couleur, style: ecran.style };
    sauver(); aller({ nom: "montagne" });
  },
  modifierJoueur: () => aller({ nom: "creation", pseudo: etat.profil.pseudo, couleur: etat.profil.couleur, style: etat.profil.style }),
  lancerMission: (id) => { const m = CONTENU.camp1.missions.find((x) => x.id === id); demarrer("mission", id, etapesMission(m, "camp1"), "camp1"); },
  lancerRevision: () => demarrer("revision", "revision", cartesDues(5).map((q) => ({ type: "question", q, revision: true })), "camp1"),
  lancerDefiCamp: (campId) => demarrer("defi", campId, melanger(toutesQuestions(campId)).slice(0, 8).map((q) => ({ type: "question", q })), campId),
  quitter: () => aller({ nom: "montagne" }),
  reecouter: () => { const e = ecran.etapes[ecran.i]; jouer(clip(ecran.campId, e.audio), e.dire || e.texte, document.getElementById("zone-lue")); },
  ecouterQuestion: () => { const q = ecran.etapes[ecran.i].q; jouer(clip(q.camp, q.id + "-question"), texteQuestion(q), document.getElementById("zone-lue")); },
  repondre: (k) => { arreterAudio(); ecran.reponse = Number(k); ecran.phase = "certitude"; rendre(); },
  certitude: (v) => {
    const q = ecran.etapes[ecran.i].q;
    const juste = ecran.reponse === q.bonne;
    ecran.sur = v === "sur"; ecran.phase = "correction";
    if (juste) { ecran.justes += 1; etat.xp += XP_BONNE; }
    noterCarte(q.id, juste); sauver();
    const phrases = CONTENU[q.camp].phrases;
    const k = juste ? Math.floor(Math.random() * phrases.bonne_reponse.length) : Math.floor(Math.random() * phrases.pas_tout_a_fait.length);
    ecran.motBravo = juste ? phrases.bonne_reponse[k].replace(/\.$/, "") : "";
    ecran.clipsCorrection = [clip(q.camp, (juste ? "bonne-" : "pas-tout-a-fait-") + (k + 1)), clip(q.camp, q.id + "-correction")];
    rendre();
    jouer(ecran.clipsCorrection, q.correction, document.getElementById("zone-correction"));
  },
  reecouterCorrection: () => { const q = ecran.etapes[ecran.i].q; jouer(ecran.clipsCorrection, q.correction, document.getElementById("zone-correction")); },
  etapeSuivante: () => {
    arreterAudio();
    if (ecran.i < ecran.etapes.length - 1) { ecran.i += 1; ecran.phase = null; ecran.reponse = null; rendre(); window.scrollTo(0, 0); lireEtape(); return; }
    terminer();
  },
  texte: (v) => { etat.reglages.texte = Number(v); sauver(); rendre(); },
  fond: (v) => { etat.reglages.fond = v; sauver(); rendre(); },
  vitesse: (v) => { etat.reglages.vitesse = Number(v); sauver(); rendre(); },
  auto: (v) => { etat.reglages.auto = v === "oui"; sauver(); rendre(); },
  essaiVoix: () => jouer(clip("camp1", "camp1-intro"), CONTENU.camp1.intro),
};

function terminer() {
  activiteDuJour();
  const e = ecran;
  if (e.sorte === "mission") {
    etat.missions[e.id] = { date: aujourdhui() };
    etat.xp += XP_MISSION; sauver();
    const m = CONTENU.camp1.missions.find((x) => x.id === e.id);
    aller({ nom: "fin", titre: "Mission validée", sousTitre: m.id + " · " + m.titre, xp: XP_MISSION + e.justes * XP_BONNE, justes: e.justes, total: e.total });
    jouer(clip("camp1", "mission-validee"), "Mission validée.");
  } else if (e.sorte === "defi") {
    const reussi = e.justes >= Math.ceil(e.total * 0.75);
    if (reussi) {
      etat.camps[e.id] = { valide: true, score: e.justes, date: aujourdhui() };
      etat.xp += XP_DEFI; sauver();
      aller({ nom: "campValide", justes: e.justes, total: e.total });
      jouer(clip(e.id, "camp-valide"), "Camp un validé. Bien joué.");
      signalerCampValide(e.id, e.justes, e.total);
    } else {
      sauver();
      aller({ nom: "fin", titre: "Presque", sousTitre: "Défi du camp 1 : il faut 6 bonnes réponses sur 8. Tes erreurs reviennent en révision, puis tu retentes.", xp: e.justes * XP_BONNE, justes: e.justes, total: e.total });
    }
  } else {
    etat.xp += XP_DEFI; sauver();
    aller({ nom: "fin", titre: "Défi du jour réussi", sousTitre: "Révision terminée", xp: XP_DEFI + e.justes * XP_BONNE, justes: e.justes, total: e.total });
  }
}

// Branché plus tard sur l'espace parent (notification à chaque camp validé).
function signalerCampValide(campId, justes, total) {
  try { const l = JSON.parse(localStorage.getItem("ascension-a-envoyer") || "[]"); l.push({ campId, justes, total, date: new Date().toISOString() }); localStorage.setItem("ascension-a-envoyer", JSON.stringify(l)); } catch (e) {}
}

// ---------- Démarrage ----------
async function demarrage() {
  try {
    const r = await fetch("contenu/camp1.json");
    CONTENU.camp1 = await r.json();
  } catch (e) {
    $app().innerHTML = '<div class="carte"><h1>Connexion nécessaire</h1><p>Ouvre l\'appli une première fois avec internet pour charger les missions.</p></div>';
    return;
  }
  rendre();
  setTimeout(() => prechargerAudios("camp1"), 3000);
}

// Télécharge tous les audios du camp en arrière-plan pour qu'ils marchent hors connexion.
function prechargerAudios(campId) {
  const c = CONTENU[campId]; if (!c) return;
  const ids = [campId + "-intro", "mission-validee", "defi-intro", "camp-valide"];
  c.missions.forEach((m) => {
    ids.push(m.id + "-accroche", m.id + "-memo");
    m.decouverte.forEach((_, i) => ids.push(m.id + "-d" + (i + 1)));
    m.questions.forEach((q) => ids.push(q.id + "-question", q.id + "-correction"));
  });
  c.phrases.bonne_reponse.forEach((_, i) => ids.push("bonne-" + (i + 1)));
  c.phrases.pas_tout_a_fait.forEach((_, i) => ids.push("pas-tout-a-fait-" + (i + 1)));
  (async () => { for (const id of ids) { try { await fetch("audio/" + campId + "/" + id + ".mp3"); } catch (e) { return; } } })();
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
demarrage();
