import type { CampaignData } from '../core/progression';
import type { MissionDef } from '../data/missions';

/** Ce que les écrans peuvent demander à l'application. */
export interface AppApi {
  data: CampaignData;
  save(): void;
  go(screen: 'titre' | 'carte' | 'camp'): void;
  startMission(m: MissionDef): void;
  resumeBattle(): void;
  newGame(): void;
  openOptions(onClose?: () => void): void;
  selectedMission: string;
}
