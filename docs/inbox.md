# Boîte de quêtes privée (format v1)

La boîte sert uniquement à **ajouter** de nouvelles quêtes. Elle n’exporte pas ton Grimoire ni tes quêtes existantes, ne marque rien dans la feuille et n’accorde à personne l’accès à Arcanum. Un identifiant déjà importé est ignoré sur cet appareil, même si sa ligne a changé. Donne un identifiant unique à chaque nouvelle quête. Ne réutilise jamais l’identifiant d’une quête supprimée.

## Sans Google : importer un fichier JSON

Un assistant peut préparer un fichier comme celui-ci. Dans Arcanum, ouvre **Boîte de quêtes**, puis **Importer un fichier JSON**. Le fichier ne quitte pas ton appareil.

```json
{
  "version": 1,
  "tasks": [
    {
      "id": "quest-20270112-a1",
      "title": "Préparer le planning des répétitions",
      "due": "2027-01-12",
      "minutes": 25,
      "category": "Créativité"
    }
  ]
}
```

- `id` : obligatoire, unique et stable, 1 à 100 caractères ASCII (lettres, chiffres, point, tiret, soulignement, deux-points), commençant par une lettre ou un chiffre. Un UUID convient.
- `title` : obligatoire, 1 à 200 caractères, sur une ligne.
- `due` : date au format `AAAA-MM-JJ` ou vide pour aujourd’hui.
- `minutes` : entier de 1 à 720, ou 15 par défaut.
- `category` : Foyer, Familiers, Vitalité, Administration, Artisanat, Créativité ou Carrière. Administration par défaut.
- Maximum 500 tâches (et 1 Mio par fichier JSON). Une ligne invalide bloque l’import sans modification. Deux lignes identiques avec le même ID ne comptent qu’une fois ; deux lignes différentes avec le même ID doivent être corrigées.

## Option avancée : feuille Google privée

Chaque personne utilise une feuille dédiée dans **son propre compte** et garde le partage général sur **Restreint**, sans publication sur le Web. Aucun accès aux autres documents personnels à relier dans Arcanum. Un même client OAuth Web peut servir à plusieurs personnes, mais chacune sélectionne sa propre feuille après consentement.

1. Crée un fichier Google Sheets avec un onglet nommé exactement `Inbox`. Laisse au moins 502 lignes dans la grille. La ligne 1 doit contenir exactement ces cinq en-têtes dans les colonnes A à E : `id`, `title`, `due`, `minutes`, `category`. Mets au moins les colonnes A et C en texte brut. Arcanum lit jusqu’à la ligne 502 pour détecter si le lot dépasse les 500 tâches ; **n’écris rien après la ligne 501**. Une fois un lot vérifié dans Arcanum, tu peux retirer ses lignes de la feuille pour faire de la place.
2. Configure un projet Google Cloud avec Drive API, Google Picker API et Google Sheets API, puis un écran de consentement OAuth en activant la portée `https://www.googleapis.com/auth/drive.file` (par fichier, pas l’ensemble de Drive). Crée un client OAuth **Application Web** pour l’origine exacte de l’application, par exemple `https://llellwynn.github.io` (sans `/Arcanum/`), et une clé API navigateur limitée au Picker et aux référents nécessaires (l’origine de l’application et `https://docs.google.com/*`, selon le [guide Google Picker](https://developers.google.com/workspace/drive/picker/guides/web-picker-sample)). Utilise le **numéro** numérique du même projet pour Picker. En mode test externe, ajoute les comptes de test autorisés ; une mise à disposition plus large peut demander une publication ou validation OAuth selon la configuration Google. Rien ici ne crée de projet, de compte, ni de service payant ; vérifier les quotas et exigences du projet avant de le mettre en service.
3. Dans **Boîte de quêtes → Relier une feuille Google privée**, renseigne l’ID public du client, la clé publique du navigateur et le numéro du projet. Ne colle aucun secret OAuth, mot de passe, clé de compte de service ni jeton. Lors du premier clic, l’app charge les bibliothèques officielles Google Identity Services et Picker, puis demande un second clic pour ouvrir la fenêtre de connexion. Sur Android, ouvrir la version Web dans Chrome si le navigateur intégré ou le raccourci PWA bloque cette fenêtre. Connecte le compte qui possède la feuille et choisis le fichier dans le sélecteur. Reconnecte-toi et choisis ta feuille à nouveau si tu changes de compte.
4. Si ton assistant sait écrire dans Sheets, donne-lui uniquement le fichier dédié à utiliser et autorise-le **séparément** sur ton propre compte. Dis-lui d’ajouter des lignes dans l’onglet `Inbox` avec l’identifiant stable, sans éditer ou supprimer les anciennes. Avec l’API Google, utilise la saisie `RAW` pour que les titres et dates ne soient pas interprétés comme des formules. Le connecteur de l’assistant n’est pas créé par Arcanum, et ses autorisations peuvent être différentes ; faute de connecteur adéquat, utilise le fichier JSON.
5. Avec une session Google encore active dans Arcanum, clique sur **Importer de la feuille**. Arcanum ne lit que l’onglet dédié et ne fait qu’une lecture (`GET`), même si la portée Google permet à l’application d’agir sur un fichier sélectionné. Pas de connexion Google ni d’import en arrière-plan. Décocher ou modifier une ligne n’affecte pas les quêtes déjà importées.

Seules la configuration publique et la référence du fichier sont mémorisées dans le navigateur. Le jeton d’accès reste en mémoire et disparaît au rechargement ; il faut alors se reconnecter. L’option **Oublier la feuille** efface sa référence et la session locale, pas les droits Google existants : pour révoquer l’autorisation, utilise les paramètres de sécurité de ton compte Google. N’utilise pas d’appareil partagé sans profil de navigateur séparé : les quêtes et notes d’Arcanum restent sur l’appareil.

Tests locaux du contrat et de la requête : `node --test tests/inbox.test.js`. Vérifier en conditions réelles avec un client Google OAuth configuré avant de promettre le parcours Google à d’autres utilisateurs.
