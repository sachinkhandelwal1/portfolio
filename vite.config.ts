import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The repository name, used as the base path when deployed to GitHub Pages
// at https://<username>.github.io/<repo-name>/. Update this to match your
// repository name before deploying. If you deploy to a custom domain or to
// <username>.github.io (a user/org site), set this to "/" instead.
const GITHUB_PAGES_REPO_NAME = "portfolio";

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  build: {
    // The Arcade's Perl game chunk (terminal + code editor) is ~750 kB, but it
    // is only loaded when someone opens that game.
    chunkSizeWarningLimit: 900,
  },
  base: command === "build" ? `/${GITHUB_PAGES_REPO_NAME}/` : "/",
}));
