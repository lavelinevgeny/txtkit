import JSZip from 'jszip'
import { parseMarkdown } from '../src/tools/markdown/document'
import { exportDocx } from '../src/tools/markdown/exportDocx'

async function unpack(source: string) {
  const tree = parseMarkdown(source)
  const blob = await exportDocx(tree)
  const archive = await JSZip.loadAsync(blob)
  return async (name: string) => {
    const xml = await archive.file('word/' + name)!.async('string')
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    expect(doc.querySelector('parsererror')).toBeNull()
    return doc
  }
}

describe('Markdown → Word', () => {
  it('creates editable headings, text, lists, tables and code with line breaks', async () => {
    const read = await unpack([
      '# Отчёт & данные', '', '**Раз** и *два*', '',
      '3. Начало', '   - Вложено', '4. Конец', '', '- [x] Готово', '',
      '| Имя | Балл |', '| --- | --- |', '| Ёж | 5 |', '',
      '```', 'a < b', 'b > c', '```',
    ].join('\n'))
    const doc = await read('document.xml')
    const tags = (name: string) => doc.getElementsByTagNameNS('*', name)
    expect(tags('pStyle')[0].getAttribute('w:val')).toBe('Heading1')
    expect(doc.documentElement.textContent).toContain('Отчёт & данные')
    expect(tags('b').length).toBeGreaterThan(0)
    expect(tags('i').length).toBeGreaterThan(0)
    expect(tags('numPr')).toHaveLength(3)
    expect(doc.documentElement.textContent).toContain('☑ Готово')
    expect(tags('tc')).toHaveLength(4)
    expect(tags('tbl')[0].textContent).toContain('Ёж')
    expect(tags('br')).toHaveLength(1)
    const levels = (await read('numbering.xml')).getElementsByTagNameNS('*', 'start')
    expect(Array.from(levels).some(level => level.getAttribute('w:val') === '3')).toBe(true)
  })

  it('keeps reference links and omits unsafe relationships and remote images', async () => {
    const read = await unpack([
      '[URL][ref] [Текст](javascript:alert) ![Фото](https://img.example/pic)',
      '', '[ref]: https://example.com/?a=1&b=2',
    ].join('\n'))
    const doc = await read('document.xml')
    expect(doc.documentElement.textContent).toContain('URL Текст Фото')
    const rels = await read('_rels/document.xml.rels')
    expect(Array.from(rels.querySelectorAll('[TargetMode="External"]'), rel => rel.getAttribute('Target')))
      .toEqual(['https://example.com/?a=1&b=2'])
  })
})
