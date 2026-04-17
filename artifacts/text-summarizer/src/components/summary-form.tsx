import { useState, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useSummarizeText, getListSummariesQueryKey, getGetSummaryStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Upload, FileText, Link as LinkIcon, Loader2, Sparkles, FlaskConical, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const SAMPLE_TEXTS = [
  {
    label: "Science Article",
    content: `The James Webb Space Telescope (JWST) has fundamentally transformed our understanding of the early universe since its launch in December 2021. Unlike its predecessor, the Hubble Space Telescope, which primarily observes in ultraviolet and visible light, JWST operates primarily in the infrared spectrum, allowing it to pierce through cosmic dust clouds that once obscured our view of distant galaxies and stellar nurseries.

One of the most remarkable discoveries came in July 2022 when JWST captured images of galaxy cluster SMACS 0723 as it appeared 4.6 billion years ago. The gravitational lensing effect created by this massive cluster bent and magnified light from galaxies even further behind it — some of which existed just a few hundred million years after the Big Bang. These images revealed galaxies with unexpected structures and compositions, challenging existing models of galactic formation.

Perhaps even more astounding was the telescope's detection of carbon dioxide in the atmosphere of exoplanet WASP-39b, a gas giant orbiting a star 700 light-years away. This marked the first definitive detection of carbon dioxide in an exoplanet's atmosphere, demonstrating JWST's ability to conduct atmospheric spectroscopy with unprecedented precision. Scientists hope this capability will eventually enable detection of potential biosignatures — chemical signs of life — in the atmospheres of Earth-like planets in habitable zones.

The telescope's instruments include NIRCam (Near Infrared Camera), NIRSpec (Near Infrared Spectrograph), MIRI (Mid-Infrared Instrument), and FGS/NIRISS (Fine Guidance Sensor/Near Infrared Imager and Slitless Spectrograph). Together, these instruments allow JWST to study everything from objects within our solar system to the most distant observable galaxies, covering a wavelength range of 0.6 to 28 micrometers.

Beyond its astronomical achievements, JWST represents a triumph of international scientific collaboration. Built through a partnership between NASA, the European Space Agency (ESA), and the Canadian Space Agency (CSA), the telescope involved contributions from thousands of scientists, engineers, and technicians over more than two decades of development. The total cost reached approximately $10 billion — a testament to the scientific community's commitment to pushing the boundaries of human knowledge.

As JWST continues its mission, expected to last at least 10 years, scientists anticipate discoveries that will reshape our understanding of dark matter, dark energy, star formation, and the conditions necessary for life to emerge in the universe. The telescope has already delivered more data in its first year than many scientists anticipated, and the coming years promise even more transformative revelations about our cosmic origins.`
  },
  {
    label: "Climate Report",
    content: `Global average temperatures in 2023 reached a record high, approximately 1.45 degrees Celsius above pre-industrial levels, according to data compiled by multiple international climate agencies including the World Meteorological Organization (WMO), NASA, and the European Centre for Medium-Range Weather Forecasts (ECMWF). This figure places 2023 tantalizingly close to the 1.5°C warming threshold established by the 2015 Paris Agreement as a critical limit for preventing the most severe consequences of climate change.

The record temperatures were driven by a confluence of factors: the underlying warming trend caused by accumulating greenhouse gases in the atmosphere, combined with the arrival of a strong El Niño weather pattern in mid-2023. El Niño events, characterized by anomalously warm sea surface temperatures in the central and eastern Pacific Ocean, typically add a temporary boost to global temperatures on top of the long-term warming trend. Scientists warn that once the current El Niño dissipates, temperatures are likely to remain elevated rather than returning to previous baselines.

The consequences were felt across every continent. Southern Europe endured extreme heatwaves, with temperatures exceeding 47°C in parts of Sicily and Sardinia. Canada experienced its worst wildfire season in recorded history, with over 18 million hectares burned — more than double the previous record. The Amazon rainforest faced severe drought conditions, reducing river levels to historic lows and devastating aquatic ecosystems. Antarctica recorded sea ice extent at its lowest level since satellite monitoring began in 1979, with the deficit compared to historical averages equivalent to an area larger than the Mediterranean Sea.

Ocean heat content also reached record levels in 2023, with the world's oceans absorbing approximately 90% of the excess heat trapped by greenhouse gases. This stored oceanic heat has far-reaching implications: it drives more intense tropical cyclones, contributes to coral bleaching events, disrupts marine food chains, and raises sea levels through thermal expansion. The Great Barrier Reef experienced its fifth mass bleaching event since 2016, prompting concerns about the reef's long-term viability.

Despite these alarming developments, renewable energy deployment accelerated significantly in 2023. Global solar power capacity additions exceeded 350 gigawatts — more than the entire existing nuclear power fleet. Electric vehicle sales surpassed 14 million globally, representing approximately 18% of all new car sales. However, fossil fuel consumption also rose to record levels, primarily driven by economic growth in developing nations and energy security concerns following the disruptions caused by geopolitical conflicts.

Climate scientists emphasize that the window for action to limit warming to 1.5°C is rapidly narrowing. Current national commitments, even if fully implemented, would result in approximately 2.5°C of warming by the end of the century — a level associated with widespread food insecurity, mass species extinction, significant sea level rise displacing hundreds of millions of people, and potential tipping points that could trigger irreversible changes in Earth's climate system.`
  },
  {
    label: "Tech Essay",
    content: `Artificial intelligence has entered a phase of development that many researchers describe as a watershed moment — a period in which the capabilities of large language models, image generators, and autonomous agents have begun to blur the boundaries between human and machine cognition in ways previously confined to science fiction. The release of GPT-4, Claude, Gemini, and their successors has sparked intense debate not only within academia and industry, but in government halls and living rooms around the world.

At the heart of this revolution is the transformer architecture, introduced by researchers at Google in 2017 in the landmark paper "Attention is All You Need." This architectural innovation, combined with massive datasets and unprecedented computational resources, enabled models to learn nuanced patterns of language, reasoning, and even visual understanding at scales previously unimaginable. Where early AI systems required painstaking manual feature engineering — researchers explicitly encoding rules about grammar, logic, or image composition — modern foundation models learn representations directly from raw data, often discovering patterns that their human creators did not anticipate.

The economic implications are profound. A 2023 study by Goldman Sachs estimated that generative AI could automate tasks equivalent to 300 million full-time jobs globally, while simultaneously creating significant new economic value. This dual nature — simultaneously creative and disruptive — mirrors previous technological revolutions such as the mechanization of agriculture, the industrial revolution, and the advent of computing. However, the pace of AI advancement may compress the adaptation timeline that previous transitions afforded workers and institutions.

Knowledge work, long considered relatively immune to automation, now faces significant disruption. Software engineers use AI coding assistants that can generate, debug, and explain entire codebases. Radiologists augment their diagnostic capabilities with AI systems that detect cancer in medical imaging with accuracy rivaling trained specialists. Lawyers use AI to review thousands of documents in hours that would previously require weeks of associate time. This penetration into high-skill professions raises fundamental questions about education, professional credentialing, and the economic value of human expertise.

Yet the current generation of AI systems, impressive as they are, suffers from significant limitations. Large language models frequently generate confident-sounding but factually incorrect statements — a phenomenon researchers call "hallucination." They struggle with complex multi-step reasoning, mathematical proof verification, and tasks requiring genuine understanding of physical causality. They lack persistent memory across conversations and cannot independently take actions in the world without additional scaffolding. Most critically, they do not possess consciousness, subjective experience, or genuine understanding — they are extraordinarily sophisticated pattern-matching systems trained on human-generated text and data.

The regulatory landscape is evolving rapidly in response to these developments. The European Union's AI Act, which came into force in 2024, represents the most comprehensive attempt to regulate AI systems by risk category, imposing strict requirements on high-risk applications in areas such as healthcare, critical infrastructure, and law enforcement. The United States has taken a lighter-touch approach, relying primarily on executive orders and voluntary commitments from major AI companies while Congress debates more comprehensive legislation.

Looking ahead, the trajectory of AI development remains highly uncertain. Some researchers believe that artificial general intelligence — systems matching or exceeding human cognitive capabilities across all domains — could arrive within a decade. Others argue that current approaches will plateau as they encounter fundamental architectural limitations. What seems clear is that the decisions made in the next few years about how AI systems are developed, deployed, governed, and aligned with human values will have consequences that extend far beyond the current news cycle.`
  }
];

const formSchema = z.object({
  inputType: z.enum(["text", "url"]),
  content: z.string().min(1, "Please provide content to summarize"),
  format: z.enum(["paragraph", "bullets"]),
  length: z.enum(["short", "medium", "detailed"])
});

type FormValues = z.infer<typeof formSchema>;

const CHUNK_WARNING_WORDS = 3000;

export function SummaryForm({ onResult }: { onResult: (id: number) => void }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showSamples, setShowSamples] = useState(false);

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

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const isLargeText = wordCount >= CHUNK_WARNING_WORDS;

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
        onError: (error: unknown) => {
          const msg = error instanceof Error ? error.message : "Failed to generate summary. Please try again.";
          toast.error(msg);
        }
      }
    );
  };

  const loadFileText = (file: File) => {
    if (!file.name.endsWith(".txt") && file.type !== "text/plain") {
      toast.error("Only .txt files are supported. For PDFs, copy and paste the text content directly.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File is too large. Please use a file under 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === "string") {
        form.setValue("content", result, { shouldValidate: true });
        form.setValue("inputType", "text");
        toast.success(`File loaded — ${result.trim().split(/\s+/).length.toLocaleString()} words`);
        setShowSamples(false);
      }
    };
    reader.onerror = () => toast.error("Could not read the file. Please try again.");
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFileText(file);
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFileText(file);
  }, []);

  const loadSample = (sample: typeof SAMPLE_TEXTS[0]) => {
    form.setValue("content", sample.content, { shouldValidate: true });
    form.setValue("inputType", "text");
    setShowSamples(false);
    toast.success(`"${sample.label}" sample loaded`);
  };

  const clearContent = () => {
    form.setValue("content", "");
    form.clearErrors("content");
  };

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden">
      <div className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Tabs
              value={inputType}
              onValueChange={(val: string) => {
                form.setValue("inputType", val as "text" | "url");
                form.setValue("content", "");
                form.clearErrors("content");
                setShowSamples(false);
              }}
              className="w-full"
            >
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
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
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowSamples((v) => !v)}
                      className="gap-2"
                    >
                      <FlaskConical className="h-4 w-4" />
                      Try a Sample
                    </Button>
                    <input
                      type="file"
                      accept=".txt,text/plain"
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

              {/* Sample text picker */}
              {showSamples && inputType === "text" && (
                <div className="mb-4 rounded-lg border bg-muted/40 p-3 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Choose a sample to try:</p>
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_TEXTS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => loadSample(s)}
                        className="rounded-md border bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-primary hover:text-primary-foreground hover:border-primary"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <TabsContent value="text" className="mt-0 outline-none">
                <FormField
                  control={form.control}
                  name="content"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <div
                          className={`relative rounded-md transition-colors ${isDragging ? "ring-2 ring-primary bg-primary/5" : ""}`}
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                        >
                          {isDragging && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-md border-2 border-dashed border-primary bg-primary/5 pointer-events-none">
                              <p className="text-sm font-medium text-primary">Drop your .txt file here</p>
                            </div>
                          )}
                          <Textarea
                            placeholder="Paste your text here, or drag and drop a .txt file..."
                            className="min-h-[250px] resize-y text-base p-4 font-serif leading-relaxed"
                            {...field}
                          />
                          {content && (
                            <button
                              type="button"
                              onClick={clearContent}
                              className="absolute top-2 right-2 p-1 rounded text-muted-foreground hover:text-foreground transition-colors"
                              aria-label="Clear content"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </FormControl>
                      <FormMessage />
                      <div className="flex items-center justify-between mt-2">
                        <div>
                          {isLargeText && (
                            <p className="text-xs text-amber-600 dark:text-amber-400">
                              Large document detected — will be summarized in chunks for best accuracy.
                            </p>
                          )}
                        </div>
                        {wordCount > 0 && (
                          <p className="text-xs text-muted-foreground text-right">
                            {wordCount.toLocaleString()} words
                          </p>
                        )}
                      </div>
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
                      <p className="text-xs text-muted-foreground mt-2">
                        Enter the full URL of any article or webpage. The content will be fetched and summarized automatically.
                      </p>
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
                        {[
                          { value: "paragraph", label: "Paragraph" },
                          { value: "bullets", label: "Bullet Points" }
                        ].map(({ value, label }) => (
                          <FormItem key={value} className="flex items-center space-x-2 space-y-0 bg-muted/50 p-3 rounded-md border border-transparent hover:border-border transition-colors w-full cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                            <FormControl>
                              <RadioGroupItem value={value} />
                            </FormControl>
                            <FormLabel className="font-normal w-full cursor-pointer">{label}</FormLabel>
                          </FormItem>
                        ))}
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
                    {isLargeText ? "Processing large document..." : "Distilling information..."}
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
