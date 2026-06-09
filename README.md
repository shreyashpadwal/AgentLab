# 🤖 AgentLab — Multi-Agent ML Automation Platform

**AgentLab** is a production-grade SaaS platform that automates end-to-end machine learning workflows using a coordinated pipeline of 7 specialized AI agents. Users upload a dataset, define an objective, and AgentLab autonomously plans, analyzes, trains, evaluates, and generates a full ML report.

---

## 🧠 Agent Pipeline

```
Planner → Analyst → [Researcher] → ML Engineer → Code Executor → Reviewer → Report Writer
```

| Agent | Responsibility |
|---|---|
| **Planner** | Parses objective, detects task type (classification/regression), builds execution plan |
| **Analyst** | Performs EDA — missing values, distributions, feature correlations |
| **Researcher** | Extracts domain knowledge from uploaded documents (optional) |
| **ML Engineer** | Selects models and defines training strategy |
| **Code Executor** | Runs real sklearn training, saves model artifacts and metrics |
| **Reviewer** | Validates results, flags issues, requests human approval |
| **Report Writer** | Generates final PDF report from all agent outputs |

---

## 🛠️ Tech Stack

**Backend:** FastAPI, PostgreSQL, SQLAlchemy, Alembic, LangGraph, Groq (LLaMA 3.1), JWT Auth  
**Frontend:** React 18, TypeScript, Tailwind CSS, Shadcn UI, Zustand, React Query  
**ML:** scikit-learn, pandas, numpy  

---

## 📂 Project Structure

```
AgentLab/
├── backend/
│   ├── app/
│   │   ├── agents/        # 7 autonomous agents + LangGraph workflow
│   │   ├── api/           # REST API endpoints
│   │   ├── models/        # SQLAlchemy DB models
│   │   ├── services/      # Business logic
│   │   └── main.py        # FastAPI entry point
│   └── requirements.txt
├── frontend/              # React + TypeScript SaaS UI
└── README.md
```

---

## ⚙️ Local Setup

```bash
# Backend
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install && npm run dev
```

---

🤖 **AgentLab** — *Automate your ML workflow with a team of AI agents.*
