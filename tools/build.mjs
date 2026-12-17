import { readFile, writeFile } from "node:fs/promises";
const root = new URL("../",import.meta.url);
const read = name => readFile(new URL(name,root),"utf8");
const [page,css,core,controller] = await Promise.all(
  ["src/page.html","src/overlay.css","src/lifecycle.mjs","src/controller.js"].map(read)
);
const end = "\nexport { Demo };\n";
if (!core.endsWith(end) || /<\/script/i.test(core + controller) || /<\/style/i.test(css)) throw Error("Unsafe generated document");
const output = page.replace("/* INLINE_STYLES */",()=>css).replace("/* INLINE_SCRIPT */",()=>core.slice(0,-end.length)+"\n"+controller);
if (process.argv.includes("--check")) {
  if (output !== await read("index.html")) throw Error("Run node tools/build.mjs to update index.html");
} else {
  await writeFile(new URL("index.html",root),output);
}
