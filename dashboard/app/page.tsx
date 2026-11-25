import { Overview } from "@/components/overview";
import { Shell } from "@/components/shell";

export default function Page() {
  return (
    <Shell active="overview">
      <Overview />
    </Shell>
  );
}
