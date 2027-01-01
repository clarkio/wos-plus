import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "wos-plus",
		compatibilityDate: "2025-12-05",
		compatibilityFlags: [
			"nodejs_compat",
		],
		entrypoint: "@astrojs/cloudflare/entrypoints/server",
		observability: {
			enabled: true,
			issues: {
				enabled: true,
			},
			headSamplingRate: 1,
			logs: {
				enabled: true,
				headSamplingRate: 1,
				persist: true,
				invocationLogs: true,
			},
			traces: {
				enabled: true,
				persist: true,
				headSamplingRate: 1,
			},
		},
		env: {
			CF_VERSION_METADATA: bindings.versionMetadata(),
			ASSETS: bindings.assets(),
			SUPABASE_URL: bindings.secret(),
			SUPABASE_KEY: bindings.secret(),
			CORS_ALLOWED_ORIGINS: bindings.text(process.env.CORS_ALLOWED_ORIGINS ?? ""),
			SESSION: bindings.kv({ id: "0ac6f70ba4e0462fb6bf492ceac259d4" }),
		},
	},
});
