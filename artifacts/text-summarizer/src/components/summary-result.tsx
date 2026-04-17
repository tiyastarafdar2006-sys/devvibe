import { useGetSummary } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Copy, Download, Loader2, ArrowRight } from "lucide-react";
import { format } from "date-fns";

export function SummaryResult({ id }: { id: number }) {
  const { data: summary, isLoading, error } = useGetSummary(id);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-muted-foreground animate-in fade-in duration-500">
        <Loader2 className="h-8 w-8 animate-spin mb-4" />
        <p>Loading your summary...</p>
      </div>
    );
  }

  if (error || !summary) {
    return null;
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(summary.summary);
    toast.success("Copied to clipboard");
  };

  const handleExport = () => {
    const blob = new Blob([summary.summary], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `summary-${format(new Date(summary.createdAt), "yyyy-MM-dd")}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Summary exported");
  };

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm mt-8 overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-500">
      <div className="border-b bg-muted/30 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-lg">Distilled Result</h3>
          <p className="text-sm text-muted-foreground mt-1 flex items-center flex-wrap gap-2">
            <span className="font-medium text-foreground">{summary.originalWordCount.toLocaleString()} words</span>
            <ArrowRight className="h-3 w-3 text-muted-foreground" />
            <span className="font-medium text-primary">{summary.summaryWordCount.toLocaleString()} words</span>
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium ml-2">
              {summary.reductionPercent}% shorter
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleCopy} className="gap-2">
            <Copy className="h-4 w-4" />
            Copy
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </div>
      <div className="p-6 md:p-8">
        <div className="prose prose-slate dark:prose-invert max-w-none font-serif text-lg leading-relaxed text-foreground/90">
          {summary.format === "bullets" ? (
            <ul className="space-y-2 marker:text-primary">
              {summary.summary.split('\n').filter(Boolean).map((item, i) => (
                <li key={i}>{item.replace(/^[-*•]\s*/, '')}</li>
              ))}
            </ul>
          ) : (
            summary.summary.split('\n\n').filter(Boolean).map((para, i) => (
              <p key={i}>{para}</p>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
