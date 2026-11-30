/** Bouton retour d'Android : ce qu'il fait selon l'écran (logique pure, testée). */
export type ActionRetour = 'quitter' | 'echap' | 'titre' | 'carte' | 'rien';

export interface EtatRetour {
  /** Écran courant : 'titre', 'carte', 'camp', 'combat', 'resultats', 'rejeu'. */
  ecran: string;
  /** Une fenêtre (pause, options, confirmation), un dialogue ou le tutoriel est ouvert. */
  fenetre: boolean;
}

/**
 * Une fenêtre ou un dialogue : comme Échap (la fenêtre se ferme sur son choix le plus sûr, le
 * dialogue passe). En combat ou en rejeu : comme Échap aussi (annule la sélection en cours, sinon
 * ouvre la pause). Campement : retour à la carte ; carte : retour au titre ; titre : l'appli se
 * ferme. Bilan : rien, ses boutons décident de la suite (épilogue, revoir, recommencer).
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.fenetre) return 'echap';
  switch (e.ecran) {
    case 'combat':
    case 'rejeu':
      return 'echap';
    case 'titre':
      return 'quitter';
    case 'carte':
      return 'titre';
    case 'camp':
      return 'carte';
    default:
      return 'rien';
  }
}
