import { Tile } from './Tile'

/** Every tile at every size. Open the app with ?specimen to see it. */
export function TileSpecimen() {
  const rows = [[0, 9], [9, 18], [18, 27], [27, 34], [34, 42]]
  return (
    <main className="flex flex-col gap-6 bg-background p-6">
      {(['md', 'sm', 'xs', 'inline'] as const).map((size) => (
        <section key={size} className="flex flex-col gap-3">
          <h2 className="text-sm uppercase">{size}</h2>
          {rows.map(([a, b]) => (
            <div key={a} className="flex flex-wrap gap-1">
              {Array.from({ length: b - a }, (_, i) => <Tile key={i} tile={a + i} size={size} />)}
            </div>
          ))}
        </section>
      ))}
    </main>
  )
}
