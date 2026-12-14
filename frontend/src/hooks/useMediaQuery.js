import { useEffect, useState } from "react";

// Missing or stubbed matchMedia (older browsers, tests) counts as "doesn't match".
const matches = (query) => typeof window !== "undefined" && Boolean(window.matchMedia?.(query)?.matches);

/** True while the CSS media query matches; follows changes such as rotating the phone. */
export function useMediaQuery(query) {
  const [match, setMatch] = useState(() => matches(query));

  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list?.addEventListener) return undefined;
    const onChange = () => setMatch(list.matches);
    onChange();
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, [query]);

  return match;
}
