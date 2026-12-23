# V1.3.1 — Rappels aux heures programmées

- Rituels et quêtes : date et heure facultative ; intervalle libre en jours pour les rituels. Sans heure, aucun rappel ; les anciens rappels fixes sont retirés. Le calendrier fixe conserve sa cadence même après un report ; la récurrence depuis la réalisation est recalculée après validation. Les sauvegardes V1.1/V1.2 restent lisibles.
- Dans Quêtes, Rituels ou Explorations, ouvrir **Alarmes**, cocher **Activer les rappels programmés** et, si souhaité, **Mode alarme**, puis enregistrer. L'heure de préparation d'une exploration est son début moins la préparation et le trajet, y compris si elle tombe la veille.
- **Tester l'alerte** permet de vérifier l'affichage et la notification système sans créer de tâche fictive. La sonnerie dépend du réglage de notification choisi sur Android (Arcanum ou Chrome), du volume et du mode Ne pas déranger.
- Quand l'application est ouverte, une alerte visuelle reste affichée jusqu'à fermeture. Les notifications Web Push renforcées demandent de rester visibles et utilisent le son système, selon le navigateur et les paramètres mobiles.
- En arrière-plan et écran verrouillé, un relais Web Push actif et une connexion sont nécessaires ; les horaires sont renouvelés quand l'application est utilisée, dans la limite de 60 rappels / 35 jours. Une application web ne peut pas programmer une alarme exacte native ni en imposer la sonnerie ou le plein écran. Pour ces fonctions, un véritable client Android (AlarmManager, permission utilisateur) est nécessaire.
- Les données personnelles restent dans le navigateur. Le relais reçoit catégories et horaires, pas les noms. Ne jamais déposer une sauvegarde ou un secret sur GitHub.

Test local : `node --test alarmes.test.cjs`.