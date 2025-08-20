from fastapi import FastAPI, WebSocket, UploadFile, File, HTTPException, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Dict, Any, Optional
import asyncio
import json
import uuid
from pathlib import Path
import os
from datetime import datetime
import aiofiles

# Import our optimized utilities and agents
from utils.session_manager import session_manager
from utils.websocket_manager import connection_manager
from utils.performance_monitor import performance_monitor
from agents.coordinator import ml_coordinator
from google.adk.runners import InMemoryRunner
from google.adk.sessions import InMemorySessionService
from loguru import logger

# Initialize FastAPI app
app = FastAPI(
    title="ML Automation Playground API",
    description="High-performance ML automation with intelligent agents",
    version="2.0.0"
)

# Configure CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/Response Models
class PipelineRequest(BaseModel):
    prompt: str
    mode: str = "prompt_only"
    dataset_path: Optional[str] = None

class TaskStatusResponse(BaseModel):
    task_id: str
    status: str
    progress: float = 0.0
    current_stage: Optional[str] = None
    results: Optional[Dict[str, Any]] = None
    performance_metrics: Optional[Dict[str, Any]] = None

# Initialize Google ADK components
adk_runner = InMemoryRunner(ml_coordinator)
adk_session_service = InMemorySessionService()

# Global task storage with performance optimization
active_tasks: Dict[str, Dict[str, Any]] = {}

@app.on_event("startup")
async def startup_event():
    """Initialize application on startup"""
    logger.info("🚀 Starting ML Automation Playground API")
    
    # Create necessary directories
    directories = ["uploads", "models", "generated", "temp", "logs"]
    for directory in directories:
        Path(directory).mkdir(exist_ok=True)
    
    # Start performance monitoring
    performance_monitor.start_monitoring()
    
    logger.info("✅ ML Automation API ready")

@app.on_event("shutdown") 
async def shutdown_event():
    """Cleanup on shutdown"""
    logger.info("🛑 Shutting down ML Automation API")
    
    # Close any open connections
    try:
        from tools.search_tools import search_engine
        await search_engine.close()
    except:
        pass

@app.get("/api/v1/health")
async def health_check():
    """Health check endpoint with performance metrics"""
    metrics = performance_monitor.get_current_metrics()
    
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "version": "2.0.0",
        "performance": {
            "cpu_percent": metrics.cpu_percent,
            "memory_mb": metrics.memory_used_mb,
            "uptime_seconds": metrics.execution_time
        },
        "features": {
            "google_adk_integration": True,
            "real_time_progress": True,
            "quality_feedback_loops": True,
            "statistical_synthetic_data": True,
            "parallel_model_training": True,
            "hyperparameter_optimization": True,
            "ensemble_creation": True
        }
    }

@app.post("/api/v1/pipeline/start")
async def start_ml_pipeline(request: PipelineRequest):
    """Start ML pipeline with optimized task management"""
    
    try:
        # Generate task ID and create session
        task_id = str(uuid.uuid4())
        user_id = "user_001"  # In production, extract from authentication
        
        # Create session
        session = await session_manager.create_session(user_id)
        await session_manager.update_session(session.session_id, task_id=task_id, status="running")
        
        # Store task info with performance tracking
        active_tasks[task_id] = {
            "task_id": task_id,
            "session_id": session.session_id, 
            "status": "running",
            "progress": 0.0,
            "current_stage": "Initializing",
            "request": request.dict(),
            "created_at": datetime.now().isoformat(),
            "performance_metrics": {}
        }
        
        # Start ML pipeline asynchronously
        asyncio.create_task(execute_ml_pipeline(task_id, session.session_id, request))
        
        logger.info(f"Started ML pipeline: {task_id}")
        performance_monitor.log_metrics("Pipeline Started")
        
        return {
            "task_id": task_id,
            "session_id": session.session_id,
            "status": "started",
            "message": "ML pipeline initiated successfully"
        }
        
    except Exception as e:
        logger.error(f"Failed to start pipeline: {e}")
        raise HTTPException(status_code=500, detail=str(e))

async def execute_ml_pipeline(task_id: str, session_id: str, request: PipelineRequest):
    """Execute the complete ML pipeline using Google ADK"""
    
    try:
        # Update task status
        active_tasks[task_id].update({
            "status": "running",
            "current_stage": "Requirements Analysis"
        })
        
        # Send initial update via WebSocket
        await connection_manager.send_to_session(session_id, {
            "type": "pipeline_started",
            "task_id": task_id,
            "message": "ML pipeline execution started"
        })
        
        # Create ADK session for this task
        adk_session = await adk_session_service.create_session(
            agent_name="coordinator",
            user_id="user_001"
        )
        
        # Prepare the ML request
        ml_request = {
            "user_prompt": request.prompt,
            "mode": request.mode,
            "dataset_path": request.dataset_path,
            "task_id": task_id,
            "session_id": session_id
        }
        
        # Convert to ADK message format
        from google.genai import types
        content = types.Content(
            role='user',
            parts=[types.Part(text=json.dumps(ml_request))]
        )
        
        # Execute the ML pipeline using ADK runner
        final_result = None
        stage_counter = 0
        total_stages = 10  # Approximate number of stages
        
        async for event in adk_runner.run_async(
            user_id="user_001",
            session_id=adk_session.id, 
            new_message=content
        ):
            try:
                # Update progress based on event type
                if hasattr(event, 'agent_name'):
                    stage_counter += 1
                    progress = min(90, (stage_counter / total_stages) * 100)
                    
                    # Update task status
                    active_tasks[task_id].update({
                        "progress": progress,
                        "current_stage": event.agent_name or "Processing"
                    })
                    
                    # Send WebSocket update
                    await connection_manager.send_to_session(session_id, {
                        "type": "progress_update", 
                        "task_id": task_id,
                        "progress": progress,
                        "stage": event.agent_name,
                        "timestamp": datetime.now().isoformat()
                    })
                
                # Check if this is the final response
                if event.is_final_response():
                    if event.content and event.content.parts:
                        final_result = event.content.parts[0].text
                    break
                    
            except Exception as e:
                logger.error(f"Error processing pipeline event: {e}")
        
        # Process final result
        if final_result:
            try:
                result_data = json.loads(final_result) if isinstance(final_result, str) else final_result
            except:
                result_data = {"message": final_result, "status": "completed"}
            
            # Update final task status
            active_tasks[task_id].update({
                "status": "completed",
                "progress": 100.0,
                "current_stage": "Completed",
                "results": result_data,
                "completed_at": datetime.now().isoformat()
            })
            
            # Send completion notification
            await connection_manager.send_to_session(session_id, {
                "type": "pipeline_completed",
                "task_id": task_id,
                "results": result_data,
                "message": "ML pipeline completed successfully!"
            })
            
        else:
            raise Exception("No final result received from ML pipeline")
        
        logger.info(f"ML pipeline completed: {task_id}")
        performance_monitor.log_metrics("Pipeline Completed")
        
    except Exception as e:
        logger.error(f"ML pipeline failed for task {task_id}: {e}")
        
        # Update task with error status
        active_tasks[task_id].update({
            "status": "failed",
            "error": str(e),
            "failed_at": datetime.now().isoformat()
        })
        
        # Send error notification
        await connection_manager.send_to_session(session_id, {
            "type": "pipeline_failed",
            "task_id": task_id,
            "error": str(e),
            "message": "ML pipeline execution failed"
        })

@app.get("/api/v1/pipeline/status/{task_id}", response_model=TaskStatusResponse)
async def get_pipeline_status(task_id: str):
    """Get pipeline status with performance metrics"""
    
    if task_id not in active_tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    
    task_info = active_tasks[task_id]
    
    # Add current performance metrics
    current_metrics = performance_monitor.get_current_metrics()
    task_info["performance_metrics"] = {
        "cpu_percent": current_metrics.cpu_percent,
        "memory_mb": current_metrics.memory_used_mb,
        "execution_time": current_metrics.execution_time
    }
    
    return TaskStatusResponse(**task_info)

@app.post("/api/v1/dataset/upload")
async def upload_dataset(file: UploadFile = File(...)):
    """Upload dataset with optimized file handling"""
    
    try:
        # Validate file
        if file.size > 500 * 1024 * 1024:  # 500MB limit
            raise HTTPException(status_code=413, detail="File too large (max 500MB)")
        
        allowed_extensions = {'.csv', '.json', '.xlsx', '.xls', '.parquet'}
        file_extension = Path(file.filename).suffix.lower()
        
        if file_extension not in allowed_extensions:
            raise HTTPException(
                status_code=400, 
                detail=f"Unsupported file type. Allowed: {', '.join(allowed_extensions)}"
            )
        
        # Generate unique filename
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        safe_filename = f"{timestamp}_{file.filename}"
        file_path = Path("uploads") / safe_filename
        
        # Save file efficiently
        async with aiofiles.open(file_path, 'wb') as f:
            while content := await file.read(8192):  # Read in 8KB chunks
                await f.write(content)
        
        logger.info(f"Dataset uploaded: {safe_filename}")
        
        return {
            "filename": file.filename,
            "saved_as": safe_filename,
            "path": str(file_path),
            "size_mb": file_path.stat().st_size / (1024 * 1024),
            "upload_time": datetime.now().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Dataset upload failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/model/download/{task_id}")
async def download_model(task_id: str):
    """Download trained model"""
    
    if task_id not in active_tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    
    task_info = active_tasks[task_id]
    
    if task_info.get("status") != "completed":
        raise HTTPException(status_code=400, detail="Task not completed")
    
    # Find model file (simplified - in production, would use task results)
    model_files = list(Path("models").glob("*.pkl"))
    
    if not model_files:
        raise HTTPException(status_code=404, detail="No model files found")
    
    # Return the most recent model file
    latest_model = max(model_files, key=lambda p: p.stat().st_mtime)
    
    return FileResponse(
        path=latest_model,
        filename=f"model_{task_id}.pkl",
        media_type="application/octet-stream"
    )

@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    """WebSocket endpoint for real-time updates"""
    
    connection_id = await connection_manager.connect(websocket, session_id)
    
    try:
        # Send welcome message
        await websocket.send_text(json.dumps({
            "type": "connected",
            "session_id": session_id,
            "message": "WebSocket connection established"
        }))
        
        # Keep connection alive and handle incoming messages
        while True:
            try:
                # Wait for messages with timeout
                message = await asyncio.wait_for(websocket.receive_text(), timeout=30.0)
                
                # Echo back for heartbeat
                await websocket.send_text(json.dumps({
                    "type": "heartbeat", 
                    "timestamp": datetime.now().isoformat()
                }))
                
            except asyncio.TimeoutError:
                # Send periodic heartbeat
                await websocket.send_text(json.dumps({
                    "type": "heartbeat",
                    "timestamp": datetime.now().isoformat()
                }))
                
    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected: {connection_id}")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        connection_manager.disconnect(connection_id)

@app.get("/api/v1/tasks")
async def list_tasks():
    """List all active tasks"""
    return {
        "active_tasks": len(active_tasks),
        "tasks": [
            {
                "task_id": task_id,
                "status": info["status"], 
                "progress": info.get("progress", 0),
                "created_at": info.get("created_at")
            }
            for task_id, info in active_tasks.items()
        ]
    }

@app.delete("/api/v1/tasks/{task_id}")
async def cancel_task(task_id: str):
    """Cancel a running task"""
    
    if task_id not in active_tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    
    # Update task status
    active_tasks[task_id].update({
        "status": "cancelled",
        "cancelled_at": datetime.now().isoformat()
    })
    
    return {"message": f"Task {task_id} cancelled successfully"}

if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
        access_log=True
    )
