import DOMPurify from 'dompurify'

const TAGS = ['p', 'br', 'strong', 'em', 'u', 's', 'sup', 'sub', 'span', 'mark', 'ul', 'ol', 'li', 'h3', 'h4', 'div', 'table', 'tbody', 'tr', 'td', 'img']
const ATTRS = ['style', 'class', 'colspan', 'rowspan', 'data-asset', 'width', 'height', 'alt']
let hooked = false

/** Limpa o SVG dos esquemas dos cartões: só desenho, sem scripts, links ou estilos externos. */
export function sanitizeSvg(svg: string): string {
  return DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true }, FORBID_TAGS: ['a', 'image', 'use', 'foreignObject', 'style'], FORBID_ATTR: ['href', 'xlink:href'] })
}

/** Limpa o HTML dos resumos: só formatação simples; estilos só de cor. */
export function sanitizeSummary(html: string): string {
  if (!hooked) {
    DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
      if (data.attrName === 'style') {
        const ok = data.attrValue
          .split(';')
          .map((d) => d.trim())
          .filter((d) => /^(color|background-color)\s*:\s*#[0-9a-fA-F]{3,6}$/.test(d))
        data.attrValue = ok.join(';')
        if (!ok.length) data.keepAttr = false
      }
    })
    hooked = true
  }
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ATTRS })
}
