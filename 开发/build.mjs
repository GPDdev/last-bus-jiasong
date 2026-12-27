import { buildSync } from "esbuild";
import fs from "node:fs";
const read = (p) => fs.readFileSync(p, "utf8").replaceAll("\r\n", "\n");
const js = buildSync({
  entryPoints: ["game.js"],
  write: false,
  platform: "browser",
  bundle: true,
  minify: true,
  legalComments: "none",
}).outputFiles[0].text;
fs.writeFileSync(
  "../最后一班嘉松线.html",
  read("index.html")
    .replace("/*STYLE*/", read("ui.css"))
    .replace("/*GAME*/", () => js.replaceAll("</script", "<\\/script")) +
    "\n<!--\n" + read("../LICENSE") + "\nThree.js\n" +
    read("THREE-LICENSE.txt") +
    "\n-->",
);
