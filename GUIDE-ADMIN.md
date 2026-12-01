# Tableau de bord Côme Tchigan — guide du gérant

## Comment ça marche

1. Le client choisit ses plats sur **menu.html**, puis indique son nom et son téléphone et clique sur **Envoyer ma commande**.
2. La commande arrive **en direct** sur le tableau de bord (**admin.html**), avec une sonnerie, une alerte du navigateur et un compteur rouge.
3. Le gérant clique sur **Valider la commande** (le client voit « Commande validée ✅ »), puis **En préparation**, puis **Commande prête** (ou **Partie en livraison**). Il peut aussi envoyer un message libre (« Prête dans 20 min »…).
4. Le client suit sa commande sur **suivi.html** : la page se met à jour toute seule et il reçoit une **notification** à chaque étape.

Le tableau de bord sert aussi à :

- **modifier la carte** : ajouter ou supprimer des plats, changer les prix, marquer un plat comme « Épuisé ». Le site est mis à jour immédiatement ;
- **fermer les commandes en ligne**, par exemple quand le restaurant est complet ou fermé, avec un message pour les clients.

## QR codes sur les tables

1. Dans le tableau de bord, cliquez sur **QR codes des tables** (menu de gauche), ou ouvrez `qr-tables.html`.
2. Indiquez le numéro de la première et de la dernière table, puis cliquez sur **Imprimer** (6 cartes par feuille A4). Le bouton **PNG** télécharge une image haute résolution pour un imprimeur.
3. Le client scanne le QR code : le menu s'ouvre avec **« Sur place »** et **son numéro de table déjà rempli**. Il choisit ses plats, donne son nom et envoie la commande.
4. La commande arrive sur le tableau de bord avec la sonnerie et une notification qui indique **le numéro de la table**.

Testez un QR code avec votre téléphone avant de tout imprimer.

## Paiement et reçus

1. **Réglage, une seule fois** : dans **Réglages**, puis **Paiement Mobile Money**, saisissez le numéro qui reçoit les paiements (MTN MoMo ou Moov Money) et le nom du titulaire. Sans numéro, le client ne voit que le paiement en espèces.
2. Une fois la commande validée, le client voit **« Payer ma commande »** sur sa page de suivi. Il choisit :
   - **Espèces** : il appuie sur « Je paie en espèces » et un serveur vient encaisser ;
   - **Mobile Money** : il envoie le montant au numéro affiché, écrit le nom de la personne qui a envoyé l'argent et appuie sur « J'ai payé ». Sur le tableau de bord, comparez ce nom avec celui du message « Transfert reçu » de votre téléphone avant de valider.
3. Sur le tableau de bord, la commande affiche **« 💰 Paiement à valider »**, avec une sonnerie et une alerte. Vérifiez que l'argent est bien arrivé, puis cliquez sur **Valider le paiement**. Le montant est toujours le total de la commande. Vous pouvez cocher « Imprimer le reçu tout de suite ».
4. Le client reçoit aussitôt **son reçu** sur son téléphone et peut le **télécharger en PDF**.
5. Si le client paie directement à la caisse sans passer par son téléphone, cliquez sur **Encaisser et faire le reçu** sur la commande.
6. Le bouton **Imprimer le reçu** ouvre un ticket au format 80 mm (imprimante de caisse), ou A4 sur une imprimante normale.

Le gérant peut annuler un paiement validé par erreur (flèche ↺ à côté du reçu).

⚠️ **Règles Firebase à mettre à jour** : pour que le client puisse signaler son paiement et que les employés puissent valider un paiement, recopiez le nouveau contenu de `firestore.rules` dans **Firestore Database → Règles**. Remplacez **gerant@exemple.com** par l'e-mail du gérant, puis cliquez sur **Publier**. Le gérant, lui, peut valider les paiements même sans cette mise à jour.

## Bilan du mois (onglet « Bilan », gérant uniquement)

1. Ouvrez l'onglet **Bilan** : les 12 mois de l'année s'affichent. Les flèches changent d'année.
2. Cliquez sur un mois pour voir :
   - le **chiffre d'affaires du mois**, le nombre de commandes payées, le panier moyen, la moyenne par jour ouvert et le meilleur jour ;
   - la répartition **Espèces / Mobile Money / Carte** ;
   - un **graphique jour par jour** (survolez ou touchez une barre pour voir le détail) ;
   - le **tableau de chaque jour** (commandes, espèces, Mobile Money, carte, total) avec le **total du mois** en bas.
3. **Imprimer le bilan** imprime uniquement le mois affiché. Choisissez « Enregistrer en PDF » pour le garder.

Règles de calcul :

- Le chiffre d'affaires compte les **paiements validés** (reçus), au jour du paiement. Une commande annulée ou non encaissée n'est pas comptée.
- Une journée va de **5 h du matin à 5 h le lendemain** : une commande payée à 1 h du matin compte pour la veille.
- Les commandes servies **sans paiement enregistré** sont signalées en orange au-dessus du graphique, avec leur liste, pour ne rien oublier. Encaissez-les depuis « Commandes → Toutes » : elles s'ajoutent alors au bilan.

## Comptes des employés (onglet « Équipe »)

Le gérant peut créer un compte pour chaque employé depuis l'onglet **Équipe** du tableau de bord : nom, **numéro de téléphone** et mot de passe. L'employé se connecte ensuite avec **son numéro de téléphone** et ce mot de passe. Le gérant, lui, continue de se connecter avec son e-mail.

| | Gérant | Employé |
|---|---|---|
| Voir les commandes, les valider, faire avancer les étapes | ✅ | ✅ |
| Envoyer un message au client, refuser ou annuler une commande | ✅ | ✅ |
| Supprimer définitivement une commande | ✅ | ❌ |
| Voir le chiffre du jour | ✅ | ❌ |
| Modifier la carte et les prix | ✅ | ❌ |
| Ouvrir ou fermer les commandes en ligne, réglages | ✅ | ❌ |
| Créer, désactiver ou supprimer des comptes | ✅ | ❌ |

- **Désactiver** un compte (icône cadenas) bloque immédiatement l'accès. On peut le réactiver plus tard.
- **Supprimer** un compte retire tous ses droits. Avec Firebase, l'identifiant de connexion reste dans **Authentication → Users** mais n'a plus accès à rien. Vous pouvez l'y effacer si vous le souhaitez.
- Un employé qui a oublié son mot de passe : changez-le dans la console Firebase (**Authentication → Users**). Il y apparaît sous la forme `229XXXXXXXXXX@equipe.come-tchigan.local`, un identifiant interne fabriqué à partir de son numéro.

Adresse du tableau de bord une fois le site en ligne :
`https://come-tchigan-site.vercel.app/admin.html` (remplacez par l'adresse que Vercel vous a donnée)

---

## Mode démo (activé tant que Firebase n'est pas branché)

- Gérant : laissez l'e-mail vide et tapez le mot de passe **admin**.
- Employé : numéro de téléphone et mot de passe créés dans l'onglet **Équipe**. En mode démo, ces comptes n'existent que dans ce navigateur.
- Les commandes restent **dans le navigateur** : pour tester, ouvrez le site et le tableau de bord dans deux onglets du **même** navigateur.
- ⚠️ En mode démo, le gérant ne reçoit **pas** les commandes passées depuis le téléphone d'un client. Il faut brancher Firebase avant d'annoncer la commande en ligne.

---

## Brancher Firebase (gratuit, environ 15 minutes)

Firebase est le service de Google qui stocke les commandes et les transmet en temps réel. L'offre gratuite (formule « Spark ») suffit largement pour un restaurant.

### 1. Créer le projet

1. Allez sur <https://console.firebase.google.com> et connectez-vous avec un compte Google.
2. Cliquez sur **Créer un projet** et nommez-le, par exemple `come-tchigan`. Google Analytics n'est pas nécessaire.

### 2. Créer la base de données

1. Dans le menu, choisissez **Firestore Database**, puis **Créer une base de données**.
2. Emplacement : `eur3 (europe-west)`, le plus proche du Bénin.
3. Choisissez le **mode production**.
4. Ouvrez l'onglet **Règles** et remplacez tout le contenu par celui du fichier `firestore.rules`.
5. Dans ce texte, remplacez **gerant@exemple.com** par l'e-mail du gérant, puis cliquez sur **Publier**.

### 3. Créer le compte du gérant

1. Dans le menu, choisissez **Authentication**, puis **Commencer**.
2. Activez la méthode **Adresse e-mail/Mot de passe**.
3. Dans l'onglet **Users**, cliquez sur **Ajouter un utilisateur**. Saisissez le **même e-mail** que dans les règles et choisissez un mot de passe solide.
4. Dans l'onglet **Settings**, puis **Domaines autorisés**, cliquez sur **Ajouter un domaine** et saisissez l'adresse Vercel du site, sans `https://` (par exemple `come-tchigan-site.vercel.app`). Ajoutez aussi votre propre nom de domaine si vous en avez un.

### 4. Relier le site

1. Ouvrez l'icône ⚙️, puis **Paramètres du projet**. Dans **Vos applications**, cliquez sur l'icône **Web `</>`**, donnez un nom à l'application, puis validez.
2. Firebase affiche un bloc `const firebaseConfig = { ... }`. Copiez les valeurs dans `firebase-config.js` :

```js
window.FIREBASE_CONFIG = {
  apiKey: "AIza…",
  authDomain: "come-tchigan.firebaseapp.com",
  projectId: "come-tchigan",
  storageBucket: "come-tchigan.appspot.com",
  messagingSenderId: "…",
  appId: "…"
};
```

3. Publiez le site. Le tableau de bord demandera alors l'e-mail et le mot de passe du gérant.

Ces valeurs ne sont pas secrètes : la protection vient des règles de l'étape 2. Seul l'e-mail du gérant peut modifier la carte, les réglages et l'équipe. Les employés créés dans l'onglet **Équipe** peuvent seulement lire les commandes et changer leur statut.

⚠️ Ne créez **pas** les comptes employés dans la console Firebase : passez par l'onglet **Équipe**. Un compte créé seulement dans la console, sans fiche employé, serait considéré comme un gérant par l'écran, même si les règles lui refusent tout accès.

---

## Conseils d'utilisation

- Ouvrez **admin.html** sur la tablette ou le téléphone de la caisse et **laissez la page ouverte**. Cliquez une fois sur la cloche 🔔 pour autoriser les alertes.
- La sonnerie se répète toutes les 20 secondes tant qu'une commande n'est pas validée. On peut la couper avec le bouton 🔊.
- Les clients sont prévenus tant que leur page de suivi est ouverte, même en arrière-plan. Si le client a fermé le site, il voit l'état de sa commande dès qu'il revient sur n'importe quelle page du site.
- Le bouton WhatsApp reste disponible pour les clients qui préfèrent commander par message.
- Le total affiché est un **total estimé**, calculé avec les prix de la carte au moment de la commande.
