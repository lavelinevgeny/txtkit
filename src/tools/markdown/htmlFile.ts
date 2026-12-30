import styles from './article.css?inline'
import type { Locale } from '../../store/useStore'

export function htmlFile(sanitizedHtml: string, locale: Locale) {
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Markdown · txtkit</title>
<style>body{margin:0} @page{size:A4;margin:18mm} ${styles}</style>
</head>
<body><article class="md-article">${sanitizedHtml}</article></body>
</html>`
}
