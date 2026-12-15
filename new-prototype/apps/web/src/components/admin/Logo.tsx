import logo from "@repo/ui/assets/logo-tumeplay-pro.png";
import styles from "./admin.module.css";

export default function Logo() {
  return (
    <span className={styles.logo} data-testid="admin-logo">
      <img src={logo.src} width={210} height={46} alt="TuMePlay Guyane" />
      <span className={styles.logoCaption}>Back-office</span>
    </span>
  );
}
