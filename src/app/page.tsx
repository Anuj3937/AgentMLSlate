'use client';

import { useState, useRef, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Paperclip, Send, Loader, FileText, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent } from '@/components/ui/card';

export default function InputPage() {
  const { toast } = useToast();
  const router = useRouter();
  const [isGenerating, setIsGenerating] = useState(false);

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type === 'text/csv') {
        setUploadedFile(file);
        toast({ title: 'Success', description: `${file.name} uploaded.` });
      } else {
        toast({ variant: 'destructive', title: 'Invalid File Type', description: 'Please upload a CSV file.' });
      }
      // Reset file input to allow re-uploading the same file
      e.target.value = '';
    }
  };

  const handleGenerate = () => {
    if (!prompt) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please enter a prompt.' });
      return;
    }

    setIsGenerating(true);

    const navigateToResults = (fileName?: string) => {
      const query = new URLSearchParams({
        prompt: prompt,
      });
      if (fileName) {
        query.set('fileName', fileName);
      }
      router.push(`/results?${query.toString()}`);
    };

    if (uploadedFile) {
      const reader = new FileReader();
      reader.readAsDataURL(uploadedFile);
      reader.onload = () => {
        const dataUrl = reader.result as string;
        sessionStorage.setItem('uploadedFile', dataUrl);
        sessionStorage.setItem('uploadedFileName', uploadedFile.name);
        navigateToResults(uploadedFile.name);
      };
      reader.onerror = () => {
        toast({ variant: 'destructive', title: 'Error', description: 'Failed to read the file.' });
        setIsGenerating(false);
      }
    } else {
      sessionStorage.removeItem('uploadedFile');
      sessionStorage.removeItem('uploadedFileName');
      navigateToResults();
    }
  };

  return (
    <div className="dark min-h-screen flex flex-col bg-background text-foreground">
      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-6">
        <div className="w-full max-w-4xl space-y-8">
          <div className="text-center">
            <h1 className="text-5xl font-bold">
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-orange-500 to-purple-500">
                Hello, Anuj
              </span>
            </h1>
            <p className="text-muted-foreground text-lg mt-2">Welcome back</p>
          </div>

          <Card className="bg-card/50 border border-border/30 rounded-2xl shadow-lg">
            <CardContent className="p-4">
              <div className="relative">
                <Textarea
                  placeholder="e.g., 'Compare Random Forest vs SVM for churn classification...'"
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="bg-transparent border-0 rounded-lg text-lg resize-none pr-28 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip className="h-5 w-5" />
                    <span className="sr-only">Attach file</span>
                  </Button>
                  <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".csv" className="hidden" />
                  
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {isGenerating ? (
                      <Loader className="animate-spin h-5 w-5" />
                    ) : (
                      <Send className="h-5 w-5" />
                    )}
                    <span className="sr-only">Generate</span>
                  </Button>
                </div>
              </div>
              {uploadedFile && (
                <div className="mt-4 px-4 py-2 bg-muted/50 rounded-lg flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary" />
                        <span className="font-medium">{uploadedFile.name}</span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={() => setUploadedFile(null)}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
