import { useState, useRef, useEffect } from "react";
import { SummaryForm } from "@/components/summary-form";
import { SummaryResult } from "@/components/summary-result";

export function Home() {
  const [activeSummaryId, setActiveSummaryId] = useState<number | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeSummaryId && resultRef.current) {
      // Smooth scroll to the result once it's rendered
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [activeSummaryId]);

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12 md:py-20">
      <div className="text-center mb-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <h1 className="text-4xl md:text-5xl font-serif font-bold tracking-tight text-foreground mb-4">
          Distill the noise. <span className="text-muted-foreground">Find the signal.</span>
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Your personal reading assistant. Paste lengthy articles, reports, or documents and instantly extract the essential insights.
        </p>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150 fill-mode-both">
        <SummaryForm onResult={(id) => setActiveSummaryId(id)} />
        
        {activeSummaryId && (
          <div ref={resultRef} className="scroll-mt-24">
            <SummaryResult id={activeSummaryId} />
          </div>
        )}
      </div>
    </div>
  );
}
