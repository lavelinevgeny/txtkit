// @vitest-environment node
import mermaid from 'mermaid'

it('renders Cyrillic labels as SVG text for PNG export', async () => {
  mermaid.initialize({ startOnLoad: false, theme: 'dark', deterministic: true })
  const { svg } = await mermaid.render('test-export', 'graph TD\n A[Начало] --> B[Конец]')
  expect(svg).toContain('Начало')
  expect(svg).toContain('<text')
  expect(svg).not.toContain('<foreignObject')
})
