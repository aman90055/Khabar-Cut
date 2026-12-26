/**
 * Google Reader Revenue Manager (Subscribe with Google Basic — openaccess).
 * Rendered as a Server Component in public layout so the exact snippet appears
 * in initial SSR HTML for Google Publisher Center verification while loading async.
 */
const SWG_INIT_SCRIPT = `(self.SWG_BASIC = self.SWG_BASIC || []).push(function (basicSubscriptions) {
  basicSubscriptions.init({
    type: "NewsArticle",
    isPartOfType: ["Product"],
    isPartOfProductId: "CAowq9rIDA:openaccess",
    clientOptions: { theme: "light", lang: "en" },
  });
});`;

export function GoogleSwgScript() {
  return (
    <>
      <script
        async
        type="application/javascript"
        src="https://news.google.com/swg/js/v1/swg-basic.js"
      />
      <script
        dangerouslySetInnerHTML={{ __html: SWG_INIT_SCRIPT }}
      />
    </>
  );
}
