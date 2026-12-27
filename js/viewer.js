// The project viewer: one project at a time, picked by tab, key, Next button or #hash.

const FIELDS = 'input, textarea, select, video, [contenteditable]:not([contenteditable="false"])';

/** Turn the stack of projects under `root` into tabs; returns { show(id, { focus }), setBuild(open) }. */
export function initViewer(root) {
  const projects = [...root.querySelectorAll('section.project')];
  const ids = projects.map((project) => project.id);
  const tablist = root.querySelector('[role="tablist"]');
  const position = root.querySelector('.viewer__pos');
  let current = null;
  let buildOpen = false;

  const tabs = projects.map((project) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = `tab-${project.id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', project.id);
    for (const part of ['label', 'metric']) {
      const span = document.createElement('span');
      span.className = `tab__${part}`;
      span.textContent = project.dataset[part];
      tab.append(span, ' ');
    }
    tab.addEventListener('click', () => show(project.id, { focus: true }));
    tablist.append(tab);
    project.setAttribute('role', 'tabpanel');
    project.setAttribute('aria-labelledby', tab.id);
    return tab;
  });

  function render() {
    projects.forEach((project, i) => {
      const selected = project.id === current;
      project.hidden = !selected;
      tabs[i].setAttribute('aria-selected', String(selected));
      tabs[i].tabIndex = selected ? 0 : -1;
      project.querySelector('.project__build').hidden = !buildOpen;
      project.querySelector('.build-toggle').setAttribute('aria-expanded', String(buildOpen));
    });
    position.textContent = `${ids.indexOf(current) + 1} of ${ids.length}`;
  }

  // Mirror the state in the address bar: no new history entry, no scroll.
  const writeHash = () => history.replaceState(history.state, '', `#${current}${buildOpen ? '-build' : ''}`);

  function select(id, focus) {
    const index = ids.indexOf(id);
    const previous = projects[ids.indexOf(current)];
    const held = previous?.contains(document.activeElement) ? document.activeElement : null;
    current = id;
    render();
    reveal(tabs[index]);
    const project = projects[index];
    if (focus) {
      tabs[index].focus();
    } else if (held && previous !== project) {
      // The focused control is about to vanish: hand focus to its twin in the new project.
      const twin = ['project__next', 'build-toggle'].find((name) => held.classList.contains(name));
      (twin ? project.querySelector(`.${twin}`) : tabs[index]).focus({ preventScroll: true });
    }
    if (previous && previous !== project) {
      previous.classList.remove('is-entering');
      project.classList.add('is-entering');
    }
    root.dispatchEvent(new CustomEvent('project:show', { detail: id }));
  }

  // Where the strip scrolls sideways (phones), bring the selected tab into it. Only the strip moves, never the page.
  function reveal(tab) {
    const strip = tablist.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    if (box.left < strip.left) tablist.scrollLeft -= strip.left - box.left;
    else if (box.right > strip.right) tablist.scrollLeft += box.right - strip.right;
  }

  // What the reader (or the caller) asks for; unlike a page load, it is written to the address bar.
  function show(id, { focus = false } = {}) {
    if (!ids.includes(id)) return;
    select(id, focus);
    writeHash();
  }

  function setBuild(open) {
    buildOpen = open;
    render();
    writeHash();
  }

  const step = (by) => ids[(ids.indexOf(current) + by + ids.length) % ids.length];

  // #<id> or #<id>-build; anything else is the first project. A bare URL stays bare.
  function fromHash() {
    const [, id, build] = /^#([a-z]+)(-build)?$/.exec(location.hash) ?? [];
    const known = ids.includes(id);
    buildOpen = known && Boolean(build);
    select(known ? id : ids[0]);
    if (known || !location.hash) return;
    // Rewriting a bad hash before the browser has looked for its target would scroll the page to it.
    if (document.readyState === 'complete') writeHash();
    else addEventListener('load', writeHash, { once: true });
  }

  for (const project of projects) {
    project.querySelector('.build-toggle').addEventListener('click', () => setBuild(!buildOpen));
    project.querySelector('.project__next').addEventListener('click', () => show(step(1)));
  }

  // Only inside the viewer (WCAG 2.1.4): elsewhere the keys keep their usual meaning.
  root.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.target.closest(FIELDS)) return;
    const inTabs = tablist.contains(event.target);
    let id;
    if (event.key === 'ArrowRight') id = step(1);
    else if (event.key === 'ArrowLeft') id = step(-1);
    else if (inTabs && event.key === 'Home') id = ids[0];
    else if (inTabs && event.key === 'End') id = ids.at(-1);
    else if (/^[1-9]$/.test(event.key)) id = ids[event.key - 1];
    if (!id) return;
    event.preventDefault();
    show(id, { focus: inTabs });
  });

  addEventListener('hashchange', () => {
    // The skip link points at the viewer itself: keep the project the reader is on.
    if (location.hash === `#${root.id}`) writeHash();
    else fromHash();
  });

  // These do nothing without this module, so the HTML ships them hidden.
  for (const control of root.querySelectorAll('.viewer__tabs, .viewer__pos, .build-toggle, .project__next')) {
    control.hidden = false;
  }
  fromHash();

  return { show, setBuild };
}
