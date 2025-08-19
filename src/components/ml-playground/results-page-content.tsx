'use client';

import {useState, useEffect, useTransition, useCallback} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {Loader, Play, Download, BarChart, Grid3x3, Copy, ChevronLeft} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs';
import {ScrollArea} from '@/components/ui/scroll-area';
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table';
import {Bar, BarChart as RechartsBarChart, ResponsiveContainer, XAxis, YAxis, Tooltip} from 'recharts';
import {useToast} from '@/hooks/use-toast';
import {handleGenerateCodeAction, handleRunCodeAction} from '@/app/actions';
import {Logo} from '@/components/icons';
import type {RunPythonCodeOutput} from '@/ai/schemas/run-python-code-schemas';
import { CodeEditor } from '@/components/ml-playground/code-editor';


export function PlaygroundPageContent() {
  const {toast} = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isGenerating, startGenerateTransition] = useTransition();
  const [isRunning, startRunTransition] = useTransition();

  const [prompt, setPrompt] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [results, setResults] = useState<RunPythonCodeOutput['results'] | null>(null);
  const [activeTab, setActiveTab] = useState('editor');

  const handleGenerate = useCallback(
    (currentPrompt: string, fileName: string | null) => {
      startGenerateTransition(async () => {
        setGeneratedCode('');
        setResults(null);
        setLogs([]);
        setActiveTab('editor');

        const datasetDescription = fileName
          ? `The user has uploaded a CSV file named '${fileName}'. Please use this dataset.`
          : 'The user has not uploaded a dataset. Please generate a synthetic dataset in the Python code that is appropriate for the requested task.';

        const response = await handleGenerateCodeAction({prompt: currentPrompt, datasetDescription});

        if (response.success && response.code) {
          setGeneratedCode(response.code);
        } else {
          toast({variant: 'destructive', title: 'Generation Failed', description: response.error});
        }
      });
    },
    [toast]
  );
  
  const handleRun = useCallback(() => {
    if (!generatedCode) {
      toast({variant: 'destructive', title: 'Error', description: 'No code to run. Please generate code first.'});
      return;
    }

    startRunTransition(async () => {
      setLogs([]);
      setResults(null);
      setActiveTab('results');

      const response = await handleRunCodeAction({code: generatedCode});

      if (response.success && response.data) {
        const {logs: responseLogs, results: responseResults} = response.data;
        let logIndex = 0;
        const interval = setInterval(() => {
          if (logIndex < responseLogs.length) {
            setLogs(prev => [...prev, responseLogs[logIndex]]);
            logIndex++;
          } else {
            clearInterval(interval);
            setResults(responseResults);
            toast({title: 'Execution Finished', description: 'The code ran successfully.'});
          }
        }, 100);
      } else {
        toast({variant: 'destructive', title: 'Execution Failed', description: response.error});
        setActiveTab('editor');
      }
    });
  }, [generatedCode, toast]);

  const copyToClipboard = useCallback(() => {
    if (!generatedCode) {
      toast({variant: 'destructive', title: 'Error', description: 'No code to copy.'});
      return;
    }
    navigator.clipboard.writeText(generatedCode);
    toast({title: 'Copied!', description: 'Code copied to clipboard.'});
  }, [generatedCode, toast]);

  useEffect(() => {
    const promptFromQuery = searchParams.get('prompt');
    const fileName = searchParams.get('fileName');

    if (promptFromQuery) {
      setPrompt(promptFromQuery);
      handleGenerate(promptFromQuery, fileName);
    } else {
      router.push('/');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, router]);

  return (
    <div className="dark min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-10 flex items-center h-16 px-4 md:px-6 border-b bg-card/80 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Button onClick={() => router.push('/')} variant="outline" size="sm" className="mr-4 h-8 w-8 p-0">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Logo className="w-8 h-8 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">ML Playground</h1>
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col h-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="editor">Code Editor & Logs</TabsTrigger>
            <TabsTrigger value="results" disabled={!results && !isRunning}>
              Results
            </TabsTrigger>
          </TabsList>

          <TabsContent value="editor" className="flex-grow mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
              <Card className="h-full flex flex-col bg-card/50 border-border/30">
                {isGenerating ? (
                  <CardContent className="flex items-center justify-center h-full">
                    <Loader className="animate-spin h-8 w-8 text-primary" />
                  </CardContent>
                ) : (
                  <>
                  <CardHeader>
                    <CardTitle>Generated Python Code</CardTitle>
                    <CardDescription>Review, edit, and run the generated code.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex-grow flex flex-col gap-4">
                    <div className="relative flex-grow h-[400px]">
                      <CodeEditor
                        value={generatedCode}
                        onChange={(value) => setGeneratedCode(value || '')}
                        readOnly={isGenerating}
                      />
                      <Button variant="ghost" size="icon" className="absolute top-2 right-2 h-7 w-7 text-white" onClick={copyToClipboard}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <Button onClick={handleRun} disabled={isRunning || isGenerating || !generatedCode}>
                      {isRunning ? (
                        <>
                          <Loader className="animate-spin mr-2 h-4 w-4" />
                          Running...
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-4 w-4" />
                          Run Code
                        </>
                      )}
                    </Button>
                  </CardContent>
                  </>
                )}
              </Card>

              <Card className="bg-card/50 border-border/30">
                <CardHeader>
                  <CardTitle>Live Logs</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[460px] w-full rounded-md border p-4 font-mono text-sm bg-gray-900/80 text-gray-200">
                    {logs.map((log, i) => (
                      <p key={i}>{`> ${log}`}</p>
                    ))}
                    {(isRunning || isGenerating) && !logs.length && <p className="animate-pulse">Initializing...</p>}
                    {isRunning && <p className="animate-pulse">Running...</p>}
                    {!isRunning && !isGenerating && !logs.length && <p>Logs will appear here after running the code.</p>}
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="results" className="flex-grow mt-4">
            <div className="grid gap-6">
              {isRunning && !results && (
                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                  <Loader className="animate-spin h-5 w-5" />
                  <p>Generating results...</p>
                </div>
              )}
              {results && (
                <>
                  <div className="grid gap-6 md:grid-cols-2">
                    {results.accuracy && (
                      <Card className="bg-card/50 border-border/30">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Grid3x3 />
                            Accuracy
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid gap-2 text-lg">
                            {typeof results.accuracy === 'object' &&
                              Object.entries(results.accuracy).map(([model, acc]) => (
                                <div key={model} className="flex justify-between">
                                  <span>{model}:</span>
                                  <span className="font-bold">{acc.toFixed(2)}%</span>
                                </div>
                              ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {results.chartData && (
                      <Card className="bg-card/50 border-border/30">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <BarChart />
                            Feature Importance
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ResponsiveContainer width="100%" height={150}>
                            <RechartsBarChart data={results.chartData}>
                              <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                              <YAxis
                                stroke="#888888"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                tickFormatter={value => `${value * 100}%`}
                              />
                              <Tooltip
                                wrapperClassName="!bg-background !border-border !rounded-lg"
                                cursor={{fill: 'hsl(var(--muted))'}}
                              />
                              <Bar dataKey="importance" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                            </RechartsBarChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>
                    )}
                  </div>

                  {results.confusionMatrix && (
                    <Card className="bg-card/50 border-border/30">
                      <CardHeader>
                        <CardTitle>Confusion Matrix</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead></TableHead>
                              {results.confusionMatrix.labels.map((label: string) => (
                                <TableHead key={label} className="text-center">
                                  Predicted {label}
                                </TableHead>
                              ))}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {results.confusionMatrix.data.map((row: number[], i: number) => (
                              <TableRow key={i}>
                                <TableHead className="font-bold">Actual {results.confusionMatrix.labels[i]}</TableHead>
                                {row.map((cell, j) => (
                                  <TableCell
                                    key={j}
                                    className={`text-center font-bold text-lg ${
                                      i === j ? 'text-green-400' : 'text-red-400'
                                    }`}
                                  >
                                    {cell}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  )}

                  <Card className="bg-card/50 border-border/30">
                    <CardHeader>
                      <CardTitle>Downloads</CardTitle>
                      <CardDescription>Download the trained model and results report.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex gap-4">
                      <Button
                        variant="outline"
                        onClick={() => toast({title: 'Download Started', description: 'Downloading model.pkl'})}
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Download Model (.pkl)
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => toast({title: 'Download Started', description: 'Downloading report.pdf'})}
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Download Report
                      </Button>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
