// Loaded in <head> so a saved theme applies before the page is drawn.
try {
  const saved = localStorage.getItem('theme');
  if (saved) document.documentElement.dataset.theme = saved;
} catch {}

addEventListener('click', async (event) => {
  const root = document.documentElement;
  if (event.target.closest('#theme')) {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  }
  const copy = event.target.closest('[data-copy]');
  if (copy) {
    await navigator.clipboard.writeText(copy.dataset.copy);
    copy.textContent = copy.dataset.done;
  }
});

addEventListener('DOMContentLoaded', () => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Greeting that matches the time of day in India.
  const greet = document.querySelector('[data-greet]');
  if (greet) {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date()));
    greet.textContent = greet.dataset.greet.split('|')[hour < 4 ? 3 : hour < 12 ? 0 : hour < 17 ? 1 : hour < 22 ? 2 : 3];
  }

  // The Brief: full-screen story slides.
  const viewer = document.querySelector('dialog.stories');
  if (viewer?.showModal) {
    const slides = [...viewer.querySelectorAll('.slide-card')];
    const bars = [...viewer.querySelectorAll('.bars b')];
    let at = 0;
    let timer;
    const show = (i) => {
      clearTimeout(timer);
      if (i >= slides.length) return viewer.close();
      at = Math.max(0, i);
      slides.forEach((s, n) => { s.hidden = n !== at; });
      bars.forEach((b, n) => { b.className = n < at || (calm && n === at) ? 'done' : ''; });
      if (calm) return;
      void viewer.offsetWidth; // restarts the progress animation
      bars[at].className = 'now';
      timer = setTimeout(show, 7000, at + 1);
    };
    for (const ring of document.querySelectorAll('[data-story]')) {
      ring.addEventListener('click', (event) => {
        event.preventDefault();
        viewer.showModal();
        show(Number(ring.dataset.story));
      });
    }
    viewer.querySelector('.close').addEventListener('click', () => viewer.close());
    viewer.querySelector('.prev').addEventListener('click', () => show(at - 1));
    viewer.querySelector('.next').addEventListener('click', () => show(at + 1));
    viewer.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });
    viewer.addEventListener('close', () => clearTimeout(timer));
  }

  // Reading progress on stories.
  const bar = document.querySelector('.progress');
  const story = document.querySelector('.prose');
  if (bar && story) {
    const update = () => {
      const { top, height } = story.getBoundingClientRect();
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, (innerHeight - top) / height))})`;
    };
    addEventListener('scroll', update, { passive: true });
    update();
  }

  // Read the story aloud with the browser's own voice.
  const listen = document.querySelector('[data-listen]');
  if (listen && story && 'speechSynthesis' in window) {
    const label = listen.textContent;
    listen.hidden = false;
    const reset = () => { listen.textContent = label; delete listen.dataset.on; };
    listen.addEventListener('click', () => {
      const wasOn = listen.dataset.on;
      speechSynthesis.cancel();
      if (wasOn) return reset();
      listen.dataset.on = '1';
      listen.textContent = `■ ${listen.dataset.stop}`;
      // One paragraph at a time: some browsers cut off long speech.
      const parts = [document.querySelector('.story h1'), ...story.children].map((el) => el.textContent.trim()).filter(Boolean);
      parts.forEach((text, i) => {
        const say = new SpeechSynthesisUtterance(text);
        say.lang = listen.dataset.listen;
        if (i === parts.length - 1) say.onend = reset;
        speechSynthesis.speak(say);
      });
    });
    addEventListener('pagehide', () => speechSynthesis.cancel());
  }

  // Sections below the screen fade in as they are reached.
  if (!calm && 'IntersectionObserver' in window) {
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); watch.unobserve(e.target); }
    }, { rootMargin: '0px 0px -40px' });
    for (const el of document.querySelectorAll('main .grid .card, main .heading')) {
      if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('reveal'); watch.observe(el); }
    }
  }
});
