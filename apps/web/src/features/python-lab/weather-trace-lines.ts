import { StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'
import type { BranchStep } from './use-temperature-python'

export const showWeatherTrace = StateEffect.define<readonly BranchStep[]>()

export const weatherTraceLines = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(current, transaction) {
    if (transaction.docChanged) return Decoration.none
    for (const effect of transaction.effects) {
      if (!effect.is(showWeatherTrace)) continue
      return Decoration.set(effect.value.flatMap(step => {
        if (step.line > transaction.newDoc.lines) return []
        return [Decoration.line({ attributes: {
          class: 'kc-weather-trace-line',
          'data-branch-result': step.kind === 'else' ? 'else' : String(step.value),
          'data-source-line': String(step.line),
        } }).range(transaction.newDoc.line(step.line).from)]
      }), true)
    }
    return current
  },
  provide: field => EditorView.decorations.from(field),
})
