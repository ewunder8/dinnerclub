// Lets the tests load app files that use the app's own import paths ("@/lib/x", "./x").
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    const base = specifier.startsWith("@/")
      ? new URL(specifier.slice(2), root)
      : specifier.startsWith(".") && context.parentURL
        ? new URL(specifier, context.parentURL)
        : null;
    if (base && !existsSync(fileURLToPath(base)) && existsSync(fileURLToPath(base) + ".ts")) {
      return next(base.href + ".ts", context);
    }
    return next(base ? base.href : specifier, context);
  },
});
