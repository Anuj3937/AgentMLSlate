import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { MLTask, DatasetInfo, ApiResponse } from '@/types';

class APIClient {
  private client: AxiosInstance;
  private baseURL: string;

  constructor() {
    this.baseURL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
    
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 300000, // 5 minutes timeout for long-running operations
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor for logging and auth
    this.client.interceptors.request.use(
      (config) => {
        console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        console.error('❌ API Request Error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for logging and error handling
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        console.log(`✅ API Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        console.error('❌ API Response Error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }

  // Health check
  async healthCheck() {
    const response = await this.client.get('/api/v1/health');
    return response.data;
  }

  // Start ML pipeline
  async startPipeline(params: {
    prompt: string;
    mode: string;
    dataset_path?: string;
  }): Promise<{ task_id: string; session_id: string; status: string }> {
    const response = await this.client.post('/api/v1/pipeline/start', params);
    return response.data;
  }

  // Get pipeline status
  async getPipelineStatus(taskId: string): Promise<MLTask> {
    const response = await this.client.get(`/api/v1/pipeline/status/${taskId}`);
    return response.data;
  }

  // Upload dataset
  async uploadDataset(file: File): Promise<DatasetInfo> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.client.post('/api/v1/dataset/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          console.log(`📤 Upload Progress: ${percentCompleted}%`);
        }
      },
    });

    return {
      filename: response.data.filename,
      path: response.data.path,
      size_mb: response.data.size_mb,
    };
  }

  // Download model
  async downloadModel(taskId: string): Promise<Blob> {
    const response = await this.client.get(`/api/v1/model/download/${taskId}`, {
      responseType: 'blob',
    });
    return response.data;
  }

  // Cancel task
  async cancelTask(taskId: string): Promise<{ message: string }> {
    const response = await this.client.delete(`/api/v1/tasks/${taskId}`);
    return response.data;
  }

  // List tasks
  async listTasks(): Promise<{ active_tasks: number; tasks: any[] }> {
    const response = await this.client.get('/api/v1/tasks');
    return response.data;
  }

  // Execute code (if implemented)
  async executeCode(code: string, language: string = 'python'): Promise<{
    success: boolean;
    output?: string;
    error?: string;
    execution_time?: number;
  }> {
    try {
      const response = await this.client.post('/api/v1/code/execute', {
        code,
        language,
      });
      return response.data;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Execution failed',
      };
    }
  }

  // Get WebSocket URL
  getWebSocketURL(sessionId: string): string {
    const wsProtocol = this.baseURL.startsWith('https') ? 'wss' : 'ws';
    const wsBaseURL = this.baseURL.replace(/^https?/, wsProtocol);
    return `${wsBaseURL}/ws/${sessionId}`;
  }
}

// Create singleton instance
export const apiClient = new APIClient();

// Export individual methods for easier use
export const {
  healthCheck,
  startPipeline,
  getPipelineStatus,
  uploadDataset,
  downloadModel,
  cancelTask,
  listTasks,
  executeCode,
  getWebSocketURL,
} = apiClient;
