import { IconLogout } from "./icons";

export interface SignOutButtonProps {
  action: () => Promise<void>;
}

export function SignOutButton({ action }: SignOutButtonProps) {
  return (
    <form action={action}>
      <button type="submit" className="tmp-pro-logout" data-testid="referent-logout">
        <IconLogout />
        <span className="tmp-pro-logout__label">Se déconnecter</span>
      </button>
    </form>
  );
}
