// Stryker's TypeScript checker runs plain `tsc`, which cannot read `.vue` files. This shim
// (used only through tsconfig.stryker.json) types every `*.vue` import as a generic component so
// the checker can type-check the `.ts` files that import them. `.vue` files are not type-checked
// by the mutation run; `npm run typecheck` (vue-tsc) remains the gate for them (ADR 0010).
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}
