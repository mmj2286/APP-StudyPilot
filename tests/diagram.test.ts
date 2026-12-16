import { describe, expect, it } from 'vitest'
import { buildSvg, DiagramData, diagramCards, parseMediaId } from '../src/domain/diagram'
import { sanitizeSvg } from '../src/lib/sanitize'

// desenho de teste genérico (os reais ficam só no repositório privado)
const d = DiagramData.parse({ viewBox: '0 0 100 100', svg: '<rect x="10" y="10" width="80" height="80" fill="#eee"/>', intro: 'teste',
  parts: [{ n: 1, name: 'Alfa', x: 20, y: 20, lx: 5, ly: 5, explain: 'a' }, { n: 2, name: 'Beta', x: 80, y: 80, lx: 95, ly: 95, explain: 'b', memo: 'm' }] })

describe('desenhos com partes numeradas (RF-18)', () => {
  it('modo pergunta mostra só o "?" da parte pedida e nenhum nome', () => {
    const s = buildSvg(d, { kind: 'pergunta', n: 2 })
    expect(s).toContain('>?<')
    expect(s).not.toContain('Alfa')
    expect(s).not.toContain('Beta')
    expect(s.match(/<circle/g)).toHaveLength(2) // ponto + bolha de uma parte só
  })
  it('modo resposta mostra o nome; todos com nomes alinha para dentro nas bordas', () => {
    expect(buildSvg(d, { kind: 'resposta', n: 1 })).toContain('Alfa')
    const all = buildSvg(d, { kind: 'todos' }, { names: true })
    expect(all).toContain('text-anchor="start"') // perto da borda esquerda
    expect(all).toContain('text-anchor="end"') // perto da borda direita
    expect(all.match(/<circle/g)).toHaveLength(4)
  })
  it('sanitizador mantém o desenho e tira scripts', () => {
    const dirty = { ...d, svg: d.svg + '<script>alert(1)</script><a href="x"><circle r="1"/></a>' }
    const s = sanitizeSvg(buildSvg(dirty, { kind: 'todos' }))
    expect(s).toContain('<rect')
    expect(s).not.toContain('script')
    expect(s).not.toContain('href')
  })
  it('um cartão por parte com mediaId conteúdo#parte', () => {
    const cs = diagramCards('ct-diagrama-x', 'X', d)
    expect(cs.map((c) => c.mediaId)).toEqual(['ct-diagrama-x#1', 'ct-diagrama-x#2'])
    expect(cs[1]).toMatchObject({ back: 'Beta', mnemonic: 'm' })
    expect(parseMediaId('ct-diagrama-x#12')).toEqual({ contentId: 'ct-diagrama-x', n: 12 })
    expect(parseMediaId('qualquer')).toBeNull()
    expect(() => DiagramData.parse({ ...d, viewBox: '0 0 100 100" onload="x' })).toThrow()
  })
})
