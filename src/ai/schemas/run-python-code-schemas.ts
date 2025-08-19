import {z} from 'genkit';

export const RunPythonCodeInputSchema = z.object({
  code: z.string().describe('The Python code to execute.'),
});
export type RunPythonCodeInput = z.infer<typeof RunPythonCodeInputSchema>;

export const RunPythonCodeOutputSchema = z.object({
  logs: z.array(z.string()).describe('The logs generated during code execution.'),
  results: z.any().describe('The results from the code execution, such as accuracy, charts, etc. This should be a JSON object.'),
});
export type RunPythonCodeOutput = z.infer<typeof RunPythonCodeOutputSchema>;
