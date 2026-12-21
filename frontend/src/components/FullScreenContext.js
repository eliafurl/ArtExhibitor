import { createContext } from "react";

/**
 * True when the Control Panel fills the page (on a phone): lists then grow with
 * the page instead of scrolling inside a box.
 */
export const FullScreenContext = createContext(false);
