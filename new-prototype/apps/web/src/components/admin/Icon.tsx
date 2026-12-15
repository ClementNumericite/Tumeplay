import styles from "./admin.module.css";

export default function Icon() {
  return (
    <img
      className={styles.icon}
      src="/icons/icon-192.png"
      width={28}
      height={28}
      alt="TuMePlay Guyane"
      data-testid="admin-icon"
    />
  );
}
