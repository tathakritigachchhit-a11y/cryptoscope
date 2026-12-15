// Lets `node --test` load the app's TypeScript modules as written: resolves
// extensionless relative imports and the "@/..." alias to .ts files.
import { register } from "node:module";

register(
  "data:text/javascript," +
    encodeURIComponent(`
      import { existsSync } from "node:fs";
      import { fileURLToPath, pathToFileURL } from "node:url";
      const root = ${JSON.stringify(new URL("../", import.meta.url).href)};
      export async function resolve(specifier, context, next) {
        let target = specifier.startsWith("@/") ? new URL(specifier.slice(2), root).href : null;
        if (!target && specifier.startsWith(".") && context.parentURL) target = new URL(specifier, context.parentURL).href;
        if (target && !/\\.[cm]?[jt]sx?$|\\.json$/.test(target)) {
          for (const ext of [".ts", ".tsx"]) {
            if (existsSync(fileURLToPath(target + ext))) return next(target + ext, context);
          }
        }
        return next(specifier, context);
      }
    `),
);
