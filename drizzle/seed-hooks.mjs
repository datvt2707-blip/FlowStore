import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ASSET_EXT_RE = /\.(png|jpe?g|webp|gif|svg|mp4|webm|ogg)$/i;
const ROOT_DIR = process.cwd();
const SRC_DIR = path.resolve(ROOT_DIR, "src");

function resolveAliasTarget(specifier) {
  const rel = specifier.slice(2);
  const base = path.resolve(SRC_DIR, rel);
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    if (ASSET_EXT_RE.test(specifier)) {
      const target = path.resolve(SRC_DIR, specifier.slice(2));
      return {
        url: pathToFileURL(target).href,
        shortCircuit: true,
      };
    }
    const resolved = resolveAliasTarget(specifier);
    if (resolved) {
      return nextResolve(resolved, context);
    }
  }

  if (ASSET_EXT_RE.test(specifier) && (specifier.startsWith("./") || specifier.startsWith("../"))) {
    const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : ROOT_DIR;
    const resolvedPath = path.resolve(path.dirname(parentPath), specifier);
    return {
      url: pathToFileURL(resolvedPath).href,
      shortCircuit: true,
    };
  }

  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith("file://") && ASSET_EXT_RE.test(url)) {
    const filePath = fileURLToPath(url).replace(/\\/g, "/");
    const marker = "/src/assets/";
    const idx = filePath.indexOf(marker);
    const webUrl =
      idx !== -1
        ? `/assets/${filePath.slice(idx + marker.length)}`
        : `/assets/${path.posix.basename(filePath)}`;
    return {
      format: "module",
      source: `export default ${JSON.stringify(webUrl)};\n`,
      shortCircuit: true,
    };
  }
  return nextLoad(url, context);
}
