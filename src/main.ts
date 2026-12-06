import { createApp } from 'vue'
import App from './App.vue'
import { registerServiceWorker } from './composables/registerServiceWorker'

createApp(App).mount('#app')

// vite-plugin-pwa is configured with injectRegister: false (its generated registerSW.js has no
// rejection handler), so registration happens here, in production builds only.
if (import.meta.env.PROD) {
  window.addEventListener('load', () => registerServiceWorker(navigator, import.meta.env.BASE_URL))
}
