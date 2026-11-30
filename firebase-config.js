/* =========================================================
   CONNEXION À LA BASE DE DONNÉES (Firebase)
   ---------------------------------------------------------
   Tant que FIREBASE_CONFIG vaut null, le site fonctionne en
   « mode démo » : les commandes restent dans le navigateur
   (pratique pour tester, mais le gérant ne les reçoit pas
   sur un autre appareil).

   Pour passer en mode réel, suivez GUIDE-ADMIN.md puis
   collez ici la configuration donnée par Firebase, par ex. :

   window.FIREBASE_CONFIG = {
     apiKey: "AIza...",
     authDomain: "come-tchigan.firebaseapp.com",
     projectId: "come-tchigan",
     storageBucket: "come-tchigan.appspot.com",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abc123"
   };

   (Ces valeurs ne sont pas secrètes : la sécurité est assurée
   par les règles de firestore.rules.)
   ========================================================= */
window.FIREBASE_CONFIG = null;
