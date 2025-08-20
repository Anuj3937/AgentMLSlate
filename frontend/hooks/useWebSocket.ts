import { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { WebSocketMessage, AgentProgress, LogEntry } from '@/types';
import { apiClient } from '@/utils/api';

interface UseWebSocketReturn {
  isConnected: boolean;
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';
  agentProgress: AgentProgress[];
  logs: LogEntry[];
  lastMessage: WebSocketMessage | null;
  sendMessage: (message: any) => void;
  clearLogs: () => void;
  clearProgress: () => void;
}

export function useWebSocket(sessionId: string | null): UseWebSocketReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const [agentProgress, setAgentProgress] = useState<AgentProgress[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  
  const socketRef = useRef<Socket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
  const maxReconnectAttempts = 5;
  const reconnectAttemptRef = useRef(0);

  const connect = useCallback(() => {
    if (!sessionId || socketRef.current) return;

    setConnectionStatus('connecting');
    
    try {
      const wsUrl = apiClient.getWebSocketURL(sessionId);
      console.log('🔌 Connecting to WebSocket:', wsUrl);
      
      socketRef.current = io(wsUrl, {
        transports: ['websocket', 'polling'],
        timeout: 10000,
        reconnection: true,
        reconnectionAttempts: maxReconnectAttempts,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      });

      socketRef.current.on('connect', () => {
        console.log('✅ WebSocket connected');
        setIsConnected(true);
        setConnectionStatus('connected');
        reconnectAttemptRef.current = 0;
      });

      socketRef.current.on('disconnect', (reason) => {
        console.log('❌ WebSocket disconnected:', reason);
        setIsConnected(false);
        setConnectionStatus('disconnected');
      });

      socketRef.current.on('connect_error', (error) => {
        console.error('❌ WebSocket connection error:', error);
        setConnectionStatus('error');
        
        // Implement exponential backoff
        if (reconnectAttemptRef.current < maxReconnectAttempts) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptRef.current), 30000);
          reconnectAttemptRef.current++;
          
          reconnectTimeoutRef.current = setTimeout(() => {
            if (socketRef.current) {
              socketRef.current.connect();
            }
          }, delay);
        }
      });

      // Handle different message types
      socketRef.current.on('message', (data: string) => {
        try {
          const message: WebSocketMessage = JSON.parse(data);
          setLastMessage(message);
          handleWebSocketMessage(message);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      });

      // Handle raw socket events
      socketRef.current.onAny((eventName, ...args) => {
        console.log('📨 WebSocket event:', eventName, args);
        
        // Handle direct event types
        if (typeof args[0] === 'object') {
          const message = args as WebSocketMessage;
          setLastMessage(message);
          handleWebSocketMessage(message);
        }
      });

    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      setConnectionStatus('error');
    }
  }, [sessionId]);

  const handleWebSocketMessage = useCallback((message: WebSocketMessage) => {
    switch (message.type) {
      case 'connected':
        console.log('🎉 WebSocket session established');
        break;

      case 'progress_update':
        if (message.agent) {
          setAgentProgress(prev => {
            const existingIndex = prev.findIndex(a => a.agent_name === message.agent!.agent_name);
            if (existingIndex >= 0) {
              const updated = [...prev];
              updated[existingIndex] = message.agent!;
              return updated;
            } else {
              return [...prev, message.agent!];
            }
          });
        }
        break;

      case 'log_entry':
        if (message.log) {
          setLogs(prev => {
            const newLogs = [...prev, message.log!];
            // Keep only last 100 logs for performance
            return newLogs.slice(-100);
          });
        }
        break;

      case 'pipeline_started':
        console.log('🚀 Pipeline started:', message.task_id);
        setAgentProgress([]);
        setLogs([]);
        break;

      case 'pipeline_completed':
        console.log('✅ Pipeline completed:', message.task_id);
        break;

      case 'pipeline_failed':
        console.error('❌ Pipeline failed:', message.error);
        break;

      case 'heartbeat':
        // Silent heartbeat handling
        break;

      default:
        console.log('📨 Unknown message type:', message.type);
    }
  }, []);

  const sendMessage = useCallback((message: any) => {
    if (socketRef.current && isConnected) {
      socketRef.current.emit('message', JSON.stringify(message));
    } else {
      console.warn('Cannot send message: WebSocket not connected');
    }
  }, [isConnected]);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const clearProgress = useCallback(() => {
    setAgentProgress([]);
  }, []);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    
    setIsConnected(false);
    setConnectionStatus('disconnected');
  }, []);

  // Effect to manage connection
  useEffect(() => {
    if (sessionId) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [sessionId, connect, disconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    connectionStatus,
    agentProgress,
    logs,
    lastMessage,
    sendMessage,
    clearLogs,
    clearProgress,
  };
}
