import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'editor'; id: string | null }
  | { name: 'launch'; id: string }
  | { name: 'lab' }
  | { name: 'soon'; page: string };

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (h === '') return { name: 'home' };
  if (h === 'lab') return { name: 'lab' };
  if (h === 'selection-nouvelle') return { name: 'editor', id: null };
  if (h.startsWith('selection-')) return { name: 'editor', id: h.slice('selection-'.length) };
  if (h.startsWith('lancer-')) return { name: 'launch', id: h.slice('lancer-'.length) };
  if (h === 'reglages' || h === 'sauvegarde') return { name: 'soon', page: h };
  return { name: 'home' };
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parseRoute(hash);
}

export function go(hash: string): void {
  location.hash = hash;
}
