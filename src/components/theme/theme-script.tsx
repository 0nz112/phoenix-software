/**
 * Runs before first paint to apply the saved theme (no flash).
 * Default is dark, as required by the brand guide. Stored under localStorage "phx-theme".
 */
export const THEME_STORAGE_KEY = "phx-theme";

export function ThemeScript({ defaultTheme = "dark" }: { defaultTheme?: "dark" | "light" }) {
  const code = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t="${defaultTheme}";}document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","${defaultTheme}");}})();`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
