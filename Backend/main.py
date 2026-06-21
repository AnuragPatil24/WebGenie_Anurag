from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from agentic.arch import generate_architecture_plan, generate_code_from_plan
from dotenv import load_dotenv
import os

load_dotenv()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],    
    allow_headers=["*"],
)

@app.post("/plan")
async def plan_endpoint(request: Request):
    data = await request.json()
    prompt = data.get("prompt")
    previous_plan = data.get("previous_plan")
    feedback = data.get("feedback")
    print(f"Received plan request.")
    
    result = await generate_architecture_plan(prompt, previous_plan, feedback)
    return result

@app.post("/code")
async def code_endpoint(request: Request):
    data = await request.json()
    plan_nl = data.get("plan")
    
    if not plan_nl:
        return {"error": "Missing plan"}
        
    print(f"Received code generation request.")
    result = await generate_code_from_plan(plan_nl)
    return result

@app.post("/refine")
async def refine(request: Request):
    data = await request.json()
    plan_nl = data.get("plan")
    refine_prompt = data.get("refine_prompt")
    files_dict = data.get("files_dict")
    
    if not plan_nl or not refine_prompt or not files_dict:
        return {"error": "Missing parameters for refinement"}
        
    print(f"Received user refinement request: {refine_prompt}")
    result = await generate_code_from_plan(plan_nl, refine_prompt=refine_prompt, files_dict=files_dict)
    return result

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=3001)
