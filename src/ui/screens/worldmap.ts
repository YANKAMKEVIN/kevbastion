import { isMissionUnlocked, totalStars } from '../../core/progression';
import { MISSIONS, type MissionDef } from '../../data/missions';
import { HEROES } from '../../data/units';
import { audio } from '../../audio/sfx';
import { assetUrl } from '../../render/assets';
import type { AppApi } from '../api';
import { h, stars } from '../dom';
import { ARMES, ecu } from '../habillage/ecu';
import { icon } from '../icons';

const OBJ: Record<MissionDef['objective']['type'], string> = {
  aneantir: 'Vaincre tous les ennemis',
  survivre: 'Survivre',
  proteger: 'Protéger le phare',
  atteindre: 'Atteindre le sommet',
  boss: 'Abattre le boss',
  detruire: 'Briser les noyaux',
};

export function worldMapScreen(root: HTMLElement, app: AppApi): void {
  const d = app.data;
  const firstOpen = [...MISSIONS].reverse().find((m) => isMissionUnlocked(d, m)) ?? (MISSIONS[0] as MissionDef);
  let current = MISSIONS.find((m) => m.id === app.selectedMission && isMissionUnlocked(d, m)) ?? firstOpen;
  const panel = h('aside', { class: 'mission-panel' });
  const map = h('div', { class: 'map-canvas' }, h('img', { class: 'map-img', src: assetUrl('ui/carte.webp'), alt: 'Carte de l’archipel de Verdaille' }));
  const markers: HTMLButtonElement[] = [];
  const renderPanel = () => {
    const m = current;
    app.selectedMission = m.id;
    const rec = d.missions[m.id];
    panel.innerHTML = '';
    panel.dataset.biome = m.biome;
    panel.append(
      // Bannière héraldique de la mission : le chef aux couleurs de l'île, son écu, son nom brodé.
      h(
        'div',
        { class: 'mp-chef' },
        h('div', { class: 'mp-ecu', html: ecu(m.biome, 46) }),
        h('div', { class: 'mp-titres' }, h('div', { class: 'mp-biome' }, `${ARMES[m.biome].nom} · Mission ${m.index}`), h('h2', { class: 'mp-name' }, m.name)),
      ),
      h('div', { class: 'mp-stars', html: stars(rec?.stars ?? 0) }),
      h('p', { class: 'mp-pitch' }, m.pitch),
      h(
        'ul',
        { class: 'mp-facts' },
        h('li', {}, h('b', {}, 'Objectif : '), OBJ[m.objective.type]),
        h('li', {}, h('b', {}, 'Escouade : '), `${m.squadSize} héros`),
        h('li', {}, h('b', {}, 'Étoiles : '), `victoire · aucun héros à terre · en ${m.parTurns} tours ou moins`),
        m.unlocks ? h('li', { class: 'mp-unlock' }, `Nouveau héros : ${HEROES[m.unlocks].name}`) : null,
      ),
      h(
        'div',
        { class: 'mp-btns' },
        h('button', { class: 'btn ghost', 'data-testid': 'escouade', onclick: () => (audio.play('clic'), app.go('camp')) }, 'Escouade'),
        h('button', { class: 'btn primary', 'data-testid': 'lancer', onclick: () => (audio.play('clic'), app.startMission(m)) }, 'Lancer la mission'),
      ),
    );
    markers.forEach((b) => b.classList.toggle('current', b.dataset.id === m.id));
  };
  for (const m of MISSIONS) {
    const open = isMissionUnlocked(d, m);
    const rec = d.missions[m.id];
    const b = h('button', {
      class: `marker ${open ? 'open' : 'locked'} ${rec?.completed ? 'done' : ''}`,
      style: `left:${m.marker.x}%;top:${m.marker.y}%`,
      'data-id': m.id,
      'data-testid': `mission-${m.id}`,
      disabled: !open,
      'aria-label': `Mission ${m.index} : ${m.name}`,
      onclick: () => {
        audio.play('select');
        current = m;
        renderPanel();
      },
    });
    b.innerHTML = `<span class="mk-num">${m.index}</span>${rec?.completed ? `<span class="mk-stars">${'★'.repeat(rec.stars)}</span>` : ''}`;
    markers.push(b);
    map.append(b);
  }
  const top = h(
    'header',
    { class: 'screen-top' },
    h('button', { class: 'btn-icon', 'aria-label': 'Retour', onclick: () => app.go('titre'), html: icon('annuler', 22) }),
    h('h1', {}, 'Archipel de Verdaille'),
    h('div', { class: 'wallet' }, h('span', { class: 'eclat' }, `◆ ${d.eclats}`), h('span', { class: 'star-total' }, `★ ${totalStars(d)}`)),
  );
  root.append(h('section', { class: 'screen map-screen' }, top, h('div', { class: 'map-layout' }, h('div', { class: 'map-wrap' }, map), panel)));
  renderPanel();
}
