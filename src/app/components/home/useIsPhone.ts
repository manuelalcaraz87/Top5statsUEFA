import { useEffect, useState } from 'react';

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** A phone on the home page: under 768 px. The podium is stacked and the panel sits under the chosen entry. */
export const useIsPhone = (): boolean => useMedia('(max-width: 767.98px)');

/** From 1024 px the panel stands beside the stage (styles/home.css). */
export const useIsBeside = (): boolean => useMedia('(min-width: 1024px)');
