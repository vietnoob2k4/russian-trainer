import { Suspense } from "react";
import { VocabScreen } from "@/components/vocab/vocab-screen";

export default function VocabPage() {
  return (
    <Suspense fallback={null}>
      <VocabScreen />
    </Suspense>
  );
}
