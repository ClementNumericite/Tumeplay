import type { StatutCommande } from "@repo/domain";
import { Chip } from "@repo/ui";
import { STATUT_CHIP } from "./labels";

export function StatusChip({ statut, testId }: { statut: StatutCommande; testId?: string }) {
  const { tone, label } = STATUT_CHIP[statut];
  return (
    <Chip tone={tone} data-testid={testId} data-statut={statut}>
      {label}
    </Chip>
  );
}
