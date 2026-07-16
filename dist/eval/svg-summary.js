/** Structural summary of SVG markup for LLM judges (no pixel rendering). */
export function summarizeSvgForJudge(svg) {
    if (!svg?.trim())
        return "(empty)";
    const stripComments = svg.replace(/<!--[\s\S]*?-->/g, "");
    const tagNames = [];
    const tagRe = /<\s*(\w+)/g;
    let m;
    while ((m = tagRe.exec(stripComments)) !== null) {
        const name = m[1]?.toLowerCase();
        if (name &&
            [
                "svg",
                "g",
                "path",
                "circle",
                "ellipse",
                "rect",
                "line",
                "polyline",
                "polygon",
            ].includes(name)) {
            tagNames.push(name);
        }
    }
    const pathMatch = stripComments.match(/<path[^>]*\bd\s*=\s*["']([^"']*)["']/gi);
    const pathLengths = (pathMatch ?? []).map((tag) => {
        const d = tag.match(/\bd\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
        return d.length;
    });
    const viewBox = stripComments.match(/viewBox\s*=\s*["']([^"']+)["']/i)?.[1] ?? "?";
    const hasFill = /fill\s*=\s*["'](?!none)/i.test(stripComments);
    const hasStroke = /stroke\s*=/i.test(stripComments);
    const usesCurrentColor = /currentColor/i.test(stripComments);
    const counts = tagNames.reduce((acc, t) => {
        acc[t] = (acc[t] ?? 0) + 1;
        return acc;
    }, {});
    const countStr = Object.entries(counts)
        .map(([k, v]) => `${k}:${v}`)
        .join(", ");
    return [
        `viewBox=${viewBox}`,
        `elements={${countStr}}`,
        `paths=${pathLengths.length}`,
        `pathDataChars=${pathLengths.reduce((a, b) => a + b, 0)}`,
        `fill=${hasFill ? "yes" : "no"}`,
        `stroke=${hasStroke ? "yes" : "no"}`,
        `currentColor=${usesCurrentColor ? "yes" : "no"}`,
    ].join("; ");
}
