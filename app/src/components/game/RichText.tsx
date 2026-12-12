import { Fragment } from 'react'

// Renders **bold** and gives Chinese characters the Chinese font.
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
        const bold = part.startsWith('**') && part.endsWith('**')
        const body = bold ? part.slice(2, -2) : part
        const pieces = body.split(/([㐀-鿿]+)/g).map((p, j) =>
          /[㐀-鿿]/.test(p) ? <span key={j} className="font-zh">{p}</span> : <Fragment key={j}>{p}</Fragment>,
        )
        return bold ? <strong key={i} className="font-semibold">{pieces}</strong> : <Fragment key={i}>{pieces}</Fragment>
      })}
    </>
  )
}
