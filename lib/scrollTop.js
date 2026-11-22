// ============================================================================
// Start a new page at its top.
//
// Call it AFTER the new page has been drawn (in an effect), and jump at once.
// A smooth scroll started while the old page is still on screen is cut off
// when the new one replaces it, and the patient is left part-way down or at
// the bottom of the page they have just opened. 'instant' also overrides the
// site-wide smooth scrolling in app/globals.css.
// ============================================================================

import { useEffect, useLayoutEffect } from 'react';

export function scrollToTop() {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } catch {
    window.scrollTo(0, 0);
  }
}

// Before the browser paints where it can, so the page never shows scrolled down.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Jump to the top whenever `key` changes, and when the screen first appears. */
export function useScrollTopOn(key) {
  useBeforePaint(() => {
    scrollToTop();
  }, [key]);
}
