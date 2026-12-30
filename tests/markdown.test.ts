import { detectInputTypes } from '../src/tools/detect'
import { getToolById } from '../src/tools/registry'
import { formatMarkdown } from '../src/tools/markdown/formatter'

it('registers a custom Markdown workspace', () => {
  expect(getToolById('markdown')?.view).toBe('custom')
})

it.each(['# План', '- [ ] тест', '~~~js\n42\n~~~', '| A | B |\n|---|---|', '[txt](https://example.org)'])('detects %s', input => {
  expect(detectInputTypes(input)[0]?.type).toBe('markdown')
})

it('preserves ordinary list detection', () => {
  expect(detectInputTypes('- один\n- два')[0].type).toBe('list')
})

it('formats Markdown without changing code', async () => {
  const result = await formatMarkdown('# План\n* тест\n\n~~~js\nlet  x=1\n~~~')
  expect(result).toContain('# План\n\n- тест')
  expect(result).toContain('let  x=1')
})
