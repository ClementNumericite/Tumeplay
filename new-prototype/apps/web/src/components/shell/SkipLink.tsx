export const MAIN_ID = "contenu";

export function SkipLink() {
  return (
    <a href={`#${MAIN_ID}`} className="tmp-skip-link" data-testid="shell-skip-link">
      Aller au contenu
    </a>
  );
}
