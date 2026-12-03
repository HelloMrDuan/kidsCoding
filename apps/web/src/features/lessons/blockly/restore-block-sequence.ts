type BlockSnapshot = {
  type: string
  /** SYS-107: blocks inside a repeat block. */
  body?: BlockSnapshot[]
  /** OPS-060: branches inside an if block. */
  then?: BlockSnapshot[]
  else?: BlockSnapshot[]
  /** RELEASE-105 G1: otherwise branch of a story if/else block. */
  elseBody?: BlockSnapshot[]
  /** RELEASE-105 G1: second actor lane of a story parallel block. */
  bodyB?: BlockSnapshot[]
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
        const next = { ...block }
        if (block.body) next.body = keep(block.body as T[])
        if (block.then) next.then = keep(block.then as T[])
        if (block.else) next.else = keep(block.else as T[])
        if (block.elseBody) next.elseBody = keep(block.elseBody as T[])
        if (block.bodyB) next.bodyB = keep(block.bodyB as T[])
        return next
      })

  return keep(blocks)
}
