import type { ServerProps } from "payload";
import { hasRole } from "@/access";
import styles from "./admin.module.css";

/** Entry of the side navigation, for the roles allowed to open the steering dashboard. */
export default function PilotageNavLink({ user, payload }: ServerProps) {
  if (!hasRole(user ?? null, "admin", "pilotage")) return null;
  return (
    <a
      className={styles.navLink}
      href={`${payload.config.routes.admin}/pilotage`}
      data-testid="pilotage-nav-link"
    >
      Tableau de pilotage
    </a>
  );
}
