import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')

// Service worker registration (vite-plugin-pwa is configured with injectRegister: false so the
// generated registerSW.js, which has no rejection handler, isn't used). Firefox rejects
// register() with InvalidStateError when the page navigates/reloads mid-registration; that is
// harmless (the next load registers again), so it must not surface as an uncaught error.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .catch(() => {})
  })
}
