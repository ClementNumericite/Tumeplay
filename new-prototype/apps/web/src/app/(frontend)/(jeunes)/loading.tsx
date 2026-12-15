import { Spinner } from "@repo/ui";
import { ContentColumn } from "@/components/shell/ContentColumn";

export default function JeunesLoading() {
  return (
    <ContentColumn className="tmp-status" data-testid="loading">
      <Spinner />
    </ContentColumn>
  );
}
