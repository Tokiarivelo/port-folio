---
name: handoff
description: Terminer une séance sur The World Tree. Vérifier, cocher les tâches faites, réécrire docs/handoff.md pour que la suite puisse reprendre sans relire la conversation. À utiliser en fin de séance, en fin de phase, ou avant une opération risquée.
---

# Terminer une séance

1. **Vérifier** : `pnpm check`, et `pnpm look` si le rendu a pu changer. Noter les résultats exacts.
2. **Cocher** dans `docs/phases/` ce qui est fait et prouvé. Une tâche dont le contrôle échoue reste ouverte.
3. **Réécrire** `docs/handoff.md` (80 lignes au plus) :
   - *État* : phase en cours, ce qui marche, résultats des contrôles et leur date.
   - *Fait* : les choix pris et leurs raisons, pas la liste des fichiers.
   - *Suite* : prochaines tâches dans l'ordre, avec fichier et critère.
   - *En attente* : questions posées, ce qui n'a pas pu être vérifié.
   - *Prompt suivant* : le texte à coller pour lancer la suite, si une phase vient de finir (règle dans `workflow.md`).
4. Un piège nouveau va dans la règle du domaine (`.claude/rules/`), un choix durable dans `docs/decisions.md`.
5. Donner la ligne de reprise : « Lis docs/handoff.md et continue. » Si une phase vient de finir, donner aussi le prompt suivant, en entier.
