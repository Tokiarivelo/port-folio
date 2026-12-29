/** La langue d'une page est prête avant elle. */
export default defineNuxtRouteMiddleware((to) => loadWords(to.path));
