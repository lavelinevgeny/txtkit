import { getTables, parseMarkdown, renderHtml, tableCsv } from '../src/tools/markdown/document'

function preview(text: string) {
  const section = document.createElement('section')
  section.innerHTML = renderHtml(parseMarkdown(text))
  return section
}

describe('Markdown preview', () => {
  it('renders GFM, preserving Cyrillic and literal code', () => {
    const article = preview('# Отчёт\n\n- [x] ~~готово~~\n\n```html\n<script>\n```')
    expect(article.querySelector('h1')).toHaveTextContent('Отчёт')
    expect(article.querySelector('del')).toHaveTextContent('готово')
    expect(article.querySelector('input')).toBeChecked()
    expect(article.querySelector('input')).toBeDisabled()
    expect(article.querySelector('pre code')).toHaveTextContent('<script>')
    expect(article.querySelector('script')).toBeNull()
  })

  it('keeps link text and image descriptions without scripts, raw HTML or remote images', () => {
    const article = preview([
      '<img src=x onerror=alert(1)>',
      '[Нельзя](javascript:alert(1)) [Можно](https://example.org)',
      '![Первая](https://example.org/img) ![Вторая][img]',
      '[img]: https://example.org/img2',
    ].join('\n\n'))
    expect(article.querySelector('img, [src], [onerror]')).toBeNull()
    expect(article).toHaveTextContent('Первая Вторая')
    expect(article).toHaveTextContent('Нельзя Можно')
    expect(article.querySelectorAll('a[href]')).toHaveLength(1)
    expect(article.querySelector('a[href]')).toHaveAttribute('href', 'https://example.org')
  })

  it('keeps footnote references linked to their destinations', () => {
    const article = preview('Примечание[^1]\n\n[^1]: Текст')
    const ref = article.querySelector('sup a')!
    expect(article.querySelector(ref.getAttribute('href')!)).toHaveTextContent('Текст')
  })
})

describe('Markdown tables', () => {
  it('finds tables in order, ignores code, quotes CSV and follows GFM column counts', () => {
    const root = parseMarkdown([
      '> Имя | Код\n> --- | ---\n> **Иван** | `1,"2"`\n> Анна |\n> а | б | в',
      '```\na | b\n--- | ---\n```',
      'A | B\n--- | ---\n1 | 2',
    ].join('\n\n'))
    const tables = getTables(root)
    expect(tables).toHaveLength(2)
    expect(tableCsv(tables[0])).toBe('\uFEFF"Имя","Код"\r\n"Иван","1,""2"""\r\n"Анна",""\r\n"а","б"')
    expect(tableCsv(tables[1])).toContain('"1","2"')
  })

  it('escapes spreadsheet formula prefixes even after removing Markdown formatting', () => {
    const [table] = getTables(parseMarkdown('**=2+2** | @x\n---|---\n+1 | -2\n`  =1` | обычное'))
    expect(tableCsv(table)).toBe(`\uFEFF"'=2+2","'@x"\r\n"'+1","'-2"\r\n"'  =1","обычное"`)
  })
})
