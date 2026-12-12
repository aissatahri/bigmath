/* BigMath FR — réglages à compléter avant publication. */
window.BIGMATH_CONFIG = {
  /* Adresse de contact affichée (confidentialité). Laisser vide pour ne rien afficher. */
  contact: "aissatahri81@gmail.com",

  /* Paiement manuel des livres PDF.
     Tant que « whatsapp » et « email » sont vides, les boutons affichent « Bientôt disponible ». */
  paiement: {
    whatsapp: "212639948246",          // format international
    email: "aissatahri81@gmail.com",   // adresse qui reçoit les commandes
    delai: "sous 24 heures", // délai d'envoi annoncé
    moyens: [
      {
        nom: "Virement bancaire",
        zone: "maroc",
        details: "Titulaire : TAHRI AISSA\nRIB : 157 570 2111180350290005 25",
        copier: "157570211118035029000525", // RIB copié par le bouton « Copier »
        copier_label: "le RIB",
      },
      {
        nom: "CashPlus / Wafacash",
        zone: "maroc",
        details: "Bénéficiaire : TAHRI AISSA\nTéléphone : 06 39 94 82 46",
        copier: "0639948246",
        copier_label: "le numéro",
      },
      {
        nom: "PayPal",
        zone: "etranger",
        devise: "eur", // montant affiché : champ « eur » de chaque livre
        details: "Compte PayPal : aissatahri81@gmail.com",
        lien: "https://paypal.me/azmicro/{eur}EUR",
        lien_label: "Payer avec PayPal",
        copier: "aissatahri81@gmail.com",
        copier_label: "l'adresse PayPal",
      },
      {
        nom: "Western Union",
        zone: "etranger",
        devise: "eur",
        details: "Bénéficiaire : TAHRI AISSA\nPays : Maroc\nFrais d'envoi à votre charge.\nEnvoyez-nous ensuite le code MTCN (10 chiffres).",
        copier: "TAHRI AISSA",
        copier_label: "le nom du bénéficiaire",
      },
    ],
  },

  /* Livres PDF proposés. */
  pdf: [
    {
      tome: "Partie 1",
      titre: "Partie 1 — Énoncés",
      prix: "49 DH",
      eur: 5, // prix PayPal en euros
      description: "Tous les exercices de la partie 1, classés par chapitre et par sous-partie, sans les solutions.",
      details: ["9 chapitres, 889 exercices", "Résumés de cours et indices", "Sommaire cliquable, 250 pages"],
    },
    {
      tome: "Partie 1",
      titre: "Partie 1 — Énoncés et corrigés détaillés",
      prix: "99 DH",
      eur: 10,
      description: "La partie 1 complète : chaque exercice suivi de son corrigé rédigé pas à pas, avec les figures.",
      details: ["9 chapitres, 889 exercices corrigés", "Résumés de cours, indices et figures", "Sommaire cliquable, 760 pages"],
    },
    {
      tome: "Partie 2",
      titre: "Partie 2 — Énoncés",
      prix: "49 DH",
      eur: 5, // prix PayPal en euros
      description: "Logarithme, exponentielle, calcul intégral et équations différentielles : tous les exercices de la partie 2, classés par objectif, sans les solutions.",
      details: ["6 chapitres, 791 exercices", "Problèmes de synthèse type examen", "Résumés de cours et indices", "Sommaire cliquable, 237 pages"],
    },
    {
      tome: "Partie 2",
      titre: "Partie 2 — Énoncés et corrigés détaillés",
      prix: "99 DH",
      eur: 10,
      description: "La partie 2 complète : chaque exercice suivi de son corrigé rédigé pas à pas, avec les figures.",
      details: ["6 chapitres, 791 exercices corrigés", "Problèmes de synthèse type examen", "Résumés de cours, indices et figures", "Sommaire cliquable, 923 pages"],
    },
  ],

  /* Compteur de visiteurs privé (Cloudflare Web Analytics, sans cookie).
     Coller ici le « token » donné par Cloudflare ; laisser vide pour désactiver. */
  statistiques: {
    cloudflare: "6c2feaa66f844abd82df44c679c5281a",
  },

  /* Google AdSense : identifiant éditeur (ca-pub-XXXXXXXXXXXXXXXX) et identifiants des blocs d'annonces.
     Laisser vide pour ne pas afficher de publicité. */
  adsense: {
    client: "ca-pub-6047621499253528",
    slots: { home: "", chapter: "", exercise: "" },
  },
};
