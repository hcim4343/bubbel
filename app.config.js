/**
 * app.config.js – vult app.json aan met instellingen die afhangen van waar we bouwen.
 *
 * Op GitHub Pages staat de site niet op de root van het domein, maar in een submap:
 *   https://hcim4343.github.io/bubbel/
 * Daarom moet de web-build weten dat alles onder "/bubbel" staat (de "base URL").
 * Dat geven we mee via de omgevingsvariabele EXPO_WEB_BASE_URL, die de GitHub
 * Actions-workflow (.github/workflows/deploy-pages.yml) instelt.
 *
 * Lokaal (npm run web, Android) is die variabele leeg en verandert er niets.
 */
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_WEB_BASE_URL;
  if (!baseUrl) return config;
  return {
    ...config,
    experiments: { ...(config.experiments ?? {}), baseUrl },
  };
};
