// Indlæsningsbjælken: en lille bjælke, der viser, at en bil eller en himmel hentes (skolens wifi).
// Den ses, så længe mindst én hentning kører, og viser den ældste. Kendes størrelsen ikke, bølger den.
import { el } from './dom.js';

export function createLoadingBar(root) {
  const box = el('div', 'loading', root);
  box.dataset.hud = 'loading';
  box.hidden = true;
  box.setAttribute('role', 'progressbar');
  box.setAttribute('aria-valuemin', '0');
  box.setAttribute('aria-valuemax', '100');
  const head = el('div', 'loading-head', box);
  const label = el('span', 'loading-label', head);
  const percent = el('span', 'loading-percent', head);
  percent.dataset.percent = '';
  const track = el('div', 'loading-track', box);
  const fill = el('i', 'loading-fill', track);
  fill.dataset.fill = '';

  const jobs = [];                 // { label, loaded, total }, ældste først

  function render() {
    const job = jobs[0];
    box.hidden = !job;
    if (!job) return;
    label.textContent = job.label;
    box.setAttribute('aria-label', job.label);
    if (job.total > 0) {
      const p = Math.min(100, Math.round(job.loaded / job.total * 100));
      box.removeAttribute('data-wave');
      percent.textContent = `${p}%`;
      fill.style.width = `${p}%`;
      box.setAttribute('aria-valuenow', String(p));
    } else {
      box.dataset.wave = '';
      percent.textContent = '';
      fill.style.width = '';
      box.removeAttribute('aria-valuenow');
    }
  }

  return {
    /** En hentning begynder: `label` er teksten, fx "Loading Toyota Supra (A80)". */
    track(text) {
      const job = { label: text, loaded: 0, total: 0 };
      jobs.push(job);
      render();
      return {
        progress(loaded, total) {
          job.loaded = loaded;
          job.total = total;
          if (jobs[0] === job) render();
        },
        done() {
          const i = jobs.indexOf(job);
          if (i < 0) return;
          jobs.splice(i, 1);
          render();
        },
      };
    },
  };
}
