// French uses the singular for 0 and 1, and a no-break space before : and %.
const one = (count) => Math.abs(count) < 2;
const rows = (count) => `${count} ${one(count) ? 'ligne' : 'lignes'}`;

/** French. */
export const fr = {
  code: 'fr-FR',
  labels: {
    actionsHeader: 'Actions', emptyMessage: 'Aucune donnée', loadingMessage: 'Chargement…',
    searchPlaceholder: 'Rechercher…', previous: 'Précédent', next: 'Suivant',
    save: 'Enregistrer', cancel: 'Annuler', yes: 'Oui', no: 'Non', saveError: 'Impossible d’enregistrer',
    imageFallback: 'Pas de photo', imageAlt: (name) => `Photo\u00a0: ${name}`,
    range: (first, last, total) => `${first}–${last} sur ${total}`,
    search: 'Rechercher dans le tableau', filter: (header) => `Filtrer\u00a0: ${header}`,
    filterPlaceholder: 'Filtrer…', selectPage: 'Sélectionner la page',
    selectRow: (id) => `Sélectionner la ligne ${id}`,
    rowsPerPage: 'Lignes par page', selectOption: 'Choisissez une option',
    imageView: 'Affichage des photos', imageAvatar: 'Avatars',
    imageThumbnail: 'Miniatures', imageLarge: 'Grandes', imageHidden: 'Masquer les photos',
    imageOpen: (alt) => `Agrandir\u00a0: ${alt}`, imagePreview: 'Photo agrandie',
    imagePrevious: 'Photo précédente', imageNext: 'Photo suivante', imageClose: 'Fermer la photo',
    imageCounter: (current, total) => `${current} sur ${total}`,
    retry: 'Réessayer', loadError: 'Impossible de charger les données',
    cellNavigationHint: (saveMode) => 'Utilisez les flèches pour passer d’une cellule à l’autre.'
      + (saveMode ? ' Contrôle ou Commande plus Entrée enregistre la ligne\u00a0; Échap annule ses modifications.' : ''),
    columns: 'Colonnes', resetColumns: 'Réinitialiser',
    moveColumnUp: (header) => `Déplacer vers la gauche\u00a0: ${header}`,
    moveColumnDown: (header) => `Déplacer vers la droite\u00a0: ${header}`,
    layout: 'Présentation', layoutTable: 'Tableau', layoutGallery: 'Galerie',
    gallery: 'Galerie de photos', gallerySort: 'Trier par', galleryNoSort: 'Sans tri',
    galleryAscending: 'Ordre croissant', galleryDescending: 'Ordre décroissant',
    selectedCount: (count) => `${count} ${one(count) ? 'sélectionné' : 'sélectionnés'}`,
    bulkActions: 'Actions sur la sélection', clearSelection: 'Effacer la sélection',
    exportCsv: 'Exporter en CSV', exportXlsx: 'Exporter vers Excel', exportPrint: 'Imprimer / PDF',
    uploadAdd: 'Ajouter une photo', uploadChange: 'Changer la photo', uploadRemove: 'Retirer la photo',
    uploadCancel: 'Annuler', uploadDismiss: 'Fermer le message', uploadWaiting: 'Envoi de la photo…',
    uploading: (label) => `Envoi en cours\u00a0: ${label}…`,
    uploadProgress: (label, percent) => `Envoi en cours\u00a0: ${label}, ${percent}\u00a0%`,
    uploadPreview: (label) => `Aperçu\u00a0: ${label}`, uploadFailed: 'Impossible d’envoyer la photo.',
    uploadWrongType: 'Ce fichier n’est pas une image acceptée.',
    uploadTooLarge: (size) => `La photo dépasse ${size}.`,
    totalLabel: (count) => `Total · ${rows(count)}`,
    printSummary: (count, date) => `${rows(count)} · ${date}`, exportingCsv: 'Exportation…',
    importRows: 'Importer', importTitle: 'Importer des lignes', importColumns: 'Colonnes du fichier',
    importSkip: 'Ne pas importer', importColumn: (number) => `Colonne ${number}`, importLine: 'Ligne',
    importErrors: 'Erreurs', importYes: 'Oui', importNo: 'Non', importChecking: 'Vérification des lignes…',
    importSummary: (valid, invalid) => `${rows(valid)} ${one(valid) ? 'valide' : 'valides'}`
      + (invalid ? ` · ${invalid} avec erreurs` : ''),
    importConfirm: (count, skipped) => `Ajouter ${rows(count)}`
      + (skipped ? ` (${skipped} avec erreurs ${one(skipped) ? 'sera ignorée' : 'seront ignorées'})` : ''),
    importMore: (count) => `Et ${count} ${one(count) ? 'autre ligne' : 'autres lignes'} sans erreur.`,
    importing: 'Importation…', importCancel: 'Annuler', importClose: 'Fermer l’importation',
    importEmpty: 'Le fichier ne contient aucune ligne à importer.',
    importTooLarge: (size) => `Le fichier dépasse ${size}.`,
    importUnsupported: 'Format non accepté. Utilisez CSV ou Excel (.xlsx).',
    importReadError: 'Impossible de lire le fichier.', importFailed: 'Impossible d’importer.',
    importInvalidNumber: 'Ce n’est pas un nombre', importInvalidDate: 'Date non valide',
    importInvalidOption: 'Option non valide', importInvalidBoolean: 'Utilisez oui ou non',
    exportError: 'Impossible d’exporter',
    resizeColumn: (header) => `Modifier la largeur\u00a0: ${header}`,
    views: 'Vues', savedViews: 'Vues enregistrées',
    noSavedViews: 'Aucune vue enregistrée pour le moment', viewName: 'Nom de la vue',
    saveView: 'Enregistrer la vue', applyView: (name) => `Appliquer\u00a0: ${name}`,
    deleteView: (name) => `Supprimer\u00a0: ${name}`,
    copyViewLink: 'Copier le lien', viewLinkCopied: 'Lien copié',
    viewLinkManual: 'Copiez ce lien'
  }
};
