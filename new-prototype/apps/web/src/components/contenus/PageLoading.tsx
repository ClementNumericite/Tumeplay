import { Spinner } from "@repo/ui";
import { ContentColumn } from "@/components/shell/ContentColumn";

export function PageLoading() {
  return (
    <ContentColumn className="tmp-status" data-testid="loading">
      <Spinner />
    </ContentColumn>
  );
}
