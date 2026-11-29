import { useEffect, useState } from 'react';

// JS Core content (22 modules + weird parts, ~2,700 lines) loads only on /core pages. Each file is imported
// dynamically so the build gives it its own chunk instead of the eager `content` chunk (vite.config.js).
let cache = null;
const load = () =>
  Promise.all([import('../content/core/modules.js'), import('../content/core/weird.js')]).then(([m, w]) => {
    cache = { CORE_TRACKS: m.CORE_TRACKS, CORE_MODULES: m.CORE_MODULES, WEIRD: w.WEIRD };
    return cache;
  });

export function useCoreContent() {
  const [content, setContent] = useState(cache);
  useEffect(() => {
    if (!cache) load().then(setContent);
  }, []);
  return content;
}
