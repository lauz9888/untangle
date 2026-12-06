interface ServiceWorkerNavigator {
  serviceWorker?: {
    register: (url: string, options?: { scope?: string }) => Promise<unknown>
  }
}

// Registers the PWA service worker at `${baseUrl}sw.js`. Firefox rejects register() with
// InvalidStateError when the page navigates/reloads mid-registration; that is harmless (the next
// load registers again), so it is ignored. Any other failure (404, scope mismatch) is warned.
export function registerServiceWorker(nav: ServiceWorkerNavigator, baseUrl: string): void {
  if (!nav.serviceWorker) return
  nav.serviceWorker.register(`${baseUrl}sw.js`, { scope: baseUrl }).catch((err: unknown) => {
    if ((err as { name?: string } | null)?.name === 'InvalidStateError') return
    console.warn('Service worker registration failed', err)
  })
}
