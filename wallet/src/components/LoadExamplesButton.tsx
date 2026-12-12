"use client";

import { useRouter } from "next/navigation";
import { todayIso } from "@/lib/dates";
import { exampleHistory } from "@/lib/examples";
import { addExamples } from "@/lib/store";
import { buttonClass } from "./Button";

export function LoadExamplesButton() {
  const router = useRouter();
  return (
    <button type="button" className={buttonClass("light", "lg")}
      onClick={() => { addExamples(exampleHistory(todayIso())); router.push("/app"); }}>
      Load example receipts
    </button>
  );
}
