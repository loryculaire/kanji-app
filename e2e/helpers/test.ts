// Point d'entrée des tests e2e : comme '@playwright/test', mais le tirage au sort de l'app est figé.
// L'ordre des nouvelles cartes et de la révision libre est aléatoire ; avec un tirage constant, il
// redevient celui du contenu, ce que supposent les scénarios. `e2e/random-order.spec.ts` vérifie
// le vrai hasard et importe donc '@playwright/test' directement.
import { test as base } from '@playwright/test';

export * from '@playwright/test';

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => {
      Math.random = () => 0;
    });
    await use(context);
  },
});
