// Keep the city mounted and restore its prior pause state when leaving story mode.
(() => {
  const dialog = document.getElementById('harvestDialog');
  const frame = document.getElementById('harvestStory');
  const pause = document.getElementById('pauseBtn');
  let resume = false;
  document.getElementById('harvestOpen').onclick = () => {
    if (dialog.open) return;
    resume = pause.getAttribute('aria-pressed') === 'false';
    if (resume) pause.click();
    frame.src = 'assets/Home-for-the-Harvest.html';
    dialog.showModal();
  };
  document.getElementById('harvestExit').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.onclose = () => {
    frame.removeAttribute('src');
    if (resume && pause.getAttribute('aria-pressed') === 'true') pause.click();
    resume = false;
  };
})();
