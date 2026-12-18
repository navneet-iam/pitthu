// A reload restarts the show. Returning from Pitthu keeps the previous library state.
export function isReload() {
  return performance.getEntriesByType('navigation')[0]?.type === 'reload'
}
