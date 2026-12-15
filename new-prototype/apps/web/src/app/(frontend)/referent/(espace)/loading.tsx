import { Spinner } from "@repo/ui";
import { ContentColumn } from "@/components/shell/ContentColumn";

export default function ReferentLoading() {
  return (
    <ContentColumn width="wide" className="tmp-status" data-testid="loading">
      <Spinner />
    </ContentColumn>
  );
}
