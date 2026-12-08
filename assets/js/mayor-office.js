/* Town Hall plans are computed from the open town. Mutations go through the game's hiring and building controls. */
(function (root) {
  'use strict';

  const mapName = map => ({ home: 'Home Town', city: 'Job City', park: 'Squealtopia' })[map || 'home'];
  const siteKey = site => [site.map || 'home', site.x, site.y, site.type].join('/');
  const location = site => `${mapName(site.map)} (${site.x}, ${site.y})`;
  const quantity = (value, noun) => `${value.toLocaleString()} ${noun}${value === 1 ? '' : 's'}`;
  const capacityLabel = (need, amount) => quantity(amount, need.measure === 'housing_capacity' ? 'bed' : 'service unit');

  function publicWorks(need, buildings, host) {
    const types = host.definitions.find(def => def.key === need.key).types;
    const housing = need.measure === 'housing_capacity';
    const builds = types.map(type => {
      const def = host.catalog[type];
      return { kind: 'build', type, name: def.name, where: mapName(def.city ? 'city' : 'home'), cost: def.cost,
        gain: housing ? host.beds[0] : host.units({ type }), locked: host.lockLevel(type) };
    });
    let best = null;
    for (const site of buildings) {
      if (!types.includes(site.type) || (housing && site.map && site.map !== 'home')) continue;
      const level = host.level(site);
      if (level >= 3 || !host.canUpgrade(site)) continue;
      const cost = host.upgradeCost(site);
      if (best && best.cost <= cost) continue;
      const gain = housing ? host.beds[level] - host.beds[level - 1] : host.units({ lvl: level + 1 }) - host.units(site);
      best = { kind: 'upgrade', type: site.type, site, key: siteKey(site), level, name: host.siteName(site),
        where: location(site), cost, gain };
    }
    return best ? [...builds, best] : builds;
  }

  function mount(host) {
    const byId = id => document.getElementById(id);
    const horizon = byId('mayorHorizon'), service = byId('mayorService');
    const resident = byId('mayorApplicant'), workplace = byId('mayorWorkplace'), appoint = byId('mayorAppoint');
    let worksSignature = '', explicitService = false;
    let lastTown = null, pending = false;

    function choices(select, entries, placeholder) {
      const signature = JSON.stringify(entries);
      if (select.dataset.choices === signature) return;
      const old = select.value;
      select.replaceChildren(new Option(placeholder, ''), ...entries.map(([value, label]) => new Option(label, value)));
      select.value = entries.some(([value]) => String(value) === old) ? old : '';
      select.dataset.choices = signature;
    }

    function showProjects(need, projects, balance, writable) {
      const list = byId('mayorProjects');
      const signature = JSON.stringify([need.key, projects.map(({ site, ...quote }) => quote), balance, writable]);
      if (signature === worksSignature) return;
      worksSignature = signature;
      const focused = list.contains(document.activeElement) ? document.activeElement.dataset.project : null;
      list.replaceChildren(...projects.map(project => {
        const card = document.createElement('div'), title = document.createElement('strong');
        const effect = document.createElement('p'), budget = document.createElement('p'), action = document.createElement('button');
        const build = project.kind === 'build';
        card.className = 'mayor-project';
        title.textContent = (build ? 'Build ' : 'Upgrade ') + project.name;
        effect.textContent = `+${capacityLabel(need, project.gain)} · ${project.where}${build ? '' : ' · Level ' + project.level + ' → ' + (project.level + 1)}`;
        const after = balance - project.cost;
        budget.textContent = `${quantity(project.cost, 'coin')} · ${quantity(Math.abs(after), 'coin')} ${after < 0 ? 'short' : 'left'}`;
        effect.className = budget.className = 'small';
        action.className = 'mini'; action.type = 'button';
        action.dataset.project = build ? project.type : project.key;
        action.textContent = project.locked ? 'View level ' + project.locked : build ? 'Choose a site' : 'Fund upgrade';
        action.disabled = !writable || (!project.locked && after < 0);
        action.onclick = async () => {
          if (!host.writable() || pending || lastTown !== host.town()) return;
          if (build) {
            host.chooseSite(project.type);
            return;
          }
          const town = host.town();
          pending = true;
          try {
            const approved = await host.confirm(`Spend ${quantity(project.cost, 'coin')} to upgrade ${project.name} at ${project.where} and add ${capacityLabel(need, project.gain)}?`, 'Fund upgrade');
            if (!approved || !host.writable() || host.town() !== town) return;
            const site = project.site;
            if (!host.buildings().includes(site) || siteKey(site) !== project.key || host.level(site) !== project.level ||
                host.upgradeCost(site) !== project.cost || !host.canUpgrade(site)) {
              worksSignature = '';
              byId('mayorDecision').textContent = 'This project changed. Review the current estimate.';
            } else if (host.upgrade(site)) {
              byId('mayorDecision').textContent = `${host.siteName(site)} now provides ${capacityLabel(need, project.gain)} more for the town.`;
            }
          } finally {
            pending = false;
            host.refresh();
          }
        };
        card.append(title, effect, budget, action);
        return card;
      }));
      if (focused) [...list.querySelectorAll('button')].find(b => b.dataset.project === focused)?.focus({ preventScroll: true });
    }

    function syncAppoint() {
      appoint.disabled = !host.writable() || !resident.value || !workplace.value;
    }

    function render(summary, buildings, current) {
      if (lastTown !== host.town()) {
        lastTown = host.town(); explicitService = false; worksSignature = ''; horizon.value = '0';
        resident.value = ''; workplace.value = ''; byId('mayorDecision').textContent = ''; byId('mayorHireResult').textContent = '';
      }
      const growth = Number(horizon.value);
      const plan = growth ? host.evaluate(summary.population + growth, buildings, summary.housingCapacity) : current;
      const shortages = plan.needs.filter(n => n.status === 'unmet');
      const population = quantity(plan.population, 'resident');
      byId('mayorForecast').textContent = shortages.length
        ? `For ${population}, the town needs more ${shortages.map(n => n.name.toLowerCase()).join(', ')}.`
        : `Current buildings cover all active needs for ${population}.`;
      const first = shortages[0] || plan.needs[0];
      if (!service.options.length) service.replaceChildren(...plan.needs.map(n => new Option(n.icon + ' ' + n.name, n.key)));
      if (!explicitService) service.value = first.key;
      const need = plan.needs.find(n => n.key === service.value) || first;
      const gap = Math.max(0, need.required - need.have);
      byId('mayorCoverage').textContent = need.lockedUntil ? `Opens at City Level ${need.lockedUntil}.`
        : !need.required ? `${need.name} becomes a city need at ${quantity(need.from, 'resident')}.`
        : `${capacityLabel(need, need.have)} available · ${need.required} needed for ${population} · ${gap ? capacityLabel(need, gap) + ' short' : 'covered'}.`;
      showProjects(need, publicWorks(need, buildings, host), Math.floor(summary.coins || 0), host.writable());
      choices(resident, summary.applicants.map(p => [p.id, p.name]), 'Choose a resident');
      choices(workplace, summary.openings.map(b => [siteKey(b), `${b.name} · ${location(b)} · ${quantity(b.open, 'opening')}`]), 'Choose a workplace');
      resident.disabled = !summary.applicants.length || !host.writable();
      workplace.disabled = !summary.openings.length || !host.writable();
      byId('mayorHiringNote').textContent = !host.writable() ? 'Hiring is available in a writable town.'
        : !summary.applicants.length ? 'No adult residents are available to hire.'
        : !summary.openings.length ? 'No jobs are open. Build or upgrade a workplace to add positions.'
        : `${quantity(summary.applicants.length, 'adult')} available to work. Choose a resident and an open workplace.`;
      syncAppoint();
    }

    horizon.onchange = () => { explicitService = false; host.refresh(); };
    service.onchange = () => { explicitService = true; host.refresh(); };
    resident.onchange = workplace.onchange = syncAppoint;
    appoint.onclick = () => {
      if (!host.writable() || !resident.value || !workplace.value) return;
      const pig = host.town().pigs.find(p => String(p.id) === resident.value);
      const site = host.buildings().find(b => siteKey(b) === workplace.value);
      byId('mayorHireResult').textContent = pig && site && host.appoint(pig, site)
        ? `${pig.name} is now working at ${host.siteName(site)}.` : 'This opening or resident is no longer available.';
      resident.value = ''; syncAppoint(); host.refresh();
    };
    return { render };
  }

  const api = { publicWorks, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigMayorOffice = api;
})(globalThis);
