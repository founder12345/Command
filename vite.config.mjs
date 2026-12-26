import { defineConfig } from "vite";
export default defineConfig({
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem,dpapi}",
        "**/.git/**",
        "**/.command-private/**",
        "**/*.vault",
        "**/*.ics",
        "**/*.pdf",
      ],
    },
  },
});
