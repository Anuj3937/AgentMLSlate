import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Toaster } from 'react-hot-toast';
import Head from 'next/head';
import WelcomeScreen from '@/components/welcome/WelcomeScreen';
import ChatInterface from '@/components/chat/ChatInterface';
import CodeEditor from '@/components/editor/CodeEditor';
import ResultsDashboard from '@/components/dashboard/ResultsDashboard';
import Header from '@/components/layout/Header';
import Sidebar from '@/components/layout/Sidebar';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useMLPipeline } from '@/hooks/useMLPipeline';
import { ChatMessage, UIState, FileNode } from '@/types';
import { v4 as uuidv4 } from 'uuid';

export default function Home() {
  const [uiState, setUIState] = useState<UIState>({
    activeView: 'welcome',
    sidebarOpen: false,
    darkMode: true,
    currentTask: null,
    isProcessing: false,
    showLogs: false,
    selectedFile: null,
    codeEditorTheme: 'vs-dark'
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [fileTree, setFileTree] = useState<FileNode[]>([]);

  const { 
    currentTask, 
    isLoading, 
    error, 
    createTask, 
    downloadModel, 
    clearError 
  } = useMLPipeline();

  const {
    isConnected,
    agentProgress,
    logs,
    lastMessage,
    clearLogs,
    clearProgress
  } = useWebSocket(currentTask?.session_id || null);

  // Update UI state when task changes
  useEffect(() => {
    setUIState(prev => ({
      ...prev,
      currentTask,
      isProcessing: isLoading || (currentTask?.status === 'running'),
    }));
  }, [currentTask, isLoading]);

  // Handle WebSocket messages
  useEffect(() => {
    if (lastMessage) {
      switch (lastMessage.type) {
        case 'pipeline_completed':
          // Generate file tree from results
          if (lastMessage.results?.artifacts) {
            generateFileTree(lastMessage.results.artifacts);
          }
          
          // Add completion message
          addSystemMessage('🎉 ML pipeline completed successfully! Your model and code are ready.');
          break;
          
        case 'pipeline_failed':
          addSystemMessage(`❌ Pipeline failed: ${lastMessage.error}`);
          break;
          
        case 'progress_update':
          // Progress updates are handled by the WebSocket hook
          break;
      }
    }
  }, [lastMessage]);

  // Auto-switch views based on task status
  useEffect(() => {
    if (currentTask) {
      if (currentTask.status === 'running') {
        setUIState(prev => ({ ...prev, activeView: 'chat' }));
      } else if (currentTask.status === 'completed' && currentTask.results) {
        // Auto-switch to code view when code is generated
        if (currentTask.results.code_generation_result) {
          setUIState(prev => ({ ...prev, activeView: 'code' }));
        }
      }
    }
  }, [currentTask?.status, currentTask?.results]);

  const addSystemMessage = (content: string) => {
    const message: ChatMessage = {
      id: uuidv4(),
      type: 'system',
      content,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, message]);
  };

  const addUserMessage = (content: string, files?: File[]) => {
    const message: ChatMessage = {
      id: uuidv4(),
      type: 'user',
      content,
      timestamp: new Date().toISOString(),
      attachments: files?.map(file => ({
        id: uuidv4(),
        name: file.name,
        size: file.size,
        type: file.type
      }))
    };
    setMessages(prev => [...prev, message]);
  };

  const addAssistantMessage = (content: string, taskId?: string) => {
    const message: ChatMessage = {
      id: uuidv4(),
      type: 'assistant',
      content,
      timestamp: new Date().toISOString(),
      task_id: taskId
    };
    setMessages(prev => [...prev, message]);
  };

  const generateFileTree = (artifacts: any): void => {
    if (!artifacts?.generated_files) return;
    
    const files: FileNode[] = [];
    const generatedFiles = artifacts.generated_files;
    
    // Create main project structure
    files.push({
      name: 'README.md',
      type: 'file',
      path: '/README.md',
      content: generateReadmeContent(),
      language: 'markdown'
    });

    if (generatedFiles.inference_code) {
      files.push({
        name: 'model_inference.py',
        type: 'file',
        path: '/model_inference.py',
        content: generatedFiles.inference_code,
        language: 'python'
      });
    }

    if (generatedFiles.streamlit_app) {
      files.push({
        name: 'streamlit_app.py',
        type: 'file',
        path: '/streamlit_app.py',
        content: generatedFiles.streamlit_app,
        language: 'python'
      });
    }

    if (generatedFiles.requirements) {
      files.push({
        name: 'requirements.txt',
        type: 'file',
        path: '/requirements.txt',
        content: generatedFiles.requirements,
        language: 'plaintext'
      });
    }

    // Add Docker files if available
    if (generatedFiles.docker_file) {
      files.push({
        name: 'Dockerfile',
        type: 'file',
        path: '/Dockerfile',
        content: generatedFiles.docker_file,
        language: 'dockerfile'
      });
    }

    // Create models folder
    files.push({
      name: 'models',
      type: 'folder',
      path: '/models',
      children: [
        {
          name: 'trained_model.pkl',
          type: 'file',
          path: '/models/trained_model.pkl',
          content: '# Binary model file - download to view',
          language: 'plaintext'
        }
      ]
    });

    setFileTree(files);
  };

  const generateReadmeContent = (): string => {
    return `# ML Project - Generated by AI

## Overview
This project was automatically generated using our ML Automation Playground.

## Files
- \`model_inference.py\` - Production model inference code
- \`streamlit_app.py\` - Interactive web application
- \`requirements.txt\` - Python dependencies
- \`models/\` - Trained model files

## Quick Start

1. Install dependencies:
\`\`\`bash
pip install -r requirements.txt
\`\`\`

2. Run the Streamlit app:
\`\`\`bash
streamlit run streamlit_app.py
\`\`\`

3. Use the inference code:
\`\`\`python
from model_inference import MLModelInference

model = MLModelInference("models/trained_model.pkl")
result = model.predict(your_data)
\`\`\`

## Generated on
${new Date().toLocaleString()}
`;
  };

  const handleSendMessage = async (message: string, files?: File[]) => {
    addUserMessage(message, files);
    
    try {
      const task = await createTask({
        user_prompt: message,
        mode: files && files.length > 0 ? 'dataset_provided' : 'prompt_only',
        dataset_files: files
      });
      
      if (task) {
        addAssistantMessage(
          `🚀 Starting ML pipeline for your request. I'll analyze your requirements and build a complete ML solution.\n\nTask ID: ${task.task_id}\n\nYou can watch the progress in real-time as our intelligent agents work together to create your model.`,
          task.task_id
        );
        
        // Switch to chat view
        setUIState(prev => ({ ...prev, activeView: 'chat' }));
      }
    } catch (error) {
      addAssistantMessage(
        `❌ Sorry, I encountered an error starting the ML pipeline: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  };

  const handleFileSelect = (path: string) => {
    setUIState(prev => ({ ...prev, selectedFile: path }));
  };

  const handleCodeChange = (path: string, content: string) => {
    // Update file tree with new content
    setFileTree(prev => updateFileContent(prev, path, content));
  };

  const updateFileContent = (nodes: FileNode[], path: string, content: string): FileNode[] => {
    return nodes.map(node => {
      if (node.path === path && node.type === 'file') {
        return { ...node, content };
      }
      if (node.children) {
        return { ...node, children: updateFileContent(node.children, path, content) };
      }
      return node;
    });
  };

  const handleViewChange = (view: UIState['activeView']) => {
    setUIState(prev => ({ ...prev, activeView: view }));
    
    // Clear error when changing views
    if (error) {
      clearError();
    }
  };

  const toggleSidebar = () => {
    setUIState(prev => ({ ...prev, sidebarOpen: !prev.sidebarOpen }));
  };

  const toggleDarkMode = () => {
    setUIState(prev => ({ 
      ...prev, 
      darkMode: !prev.darkMode,
      codeEditorTheme: prev.darkMode ? 'light' : 'vs-dark'
    }));
  };

  return (
    <>
      <Head>
        <title>ML Automation Playground - AI-Powered Machine Learning</title>
        <meta name="description" content="Create complete ML solutions using natural language with our intelligent agent system" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <div className={`min-h-screen ${uiState.darkMode ? 'dark' : ''}`}>
        <div className="flex h-screen bg-gray-50 dark:bg-dark-900">
          {/* Sidebar */}
          {uiState.sidebarOpen && (
            <Sidebar
              activeView={uiState.activeView}
              setActiveView={handleViewChange}
              currentTask={uiState.currentTask}
              onClose={() => setUIState(prev => ({ ...prev, sidebarOpen: false }))}
            />
          )}

          {/* Main Content */}
          <div className="flex-1 flex flex-col">
            {/* Header */}
            <Header
              onToggleSidebar={toggleSidebar}
              onToggleDarkMode={toggleDarkMode}
              darkMode={uiState.darkMode}
              isConnected={isConnected}
              currentTask={uiState.currentTask}
            />

            {/* Content Area */}
            <div className="flex-1 relative">
              {uiState.activeView === 'welcome' && (
                <motion.div
                  key="welcome"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full"
                >
                  <WelcomeScreen
                    onGetStarted={() => handleViewChange('chat')}
                    onSendMessage={handleSendMessage}
                  />
                </motion.div>
              )}

              {uiState.activeView === 'chat' && (
                <motion.div
                  key="chat"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full"
                >
                  <ChatInterface
                    messages={messages}
                    onSendMessage={handleSendMessage}
                    currentTask={uiState.currentTask}
                    agentProgress={agentProgress}
                    logs={logs}
                    loading={uiState.isProcessing}
                    isConnected={isConnected}
                  />
                </motion.div>
              )}

              {uiState.activeView === 'code' && (
                <motion.div
                  key="code"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full"
                >
                  <CodeEditor
                    fileTree={fileTree}
                    selectedFile={uiState.selectedFile}
                    onFileSelect={handleFileSelect}
                    onCodeChange={handleCodeChange}
                    darkMode={uiState.darkMode}
                  />
                </motion.div>
              )}

              {uiState.activeView === 'results' && uiState.currentTask && (
                <motion.div
                  key="results"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full"
                >
                  <ResultsDashboard
                    task={uiState.currentTask}
                    onDownloadModel={() => downloadModel(uiState.currentTask!.task_id)}
                    onViewCode={() => handleViewChange('code')}
                  />
                </motion.div>
              )}
            </div>
          </div>
        </div>

        {/* Toast Notifications */}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: uiState.darkMode ? '#1f2937' : '#ffffff',
              color: uiState.darkMode ? '#f9fafb' : '#111827',
              border: uiState.darkMode ? '1px solid #374151' : '1px solid #e5e7eb',
            },
          }}
        />
      </div>
    </>
  );
}
