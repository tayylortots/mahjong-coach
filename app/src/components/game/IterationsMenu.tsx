import { Check, ChevronDown } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/*
 * Earlier design iterations, each a frozen build of a tagged commit
 * (see scripts/build-iterations.sh). They open as separate pages with a bar to come back.
 */
export const ITERATIONS = [
  { slug: '1-original', name: 'Original', note: 'Warm neutrals, clay accent' },
  { slug: '2-hk-palette', name: 'HK palette', note: 'Teal, raspberry and salmon tokens' },
]

export function IterationsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-hk-green hover:text-hk-red focus-visible:outline-2 focus-visible:outline-ring">
        Design iterations <ChevronDown className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Design iterations</DropdownMenuLabel>
        <DropdownMenuItem disabled className="opacity-100">
          <Check className="text-primary" />
          <span className="flex flex-col">
            <span>HK signage (current)</span>
            <span className="text-xs text-muted-foreground">Signboard green, vermilion, seals</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {ITERATIONS.map((it) => (
          <DropdownMenuItem key={it.slug} asChild>
            <a href={`./iterations/${it.slug}/index.html`} className="pl-8">
              <span className="flex flex-col">
                <span>{it.name}</span>
                <span className="text-xs text-muted-foreground">{it.note}</span>
              </span>
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
