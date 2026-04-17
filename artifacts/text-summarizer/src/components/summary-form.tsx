import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useSummarizeText, getListSummariesQueryKey, getGetSummaryStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Upload, FileText, Link as LinkIcon, Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const formSchema = z.object({
  inputType: z.enum(["text", "url"]),
  content: z.string().min(1, "Please provide content to summarize"),
  format: z.enum(["paragraph", "bullets"]),
  length: z.enum(["short", "medium", "detailed"])
});

type FormValues = z.infer<typeof formSchema>;

export function SummaryForm({ onResult }: { onResult: (id: number) => void }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      inputType: "text",
      content: "",
      format: "paragraph",
      length: "medium"
    }
  });

  const inputType = form.watch("inputType");
  const content = form.watch("content");

  // Word count logic
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  const summarizeMutation = useSummarizeText();

  const onSubmit = (values: FormValues) => {
    summarizeMutation.mutate(
      { data: values },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({ queryKey: getListSummariesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetSummaryStatsQueryKey() });
          toast.success("Summary generated successfully");
          onResult(data.id);
        },
        onError: (error: any) => {
          toast.error(error.message || "Failed to generate summary");
        }
      }
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "text/plain") {
      toast.error("Please upload a .txt file only");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === "string") {
        form.setValue("content", result, { shouldValidate: true });
        form.setValue("inputType", "text");
        toast.success("File content loaded");
      }
    };
    reader.onerror = () => {
      toast.error("Failed to read file");
    };
    reader.readAsText(file);
    
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden">
      <div className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Tabs 
              value={inputType} 
              onValueChange={(val: any) => {
                form.setValue("inputType", val);
                form.setValue("content", "");
                form.clearErrors("content");
              }} 
              className="w-full"
            >
              <div className="flex items-center justify-between mb-4">
                <TabsList className="bg-muted">
                  <TabsTrigger value="text" className="data-[state=active]:bg-background">
                    <FileText className="mr-2 h-4 w-4" />
                    Paste Text
                  </TabsTrigger>
                  <TabsTrigger value="url" className="data-[state=active]:bg-background">
                    <LinkIcon className="mr-2 h-4 w-4" />
                    Enter URL
                  </TabsTrigger>
                </TabsList>
                
                {inputType === "text" && (
                  <div>
                    <input 
                      type="file" 
                      accept=".txt" 
                      className="hidden" 
                      ref={fileInputRef} 
                      onChange={handleFileUpload} 
                    />
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm" 
                      onClick={() => fileInputRef.current?.click()}
                      className="gap-2"
                    >
                      <Upload className="h-4 w-4" />
                      Upload .txt
                    </Button>
                  </div>
                )}
              </div>

              <TabsContent value="text" className="mt-0 outline-none">
                <FormField
                  control={form.control}
                  name="content"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Textarea 
                          placeholder="Paste your text here..." 
                          className="min-h-[250px] resize-y text-base p-4 font-serif leading-relaxed" 
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                      {wordCount > 0 && (
                        <p className="text-xs text-muted-foreground text-right mt-2">
                          {wordCount.toLocaleString()} words
                        </p>
                      )}
                    </FormItem>
                  )}
                />
              </TabsContent>
              <TabsContent value="url" className="mt-0 outline-none">
                <FormField
                  control={form.control}
                  name="content"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input 
                          placeholder="https://example.com/article" 
                          type="url"
                          className="h-12 text-base px-4" 
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>
            </Tabs>

            <div className="grid gap-6 md:grid-cols-2 pt-4 border-t">
              <FormField
                control={form.control}
                name="format"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel className="text-sm font-semibold">Format</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex space-x-4"
                      >
                        <FormItem className="flex items-center space-x-2 space-y-0 bg-muted/50 p-3 rounded-md border border-transparent hover:border-border transition-colors w-full cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                          <FormControl>
                            <RadioGroupItem value="paragraph" />
                          </FormControl>
                          <FormLabel className="font-normal w-full cursor-pointer">Paragraph</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0 bg-muted/50 p-3 rounded-md border border-transparent hover:border-border transition-colors w-full cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                          <FormControl>
                            <RadioGroupItem value="bullets" />
                          </FormControl>
                          <FormLabel className="font-normal w-full cursor-pointer">Bullet Points</FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="length"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel className="text-sm font-semibold">Length</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex space-x-2"
                      >
                        {["short", "medium", "detailed"].map((l) => (
                          <FormItem key={l} className="flex items-center space-x-2 space-y-0 bg-muted/50 p-3 rounded-md border border-transparent hover:border-border transition-colors w-full cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                            <FormControl>
                              <RadioGroupItem value={l} className="sr-only" />
                            </FormControl>
                            <FormLabel className="font-normal w-full text-center capitalize cursor-pointer">{l}</FormLabel>
                          </FormItem>
                        ))}
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="pt-2">
              <Button 
                type="submit" 
                size="lg" 
                className="w-full h-14 text-base font-semibold shadow-md transition-all hover:translate-y-[-1px]"
                disabled={summarizeMutation.isPending || !content.trim()}
              >
                {summarizeMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Distilling information...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-5 w-5" />
                    Generate Summary
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
