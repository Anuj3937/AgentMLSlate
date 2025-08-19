'use server';

import { generatePythonCode, type GeneratePythonCodeInput } from '@/ai/flows/generate-python-code';
import { runPythonCode } from '@/ai/flows/run-python-code';
import type { RunPythonCodeInput, RunPythonCodeOutput } from '@/ai/schemas/run-python-code-schemas';

export async function handleGenerateCodeAction(
  input: GeneratePythonCodeInput
): Promise<{ success: boolean; code?: string; error?: string }> {
  try {
    const result = await generatePythonCode(input);
    return { success: true, code: result.code };
  } catch (error) {
    console.error('Error generating Python code:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred during code generation.';
    return { success: false, error: errorMessage };
  }
}

export async function handleRunCodeAction(
  input: RunPythonCodeInput
): Promise<{ success: boolean; data?: RunPythonCodeOutput; error?: string }> {
  try {
    const data = await runPythonCode(input);
    return { success: true, data };
  } catch (error) {
    console.error('Error running Python code:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred during code execution.';
    return { success: false, error: errorMessage };
  }
}
