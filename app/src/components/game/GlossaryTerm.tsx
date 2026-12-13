import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { GLOSSARY } from '@/lib/glossary'
import { RichText } from './RichText'

/** A word with a dotted underline; hover (or tap on touch screens) explains it. */
export function GlossaryTerm({ k, children }: { k: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const t = GLOSSARY[k]
  if (!t) return <>{children}</>
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="cursor-help underline decoration-hk-green/60 decoration-dotted decoration-2 underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-hk-red"
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" sideOffset={6} className="sign pointer-events-none w-64 bg-card p-3 text-sm"
        onOpenAutoFocus={(e) => e.preventDefault()}>
        <p className="mb-1 flex items-baseline gap-2 font-bold text-hk-green">
          {t.zh && <span className="font-zh text-base">{t.zh}</span>}{t.title}
        </p>
        <p className="leading-relaxed"><RichText text={t.text} tiles /></p>
      </PopoverContent>
    </Popover>
  )
}
