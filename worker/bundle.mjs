/* The video worker times the scenes with the same code as the app: lib/compile.ts, bundled for the browser. */
import { build } from "esbuild";
export const bundle = write => build({ entryPoints: ["lib/compile.ts"], bundle: true, minify: true, format: "iife", globalName: "Compile", target: "chrome120", outfile: "worker/compile.js", write, legalComments: "none" });
if (process.argv[1]?.endsWith("bundle.mjs")) await bundle(true);
