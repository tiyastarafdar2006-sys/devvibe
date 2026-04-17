import { useState } from "react";
import { useListSummaries, useGetSummaryStats, useDeleteSummary, getListSummariesQueryKey, getGetSummaryStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Link } from "wouter";
import { toast } from "sonner";
import { 
  FileText, Link as LinkIcon, Trash2, ArrowRight, Loader2, ChevronRight, 
  BarChart3, FileType2, Target
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function History() {
  const queryClient = useQueryClient();
  const { data: statsData, isLoading: statsLoading } = useGetSummaryStats();
  const { data: listData, isLoading: listLoading } = useListSummaries({ limit: 50, offset: 0 });
  const deleteMutation = useDeleteSummary();
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const handleDelete = (id: number) => {
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSummariesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSummaryStatsQueryKey() });
        toast.success("Summary deleted");
      }
    });
  };

  return (
    <div className="container max-w-5xl mx-auto px-4 py-10">
      <div className="mb-10">
        <h1 className="text-3xl font-serif font-bold tracking-tight mb-2">History & Insights</h1>
        <p className="text-muted-foreground">View your past summaries and reading statistics.</p>
      </div>

      {statsData && (
        <div className="grid gap-4 md:grid-cols-3 mb-10">
          <Card className="bg-card shadow-sm border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Processed</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsData.totalWordsProcessed.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground mt-1">words distilled</p>
            </CardContent>
          </Card>
          <Card className="bg-card shadow-sm border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Average Reduction</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsData.avgReductionPercent}%</div>
              <p className="text-xs text-muted-foreground mt-1">shorter than original</p>
            </CardContent>
          </Card>
          <Card className="bg-card shadow-sm border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Summaries</CardTitle>
              <FileType2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsData.totalSummaries}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {statsData.inputTypeBreakdown.text} texts, {statsData.inputTypeBreakdown.url} URLs
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        {listLoading ? (
          <div className="flex justify-center p-12 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : !listData || listData.summaries.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <FileText className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No summaries yet</h3>
            <p className="text-muted-foreground max-w-sm mb-6">
              You haven't generated any summaries. Head over to the summarizer to distill your first document.
            </p>
            <Link href="/" className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
              Start Summarizing
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {listData.summaries.map((summary) => (
              <div key={summary.id} className="group transition-colors hover:bg-muted/30">
                <div 
                  className="p-5 flex items-start gap-4 cursor-pointer"
                  onClick={() => setExpandedId(expandedId === summary.id ? null : summary.id)}
                >
                  <div className="mt-1 shrink-0">
                    {summary.inputType === "url" ? (
                      <div className="h-8 w-8 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <LinkIcon className="h-4 w-4" />
                      </div>
                    ) : (
                      <div className="h-8 w-8 rounded bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                        <FileText className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-xs font-medium text-muted-foreground">
                        {format(new Date(summary.createdAt), "MMM d, yyyy")}
                      </span>
                      <span className="text-xs bg-muted px-2 py-0.5 rounded text-muted-foreground capitalize">
                        {summary.format}
                      </span>
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded font-medium">
                        -{summary.reductionPercent}%
                      </span>
                    </div>
                    
                    <p className="text-sm font-medium text-foreground line-clamp-1 mb-1">
                      {summary.contentSnippet || "No snippet available"}
                    </p>
                    
                    <div className="flex items-center text-xs text-muted-foreground gap-2">
                      <span>{summary.originalWordCount} w</span>
                      <ArrowRight className="h-3 w-3" />
                      <span>{summary.summaryWordCount} w</span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete summary?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This action cannot be undone. This summary will be permanently removed from your history.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancel</AlertDialogCancel>
                          <AlertDialogAction 
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(summary.id);
                            }}
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                    <ChevronRight className={`h-5 w-5 text-muted-foreground transition-transform ${expandedId === summary.id ? "rotate-90" : ""}`} />
                  </div>
                </div>
                
                {expandedId === summary.id && (
                  <div className="p-5 pt-0 bg-muted/10 border-t border-border animate-in slide-in-from-top-2 duration-200">
                    <div className="pl-12 pt-4">
                      <div className="prose prose-sm dark:prose-invert max-w-none font-serif text-foreground/90">
                        {summary.format === "bullets" ? (
                          <ul className="space-y-1">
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
                      <div className="mt-4 pt-4 border-t border-border/50 flex justify-end">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(summary.summary);
                            toast.success("Copied to clipboard");
                          }}
                        >
                          Copy Content
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
