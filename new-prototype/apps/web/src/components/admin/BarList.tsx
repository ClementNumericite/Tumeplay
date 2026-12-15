import { typo } from "@repo/ui";
import styles from "./admin.module.css";

export type BarItem = { key: string; label: string; value: number };

const nombre = new Intl.NumberFormat("fr-FR");

/** Horizontal bars: the figure is written next to each label, the bar itself is decorative. */
export function BarList(props: { items: readonly BarItem[]; label: string; testId: string }) {
  const max = Math.max(1, ...props.items.map((item) => item.value));
  if (props.items.length === 0) return <p className={styles.muted}>Aucune donnée.</p>;
  return (
    <ul className={styles.bars} aria-label={typo(props.label)} data-testid={props.testId}>
      {props.items.map((item) => (
        <li key={item.key} className={styles.bar}>
          <span className={styles.barLabel}>{typo(item.label)}</span>
          <span className={styles.barValue}>{nombre.format(item.value)}</span>
          <span className={styles.barTrack} aria-hidden="true">
            <span className={styles.barFill} style={{ width: `${(100 * item.value) / max}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
