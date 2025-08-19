# ML Playground

This is a Next.js web application that serves as a Machine Learning Playground.

## Goal

The application allows users to upload a dataset and use natural language prompts to generate and execute Python code for machine learning tasks. It provides an interactive environment to experiment with different models, view results, and refine analyses.

## Core Features

- **Dataset Upload**: Users can upload CSV datasets.
- **Natural Language Prompts**: Input text prompts like "Compare Random Forest vs SVM for churn classification and show accuracy."
- **AI-Powered Code Generation**: Automatically generates Python code to perform the requested analysis.
- **Interactive Code Editor**: View and modify the generated code.
- **Execution and Results**: Run the code in a simulated environment, view live logs, and see results including accuracy, confusion matrices, and charts.
- **Download Artifacts**: Download the trained model (`.pkl` file) and a results report.

## Getting Started

To get started, run the development server:

```bash
npm run dev
```

Then, open your browser to [http://localhost:9002](http://localhost:9002) to see the application.
