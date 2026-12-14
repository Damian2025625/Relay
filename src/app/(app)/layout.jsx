// The dashboard shell and every page beneath it are Client Components that read
// search params (board/task selection), so this segment can't be prerendered
// into an instant static shell. Next 16's `cacheComponents` validation then
// reports "segment was dropped from rendering" on every page load.
//
// `instant` can't be exported from a Client Component (it throws), so the
// opt-out lives on this server layout instead — the lowest server boundary
// above the client pages. Dev-only: it skips instant-navigation validation for
// routes in this group, it does not change rendering or caching.
// See: node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/02-route-segment-config/instant.md
export const instant = false;

export default function AppLayout({ children }) {
  return children;
}
