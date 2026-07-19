import { mathjax } from "mathjax-full/js/mathjax.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import { AllPackages } from "mathjax-full/js/input/tex/AllPackages.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

const mathDocument = mathjax.document("", {
  InputJax: new TeX({ packages: AllPackages }),
  OutputJax: new SVG({ fontCache: "none" }),
});

const SVG_PATTERN = /<svg[\s\S]*<\/svg>/i;
const UNSAFE_SVG_MARKUP =
  /<(?:foreignObject|iframe|image|object|script|use)\b|\b(?:class|id|href|on[a-z]+|style|xlink:href)\s*=/i;

export function renderMathSvg(
  formula: string,
  displayMode: boolean,
  color: string,
): string | undefined {
  try {
    const node = mathDocument.convert(formula, { display: displayMode });
    const svg = adaptor.outerHTML(node).match(SVG_PATTERN)?.[0];
    if (!svg) {
      return undefined;
    }
    const svgBody = svg.replace(/^<svg\b[^>]*>/i, "").replace(/<\/svg>\s*$/i, "");
    if (UNSAFE_SVG_MARKUP.test(svgBody)) {
      return undefined;
    }
    return svg.replaceAll("currentColor", color);
  } catch {
    return undefined;
  }
}

const SVG_OPENING_TAG = /<svg\b[^>]*>/i;

export function styleMathSvg(svg: string, displayMode: boolean): string {
  const layout = displayMode
    ? "display:block;height:auto;margin:0 auto;max-width:100%;width:auto;"
    : "display:inline-block;height:1em;vertical-align:baseline;width:auto;";
  return svg.replace(SVG_OPENING_TAG, (openingTag) => {
    if (/style="/i.test(openingTag)) {
      return openingTag.replace(/style="[^"]*"/i, `style="${layout}"`);
    }
    return openingTag.replace(/>$/, ` style="${layout}">`);
  });
}
