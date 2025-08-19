'use server';

/**
 * @fileOverview Translates natural language prompts into Python code for machine learning tasks.
 *
 * - generatePythonCode - A function that translates natural language prompts into Python code.
 * - GeneratePythonCodeInput - The input type for the generatePythonCode function.
 * - GeneratePythonCodeOutput - The return type for the generatePythonCode function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GeneratePythonCodeInputSchema = z.object({
  prompt: z.string().describe('The natural language prompt to translate into Python code.'),
  datasetDescription: z.string().describe('The description of the dataset.'),
});
export type GeneratePythonCodeInput = z.infer<typeof GeneratePythonCodeInputSchema>;

const GeneratePythonCodeOutputSchema = z.object({
  code: z.string().describe('The generated Python code.'),
});
export type GeneratePythonCodeOutput = z.infer<typeof GeneratePythonCodeOutputSchema>;

export async function generatePythonCode(input: GeneratePythonCodeInput): Promise<GeneratePythonCodeOutput> {
  return generatePythonCodeFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generatePythonCodePrompt',
  input: {schema: GeneratePythonCodeInputSchema},
  output: {schema: GeneratePythonCodeOutputSchema},
  prompt: `You are an expert Python code generator for machine learning tasks. You will translate the user's natural language prompt into Python code, taking into account the dataset description.

If the user has not provided a dataset, you MUST generate a synthetic dataset in the Python code that is appropriate for the user's prompt. For example, if the prompt is about classification, generate a synthetic dataset suitable for classification.

Dataset Description: {{{datasetDescription}}}

Prompt: {{{prompt}}}

Generate Python code:
`,
});

const generatePythonCodeFlow = ai.defineFlow(
  {
    name: 'generatePythonCodeFlow',
    inputSchema: GeneratePythonCodeInputSchema,
    outputSchema: GeneratePythonCodeOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
