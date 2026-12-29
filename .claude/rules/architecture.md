# Architecture

Un site **statique** : Nuxt génère du HTML, le décor 3D s'ajoute par-dessus. Pas de serveur, pas d'API, pas de base.

```
app/data/portfolio.ts   le contenu (une « fleur » = une entrée). Seule source des textes, liens et images.
app/data/en.ts          sa traduction, servie sous /en
app/pages, components   le HTML. Complet et lisible sans WebGL.
app/engine/             la 3D. TypeScript + three, sans Vue ni Nuxt.
app/sound/              le son. Web Audio, sans Vue ni Nuxt ; chargé quand le visiteur le met.
public/                 ce qui est servi tel quel
scripts/                outils (contrôle, captures, Blender)
```

- **Le moteur ne connaît pas Vue** (ESLint le bloque). `WorldStage.vue` est le seul point de contact, par `openWorld()` et l'interface `World`. Le moteur vit dans un worker quand le navigateur le permet (D40), dans la page sinon ; `?fil=page` force ce second cas.
- **La route est l'état.** La fleur ouverte est `/fleur/<id>`. Ne pas doubler cet état dans un store : lien partageable, bouton Retour et référencement en dépendent.
- **Le moteur se charge à la demande**, une fois la page affichée. `three` n'apparaît jamais dans le JavaScript initial (`pnpm check:bundle` échoue sinon).
- **Chaque page porte sa politique de sécurité** (`modules/publication.ts`) : un script, une image ou un appel venus d'ailleurs sont refusés. Tout se sert d'ici.
- **Le HTML d'abord.** Toute information du décor existe aussi en HTML ; le décor n'est jamais le seul chemin vers un contenu.
- Une dépendance de plus doit valoir son poids. Déjà écartés : TresJS, GSAP, Pinia, Tailwind (`docs/decisions.md`).
- Quand un backend sera demandé, il aura sa propre phase. Ne rien préparer pour lui d'ici là.
