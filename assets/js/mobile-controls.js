// Phone UI is transient. Reuse the existing build, rail and save paths.
(() => {
  const $ = id => document.getElementById(id);
  const body = document.body;
  const phone = matchMedia('(max-width: 600px), (pointer: coarse) and (max-width: 960px)');
  const menu = open => {
    body.classList.toggle('menu-open', open);
    $('phoneMenu').setAttribute('aria-expanded', String(open));
    if (!open) PigShell.setMenu(false);
  };
  function sheet(open) {
    body.classList.toggle('sheet-open', open && phone.matches);
    if (open) menu(false);
  }
  let oldDock;
  function layout() {
    body.classList.toggle('phone', phone.matches);
    menu(false);
    sheet(false);
    if (phone.matches) {
      oldDock = !$('buildPanel').classList.contains('collapsed');
      PigShell.setDock(false, false);
    } else if (oldDock !== undefined) PigShell.setDock(oldDock, false);
  }
  phone.addEventListener('change', layout);
  layout();
  $('phoneMenu').onclick = () => {
    sheet(false);
    menu(!body.classList.contains('menu-open'));
  };
  $('phoneClose').onclick = () => sheet(false);
  $('railTabs').addEventListener('click', e => {
    const tab = e.target.closest('.railtab');
    if (phone.matches && tab) sheet(!(body.classList.contains('sheet-open') && tab.ariaSelected === 'true'));
  }, true);
  $('pigDismiss').addEventListener('click', () => sheet(false));
  new MutationObserver(changes => {
    if (phone.matches && changes.some(change => change.oldValue !== null) && !$('pigInfo').hidden) sheet(true);
  }).observe($('pigInfo'), {attributes:true, attributeOldValue:true, attributeFilter:['hidden']});
  document.addEventListener('click', e => {
    if (!phone.matches) return;
    if (!e.target.closest('#phoneMenu,#gamesMenuBtn')) menu(false);
    if (e.target.closest('#viewtabs,#buildPanel,#zBig')) sheet(false);
    if (e.target.closest('#tools .tool:not(:disabled)')) {
      // Allow the existing tool handler to finish before resizing the map.
      requestAnimationFrame(() => { if (phone.matches) PigShell.setDock(false, false); });
    }
  }, true);
  document.addEventListener('keydown', e => {
    if (phone.matches && e.key === 'Escape') { sheet(false); menu(false); }
  });
  // Keep guided-tour targets visible even when the phone drawers start closed.
  const reveal = PigShell.reveal;
  PigShell.reveal = target => {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    const rail = reveal(target);
    if (phone.matches) {
      sheet(rail);
      menu(!!el?.closest('.actions'));
      if (el?.closest('.dock-body')) PigShell.setDock(true, false);
    }
    return rail;
  };

  // Share Pig Life's existing movement and placement handlers.
  const key = (type, key) => window.dispatchEvent(new KeyboardEvent(type, { key, bubbles:true }));
  $('phoneRotate').onclick = () => key('keydown','r');
  const stick = $('phoneStick');
  let pointer = null;
  const held = new Set();
  function setDirection(code, on) {
    if (on === held.has(code)) return;
    if (on) held.add(code);
    else held.delete(code);
    key(on ? 'keydown' : 'keyup', code);
  }
  function walk(e) {
    if (pointer !== e.pointerId) return;
    const box = stick.getBoundingClientRect();
    const x = e.clientX - box.left - box.width/2, y = e.clientY - box.top - box.height/2;
    const scale = Math.max(1, Math.hypot(x,y)/26);
    stick.firstElementChild.style.transform = 'translate(' + x/scale + 'px,' + y/scale + 'px)';
    setDirection('ArrowLeft', x/scale < -9);
    setDirection('ArrowRight', x/scale > 9);
    setDirection('ArrowUp', y/scale < -9);
    setDirection('ArrowDown', y/scale > 9);
  }
  function stop() {
    pointer = null;
    held.forEach(code => setDirection(code, false));
    stick.firstElementChild.style.transform = '';
  }
  stick.onpointerdown = e => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    stick.setPointerCapture(pointer);
    walk(e);
  };
  stick.onpointermove = walk;
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = e => {
    if (pointer === e.pointerId) stop();
  };
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', stop);
  phone.addEventListener('change', stop);

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.isSecureContext) {
    const status = $('offlineStatus');
    status.hidden = false;
    status.textContent = 'Preparing offline play…';
    navigator.serviceWorker.register('./service-worker.js', {updateViaCache:'none'})
      .then(async reg => {
        const check = () => {
          if (reg.active) status.textContent = 'Offline ready · Cloud saves need internet';
          else if (!reg.installing && !reg.waiting) status.textContent = 'Offline setup incomplete · Reload online to retry';
        };
        reg.installing?.addEventListener('statechange', check);
        check();
        await navigator.serviceWorker.ready;
        check();
      }).catch(() => { status.textContent = 'Offline unavailable · Play online'; });
  }
})();
