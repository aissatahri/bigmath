/* BigMath FR — réglages à compléter avant publication. */
window.BIGMATH_CONFIG = {
  /* Adresse de contact affichée (confidentialité). Laisser vide pour ne rien afficher. */
  contact: "",

  /* Paiement manuel des livres PDF.
     Tant que « whatsapp » et « email » sont vides, les boutons affichent « Bientôt disponible ». */
  paiement: {
    whatsapp: "",            // À REMPLIR : numéro au format international sans « + », ex. "212612345678"
    email: "",               // À REMPLIR (facultatif) : adresse qui reçoit les commandes
    delai: "sous 24 heures", // délai d'envoi annoncé
    moyens: [
      {
        nom: "Virement bancaire",
        details: "Banque : À REMPLIR\nTitulaire : À REMPLIR\nRIB : À REMPLIR",
        copier: "",          // À REMPLIR : le RIB seul (24 chiffres), copié par le bouton « Copier »
        copier_label: "le RIB",
      },
      {
        nom: "CashPlus / Wafacash",
        details: "Bénéficiaire : À REMPLIR\nVille : À REMPLIR\nTéléphone : À REMPLIR",
        copier: "",
        copier_label: "",
      },
    ],
  },

  /* Livres PDF proposés. */
  pdf: [
    {
      tome: "Tome 1",
      titre: "Tome 1 — Énoncés",
      prix: "49 DH",
      description: "Tous les exercices du tome 1, classés par chapitre et par sous-partie, sans les solutions.",
      details: ["9 chapitres, 889 exercices", "Résumés de cours et indices", "Sommaire cliquable, 250 pages"],
    },
    {
      tome: "Tome 1",
      titre: "Tome 1 — Énoncés et corrigés détaillés",
      prix: "99 DH",
      description: "Le tome 1 complet : chaque exercice suivi de son corrigé rédigé pas à pas, avec les figures.",
      details: ["9 chapitres, 889 exercices corrigés", "Résumés de cours, indices et figures", "Sommaire cliquable, 760 pages"],
    },
  ],

  /* Google AdSense : identifiant éditeur (ca-pub-XXXXXXXXXXXXXXXX) et identifiants des blocs d'annonces.
     Laisser vide pour ne pas afficher de publicité. */
  adsense: {
    client: "ca-pub-6047621499253528",
    slots: { home: "", chapter: "", exercise: "" },
  },
};
