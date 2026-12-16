"use client";

import { ViewTransition } from "react";

// Wraps page content so route changes animate. Used from template.jsx (not a
// layout): templates get a unique key and remount on navigation, which is what
// makes React fire enter/exit — a layout persists, so enter/exit never fire there.
//
// One class name for enter/exit/update: whichever fires, the old snapshot fades
// out and the new one fades in (see the .page-fade rules in globals.css).
// `default="none"` keeps this from animating during unrelated transitions.
//
// React 19.3's <ViewTransition> uses the browser View Transitions API. Browsers
// without support simply render the new page with no animation.
export default function PageTransition({ children }) {
  return (
    <ViewTransition
      enter="page-fade"
      exit="page-fade"
      update="page-fade"
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
