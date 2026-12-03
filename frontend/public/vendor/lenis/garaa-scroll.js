// Lenis 1.3.30 from https://github.com/darkroomengineering/lenis
(() => {
  const assets = new URL('.', document.currentScript.src);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let scroller;

  function updateMotion() {
    if (motion.matches) {
      scroller?.destroy();
      scroller = undefined;
    } else if (!scroller && window.Lenis) {
      scroller = new window.Lenis({
        autoRaf: true,
        allowNestedScroll: 'smooth',
        naiveDimensions: true,
        smoothWheel: true,
        syncTouch: false,
        stopInertiaOnNavigate: true,
        lerp: 0.12
      });
    }
  }

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('lenis.css', assets);
  document.head.append(css);

  const runtime = document.createElement('script');
  runtime.src = new URL('lenis.min.js', assets);
  runtime.onload = updateMotion;
  document.head.append(runtime);

  motion.addEventListener('change', updateMotion);
  addEventListener('hashchange', () => scroller?.reset());
})();
