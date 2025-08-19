'use server';

/**
 * @fileOverview Executes Python code and returns the results.
 *
 * - runPythonCode - A function that executes Python code and returns the output.
 * - RunPythonCodeInput - The input type for the runPythonCode function.
 * - RunPythonCodeOutput - The return type for the runPythonCode function.
 */
import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import type {RunPythonCodeInput, RunPythonCodeOutput} from '@/ai/schemas/run-python-code-schemas';

// This function is now set up to call a real, secure sandboxed environment.
async function executePythonInSandbox(code: string): Promise<RunPythonCodeOutput> {
  console.log(`Executing code against external service...`);

  // =================================================================
  // TODO: Replace this with your actual external execution service.
  // =================================================================
  // You need a backend service that can receive Python code,
  // execute it in a secure sandbox, and return the results.
  const EXECUTION_SERVICE_URL = 'https://your-python-sandbox-api.com/execute';

  try {
    const response = await fetch(EXECUTION_SERVICE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Add any necessary authentication headers, e.g., an API key.
        // 'Authorization': `Bearer ${process.env.YOUR_API_KEY}`
      },
      body: JSON.stringify({
        code: code,
        // You might want to pass other parameters your service needs.
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Execution service failed with status ${response.status}: ${errorText}`);
    }

    // Assuming your service returns a JSON object that matches the RunPythonCodeOutput schema.
    const data: RunPythonCodeOutput = await response.json();
    return data;

  } catch (error) {
    console.error('Error calling external execution service:', error);
    // Return a structured error to the frontend.
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    return {
      logs: [
        'Error: Could not connect to the Python execution service.',
        'Please ensure the service is running and the URL is correct.',
        `Details: ${errorMessage}`
      ],
      results: {},
    };
  }
}


export async function runPythonCode(input: RunPythonCodeInput): Promise<RunPythonCodeOutput> {
  return runPythonCodeFlow(input);
}

const runPythonCodeFlow = ai.defineFlow(
  {
    name: 'runPythonCodeFlow',
    inputSchema: z.object({ code: z.string() }),
    outputSchema: z.any(),
  },
  async ({ code }) => {
    // This now calls the function that connects to your real execution service.
    const output = await executePythonInSandbox(code);
    return output;
  }
);
