// Code that only loads when something is pressed. ServiceWorker.tsx also loads it
// a few seconds into a visit, so the search and saving an image work if the
// connection goes first. Import these from here, not with an import() of your own:
// the bundler gives each import() its own files, and only these ones get saved.

export const loadQuickSearch = () => import("@/components/QuickSearchDialog");
export const loadHtmlToImage = () => import("html-to-image");
