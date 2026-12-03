type BlockSnapshot = {
  type: string
  /** SYS-107: blocks inside a repeat block. */
  body?: BlockSnapshot[]
  /** OPS-060: branches inside an if block. */
  then?: BlockSnapshot[]
  else?: BlockSnapshot[]
}

export function restoreBlockSequence<T extends BlockSnapshot>(
  blocks: T[],
  allowedBlocks: string[],
): T[] {
  const allowed = new Set(allowedBlocks)
  const keep = (list: T[]): T[] =>
    list
      .filter((block) => allowed.has(block.type))
      .map((block) => {
        let next = block
        if (block.body) next = { ...next, body: keep(block.body as T[]) }
        if (block.then) next = { ...next, then: keep(block.then as T[]) }
        if (block.else) next = { ...next, else: keep(block.else as T[]) }
        return next
      })

  return keep(blocks)
}
