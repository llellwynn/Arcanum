# Arcanum V1.7 — six univers originaux

Arcanum est une application web locale et installable. Le choix du personnage et les données de l’utilisateur restent propres à son navigateur. Cette copie conserve la clé de sauvegarde `arcanum-data` et garde la compatibilité avec les exports V1.1.

## Avant toute publication

1. Dans la V1.1 installée, ouvrir **Chroniques → Exporter** et conserver le fichier de sauvegarde.
2. Tester cette version sous une **origine différente** de la version en ligne (autre hôte ou port, pas seulement un autre dossier du même site). Importer une copie dans cette version de test si nécessaire. Pour vérifier hors ligne, effectuer au moins un chargement connecté avant de couper le réseau.
3. Vérifier la navigation et la saisie sur le téléphone, dans les six univers. En particulier : pouvoir atteindre **Enregistrer** dans Campagnes, reporter une seule occurrence d’un rituel fixe, annuler une suppression, et vérifier que l’Oracle ne propose pas de quête pendant une exploration.
4. Mettre à jour la version en ligne seulement après validation. Publier à la racine GitHub Pages comme pour la V1.1 ; le répertoire `push-server/` est un service séparé et **ne doit pas être publié comme site statique**. Ne jamais déposer de clés privées, fichiers de configuration secrets ou sauvegardes personnelles sur GitHub.

## Nouveautés de la V1.3

Rituels et quêtes : heure individuelle, intervalle libre pour les rituels. Alertes à l’heure programmée et à la préparation des explorations. Aucun horaire quotidien générique. Voir [le guide du mode alarme](docs/alarmes.md).

## Modifications de la V1.2

- Navigation : six entrées sur une seule rangée ; la barre ne s’empile plus quand on revient aux Campagnes, au Focus ou aux autres écrans.
- Rituels : échéances de la journée séparées des rituels à venir ; le report d’une occurrence ne décale plus le calendrier fixe.
- Annulation : vérification des actions enregistrées et possibilité de restaurer une suppression sans annuler une autre opération.
- Campagnes : objectifs multiples et progression ; conservation des campagnes anciennes.
- Chroniques : notes du Grimoire consultables, modifiables et supprimables avec confirmation.
- Explorations et Oracle : contrôle de la validation des dates à venir et prise en compte des plages occupées.

## Intégrations facultatives

- **Boîte d’entrée privée :** import local de tâches JSON sans remplacer la sauvegarde, et import Google Sheets optionnel par utilisateur. Voir [la procédure](docs/inbox.md). L’accès à Google nécessite la configuration et le consentement expliqués dans ce guide.
- **Rappels :** voir [le relais Web Push](push-server/README.md). La version statique n’envoie rien si le relais HTTPS n’est pas configuré et que l’utilisateur ne s’inscrit pas. Tester « Poubelle grise » sur un Android verrouillé avant d’annoncer la disponibilité.

## Tester la copie

Lancer depuis la racine :
```sh
python3 -m http.server 8765
```
Ouvrir http://localhost:8765/ dans un navigateur. Les tests Node n’envoient aucun rappel réel et n’accèdent à aucun compte Google :
```sh
node --test tests/core-model.test.cjs tests/inbox.test.js
npm --prefix push-server test
```
