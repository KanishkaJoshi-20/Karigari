import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const site = env.VITE_PUBLIC_ORIGIN || "";
  const revision = process.env.RENDER_GIT_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  const api = env.VITE_API_URL;
  const stagingSite = "https://karigari-staging.onrender.com";
  const stagingApi = "https://karigari-api-staging.onrender.com";
  const isStaging = site === stagingSite || api === stagingApi || process.env.RENDER_EXTERNAL_HOSTNAME === new URL(stagingSite).hostname;
  if (isStaging && (api !== stagingApi || (site && site !== stagingSite) || env.VITE_INDEX_SITE === "true")) {
    throw new Error("Staging requires the isolated API and disabled indexing");
  }
  if (mode === "production" && api && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(api)) {
    throw new Error("Set VITE_API_URL to the HTTPS API origin without a path");
  }
  const indexable = mode === "production" && env.VITE_INDEX_SITE === "true" &&
    /^https:\/\/[a-z0-9.-]+$/i.test(site) && !/staging|localhost|preview/i.test(site + env.VITE_API_URL);
  if (env.VITE_INDEX_SITE === "true" && (!indexable || !api)) throw new Error("Indexing needs both approved origins");
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("/node_modules/")) {
              if (/\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return "motion";
              if (/\/(react-dom|react|scheduler)\//.test(id)) return "react";
            }
          }
        }
      }
    },
    plugins: [react(), tailwindcss(), {
      name: "store-discovery",
      transformIndexHtml(html) {
        if (/^[0-9a-f]{40}$/.test(revision)) {
          html = html.replace("</head>", '<meta name="karigari-revision" content="' + revision + '" />\n  </head>');
        }
        return indexable ? html : html.replace("</head>", '<meta name="robots" content="noindex,nofollow" />\n  </head>');
      },
      generateBundle() {
        const source = indexable ? "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /profile\nDisallow: /checkout\nDisallow: /order\nDisallow: /my-orders\nDisallow: /auth-success\nDisallow: /wishlist\nSitemap: " + site + "/sitemap.xml\n" :
          "User-agent: *\nDisallow: /\n";
        this.emitFile({ type: "asset", fileName: "robots.txt", source });
        if (indexable) {
          const pages = ["/", "/collections/all", "/about", "/contact", "/policies", "/custom-crochet"];
          const urls = pages.map(path => "<url><loc>" + site + path + "</loc></url>").join("");
          this.emitFile({ type: "asset", fileName: "sitemap.xml",
            source: '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + "</urlset>" });
        }
      }
    }]
  };
});
