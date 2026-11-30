import type { NextConfig } from "next";

// GITHUB_PAGES=true builds a static copy for https://natvnu.github.io/Al-Futtaim/
// (served from a sub-path, so links and assets need the /Al-Futtaim prefix).
// It builds into its own folder so it never disturbs the local dev server.
const forGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
	images: {
		remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
		unoptimized: forGitHubPages,
	},
	...(forGitHubPages ? { output: "export" as const, basePath: "/Al-Futtaim", distDir: ".next-pages" } : {}),
};

export default nextConfig;
