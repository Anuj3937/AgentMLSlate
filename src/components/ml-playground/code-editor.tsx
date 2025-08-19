'use client';

import { Editor, type OnChange } from '@monaco-editor/react';

interface CodeEditorProps {
  value: string;
  onChange: OnChange;
  readOnly?: boolean;
}

export function CodeEditor({ value, onChange, readOnly = false }: CodeEditorProps) {
  return (
    <div className="h-full w-full rounded-md border overflow-hidden">
      <Editor
        height="100%"
        language="python"
        theme="vs-dark"
        value={value}
        onChange={onChange}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 14,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: 'on',
        }}
      />
    </div>
  );
}
