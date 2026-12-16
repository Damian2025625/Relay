import PageTransition from "@/components/PageTransition";

// Root template: remounts whenever the first URL segment changes (e.g. / -> /docs,
// /terms -> /privacy, /dashboard -> /login), so <PageTransition> fires enter/exit.
// Layouts above it (root layout, route-group layouts) stay mounted, and the `update`
// class covers navigations deeper than the first segment (/dashboard -> /dashboard/projects),
// where this template does not remount but its children do.
export default function Template({ children }) {
  return <PageTransition>{children}</PageTransition>;
}
