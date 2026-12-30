import { format } from 'prettier/standalone'
import markdown from 'prettier/plugins/markdown'

export function formatMarkdown(source: string) {
  return format(source, {
    parser: 'markdown',
    plugins: [markdown],
    proseWrap: 'preserve',
    embeddedLanguageFormatting: 'off',
  })
}
