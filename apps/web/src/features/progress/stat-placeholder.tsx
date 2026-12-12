/**
 * OPS-092: loading placeholder for owner-scoped statistics.
 *
 * Reuses the existing V2 loading affordance (`kc-btn-spinner` + aria-busy,
 * the same pattern the shared Button uses) so an unconfirmed owner shows
 * "still loading" instead of a fake zero. Layout is untouched: callers keep
 * their existing element and swap only the number for this placeholder.
 */
export function StatPlaceholder() {
  return (
    <span aria-busy="true" data-testid="stat-loading">
      <span className="kc-btn-spinner" aria-hidden="true" />
      <span className="sr-only">加载中</span>
    </span>
  )
}
