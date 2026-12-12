import { useState } from 'react'
import { Check, ChevronDown, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { MJ, type Rules } from '@/lib/mj'

/** "New game" opens a menu of table rules; picking one starts the game. */
export function NewGameMenu({ lastId, onStart }: { lastId: string; onStart: (rules: Rules) => void }) {
  const [open, setOpen] = useState(false)
  const [cMin, setCMin] = useState(1)
  const [cMax, setCMax] = useState(13)
  const [cFlowers, setCFlowers] = useState(true)
  const start = (r: Rules) => { setOpen(false); onStart(r) }
  const zh: Record<string, string> = { beginner: '新手', classic: '標準', short: '短局' }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="lg" className="w-full bg-hk-red hover:bg-hk-red/90 [--primary:var(--hk-red)]">
          <Plus /> New game <span className="font-zh">開局</span>
          <ChevronDown className={cn('ml-auto size-4 transition-transform', open && 'rotate-180')} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="sign w-72 bg-card p-2">
        <p className="px-2 pt-1 pb-2 text-xs font-bold text-hk-green"><span className="font-zh">規則</span> Pick the table rules</p>
        <ul className="flex flex-col">
          {Object.values(MJ.RULE_PRESETS).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => start(MJ.makeRules(p.id))}
                className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-hk-green/10 focus-visible:outline-2 focus-visible:outline-hk-red"
              >
                <span className="seal seal-green mt-0.5 size-8 shrink-0 font-zh text-[11px] font-bold">{zh[p.id]}</span>
                <span className="flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-bold">{p.name}
                    {lastId === p.id && <Check className="size-3.5 text-hk-green" aria-label="Last used" />}
                  </span>
                  <span className="block text-xs text-muted-foreground">{p.blurb}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <Collapsible className="mt-1 border-t border-dashed border-hk-green/40 pt-1">
          <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-hk-green/10 focus-visible:outline-2 focus-visible:outline-hk-red">
            <span className="seal mt-0.5 size-8 shrink-0 font-zh text-[11px] font-bold">自訂</span>
            <span className="flex-1">
              <span className="flex items-center gap-1.5 text-sm font-bold">Custom
                {lastId === 'custom' && <Check className="size-3.5 text-hk-green" aria-label="Last used" />}
              </span>
              <span className="block text-xs text-muted-foreground">Set your own minimum, cap and flowers.</span>
            </span>
            <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-3 px-2 pt-2 pb-1 text-sm">
            <Label className="flex items-center justify-between font-normal">Minimum faan to win
              <Input type="number" min={0} max={8} value={cMin} onChange={(e) => setCMin(Math.max(0, Math.min(8, Number(e.target.value) || 0)))} className="h-9 w-16 text-base" />
            </Label>
            <Label className="flex items-center justify-between font-normal">Faan cap
              <NativeSelect value={cMax} onChange={(e) => setCMax(Number(e.target.value))}>
                {[8, 10, 13].map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
              </NativeSelect>
            </Label>
            <Label className="flex items-center justify-between font-normal">Flowers
              <Switch checked={cFlowers} onCheckedChange={setCFlowers} />
            </Label>
            <Button size="lg" className="w-full bg-hk-red hover:bg-hk-red/90 [--primary:var(--hk-red)]"
              onClick={() => start(MJ.makeRules('classic', { id: 'custom', name: 'Custom', minFaan: cMin, maxFaan: cMax, flowers: cFlowers, botSkill: cMin === 0 ? 'easy' : 'normal' }))}>
              Start custom game
            </Button>
          </CollapsibleContent>
        </Collapsible>
      </PopoverContent>
    </Popover>
  )
}
