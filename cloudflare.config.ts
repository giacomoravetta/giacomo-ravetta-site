import { defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .env, .env.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	worker: {
		name: "giacomo-ravetta-site",
		compatibilityDate: "2025-07-31",
		compatibilityFlags: [
			"nodejs_compat",
		],
	},
});
