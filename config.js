/* BigMath FR — réglages à compléter avant publication. */
window.BIGMATH_CONFIG = {
  /* Adresse de contact affichée (boutique, confidentialité). Laisser vide pour ne rien afficher. */
  contact: "",

  /* Livres PDF payants. « lien » = page de paiement du produit (Gumroad, Lemon Squeezy, PayPal…).
     Tant que « lien » est vide, le bouton affiche « Bientôt disponible ». */
  pdf: [
    {
      tome: "Tome 1",
      titre: "Tome 1 — Énoncés",
      prix: "49 DH",
      description: "Tous les exercices du tome 1, classés par chapitre et par sous-partie, sans les solutions.",
      details: ["9 chapitres, 889 exercices", "Résumés de cours", "Sommaire cliquable"],
      lien: "",
    },
    {
      tome: "Tome 1",
      titre: "Tome 1 — Énoncés et corrigés détaillés",
      prix: "99 DH",
      description: "Le tome 1 complet : chaque exercice suivi de son corrigé rédigé pas à pas, avec les figures.",
      details: ["9 chapitres, 889 exercices corrigés", "Résumés de cours, indices et figures", "Sommaire cliquable"],
      lien: "",
    },
  ],

  /* Google AdSense : identifiant éditeur (ca-pub-XXXXXXXXXXXXXXXX) et identifiants des blocs d'annonces.
     Laisser vide pour ne pas afficher de publicité. */
  adsense: {
    client: "",
    slots: { home: "", chapter: "", exercise: "" },
  },
};
