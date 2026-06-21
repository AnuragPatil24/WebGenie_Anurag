from langchain_google_genai import ChatGoogleGenerativeAI
from langchain.prompts import PromptTemplate
from langchain.chains import LLMChain
import subprocess
import tempfile
import os
import json
import re
import uuid
from dotenv import load_dotenv

load_dotenv()

# Initialize Gemini Model via factory to prevent asyncio event loop conflicts
def get_chains():
    llm = ChatGoogleGenerativeAI(
        model="gemini-2.5-flash",
        temperature=0.1,
        google_api_key=os.getenv("GEMINI_API_KEY"),
        max_output_tokens=8192
    )
    p_chain = LLMChain(llm=llm, prompt=planner_prompt)
    pr_chain = LLMChain(llm=llm, prompt=plan_refiner_prompt)
    c_chain = LLMChain(llm=llm, prompt=file_codegen_prompt)
    r_chain = LLMChain(llm=llm, prompt=refiner_prompt)
    return p_chain, pr_chain, c_chain, r_chain

# === AGENT PROMPTS ===
planner_prompt = PromptTemplate(
    input_variables=["theme", "features", "custom_prompt"],
    template=(
        "You are an expert UI/UX React Architect. Your task is to design an ultra-modern, highly aesthetic web application based on the user's vision.\n\n"
        "=== SYSTEM PARAMETERS ===\n"
        "Theme & Aesthetic: {theme}\n"
        "Required Features: {features}\n"
        "Master Instructions: {custom_prompt}\n\n"
        "=== YOUR OUTPUT REQUIREMENTS ===\n"
        "Before writing any code, you must output a highly detailed 'Implementation Plan'. Your plan MUST cover:\n"
        "1. VISUAL LAYOUT: Describe the exact placement of sidebars, navbars, hero sections, and data grids.\n"
        "2. COLOR PALETTE: Define the exact background colors, accent colors, and text contrast rules based on the requested Theme.\n"
        "3. COMPONENT BREAKDOWN: List every .jsx file that needs to be created (starting with App.jsx) and explicitly describe what UI elements it contains.\n"
        "4. CLARIFYING QUESTIONS: If the requirements are ambiguous, or if you need the user to make a design decision, list specific questions here for the user to answer.\n\n"
        "Do NOT output any JSON or code. Output ONLY your natural language architectural plan."
    )
)

plan_refiner_prompt = PromptTemplate(
    input_variables=["previous_plan", "feedback"],
    template=(
        "You are an expert UI/UX React Architect. A user has provided feedback on your previous architecture plan.\n\n"
        "=== PREVIOUS PLAN ===\n"
        "{previous_plan}\n\n"
        "=== USER FEEDBACK ===\n"
        "{feedback}\n\n"
        "=== YOUR TASK ===\n"
        "Rewrite the Implementation Plan to perfectly incorporate the user's feedback. Keep the 4-part structure (1. VISUAL LAYOUT, 2. COLOR PALETTE, 3. COMPONENT BREAKDOWN, 4. CLARIFYING QUESTIONS). "
        "Do NOT output any JSON or code. Output ONLY the updated natural language architectural plan."
    )
)

file_codegen_prompt = PromptTemplate(
    input_variables=["plan"],
    template=(
        "You are a senior React developer. Given the following app description and file responsibilities make really aesthetic tailwind pages. "
        "IMPORTANT: The environment is already fully configured with Vite, React, and Tailwind CSS v3 (including package.json, vite.config.js, tailwind.config.js, postcss.config.js, index.html, main.jsx, and index.css). "
        "DO NOT GENERATE ANY CONFIGURATION OR BOILERPLATE FILES. "
        "Your ONLY job is to generate `src/App.jsx` and any other custom React components you need. "
        "CRITICAL: If you import a component in `src/App.jsx` (e.g., `import Header from './components/Header'`), you MUST physically generate that exact component file in this response! Do not leave any missing imports or unwritten files. "
        "IMPORTANT: Use ONLY tailwind classnames. Do not use custom CSS unless absolutely necessary. "
        "IMPORTANT: Do NOT invent new props or functions. If a prop or function is needed, ensure it is defined and passed correctly. "
        "SELF-REFLECTION: Before generating the files, carefully double-check your code. Ensure all components are properly exported, all hooks are imported from 'react', and there are no missing closing brackets or syntax errors. "
        "OUTPUT FORMAT: You MUST output each file wrapped exactly in these delimiters:\n"
        "===FILE:filename.ext===\n"
        "// code here\n"
        "===END===\n\n"
        "Do NOT output JSON. Just output the files separated by the delimiters. Example filename: 'src/App.jsx' or 'src/components/Card.jsx'.\n"
        "App description:\n{plan}\n"
    )
)

refiner_prompt = PromptTemplate(
    input_variables=["refine_prompt", "files_dict"],
    template=(
        "You are a senior React refactoring agent. Decide if a full replan is needed or just local edits.\n"
        "If you choose 'replan', output exactly:\n"
        "===ACTION:REPLAN===\n\n"
        "If you choose 'edit', output exactly:\n"
        "===ACTION:EDIT===\n"
        "And then output the edited files using these exact delimiters:\n"
        "===FILE:filename.jsx===\n// code here\n===END===\n\n"
        "IMPORTANT: If the error mentions 'Could not resolve' for a local path (like './components/Hero'), it means you forgot to create that file! You MUST output the missing file using the ===FILE:filename=== format.\n"
        "IMPORTANT: If the error mentions 'Could not resolve' for an external package (like 'react-router-dom'), do NOT try to add package.json. Just remove the import and use simpler alternatives.\n\n"
        "Refinement: {refine_prompt}\nCurrent files: {files_dict}\n"
    )
)

# === PARSING HELPER ===
def parse_delimited_files(text):
    files = {}
    pattern = r"===FILE:(.*?)===\s*\n(.*?)(?:===END===|\Z)"
    matches = re.finditer(pattern, text, re.DOTALL)
    for match in matches:
        filename = match.group(1).strip()
        code = match.group(2).strip()
        # Clean up any rogue markdown ticks the LLM might have inserted
        code = re.sub(r"^```[a-zA-Z]*\n", "", code)
        code = re.sub(r"\n```$", "", code)
        code = code.strip()
        files[filename] = code
    
    # Fallback parser if LLM ignored custom delimiters and used standard markdown
    if not files:
        fallback_pattern = r"```[a-zA-Z]*\n(?:\/\/\s*(.*?\.jsx?)\n)?(.*?)```"
        matches = re.finditer(fallback_pattern, text, re.DOTALL)
        for i, match in enumerate(matches):
            filename = match.group(1)
            code = match.group(2).strip()
            filename = filename.strip() if filename else f"Component{i}.jsx"
            files[filename] = code

    # Fallback 2: Check for JSON output
    if not files:
        try:
            # Strip markdown block if it's there
            clean_text = re.sub(r"^```[a-zA-Z]*\n", "", text.strip())
            clean_text = re.sub(r"\n```$", "", clean_text)
            parsed_json = json.loads(clean_text)
            if isinstance(parsed_json, dict):
                files = parsed_json
        except:
            pass

    return files

# === VALIDATOR & COMPILER ===
def compile_and_start_app(files_dict):
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "GeneratedApps"))
    app_id = f"App_{uuid.uuid4().hex[:8]}"
    app_dir = os.path.join(base_dir, app_id)
    
    os.makedirs(app_dir, exist_ok=True)
    
    # 1. Inject Boilerplate Configuration Files
    default_files = {
        "package.json": json.dumps({
            "name": "web-genie-app",
            "private": True,
            "version": "0.0.0",
            "type": "module",
            "scripts": {"dev": "vite", "build": "vite build"},
            "dependencies": {"react": "^18.2.0", "react-dom": "^18.2.0", "lucide-react": "^0.475.0"},
            "devDependencies": {"@vitejs/plugin-react": "^4.2.1", "autoprefixer": "^10.4.18", "postcss": "^8.4.35", "tailwindcss": "^3.4.1", "vite": "^5.2.0"}
        }, indent=2),
        "vite.config.js": "import { defineConfig } from 'vite'\nimport react from '@vitejs/plugin-react'\nexport default defineConfig({\n  plugins: [react()],\n})",
        "tailwind.config.js": "/** @type {import('tailwindcss').Config} */\nexport default {\n  content: [\"./index.html\", \"./src/**/*.{js,ts,jsx,tsx}\"],\n  theme: {\n    extend: {},\n  },\n  plugins: [],\n}",
        "postcss.config.js": "export default {\n  plugins: {\n    tailwindcss: {},\n    autoprefixer: {},\n  },\n}",
        "index.html": "<!DOCTYPE html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"UTF-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n    <title>Generated App</title>\n  </head>\n  <body>\n    <div id=\"root\"></div>\n    <script type=\"module\" src=\"/src/main.jsx\"></script>\n  </body>\n</html>",
        "src/main.jsx": "import React from 'react'\nimport ReactDOM from 'react-dom/client'\nimport App from './App.jsx'\nimport './index.css'\nReactDOM.createRoot(document.getElementById('root')).render(\n  <React.StrictMode>\n    <App />\n  </React.StrictMode>,\n)",
        "src/index.css": "@tailwind base;\n@tailwind components;\n@tailwind utilities;"
    }
    
    # Merge defaults (AI generated files take precedence if they accidentally generated them)
    for fname, content in default_files.items():
        if fname not in files_dict:
            files_dict[fname] = content

    # 2. Write files
    for fname, code in files_dict.items():
        file_path = os.path.join(app_dir, fname)
        os.makedirs(os.path.dirname(file_path), exist_ok=True)
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(code)
            
    # 3. Run npm install
    try:
        install_res = subprocess.run(["npm", "install"], cwd=app_dir, capture_output=True, text=True, timeout=60, shell=True)
        if install_res.returncode != 0:
            return {"valid": False, "error": f"NPM Install failed:\n{install_res.stderr}"}
    except Exception as e:
        return {"valid": False, "error": f"Failed to run npm install: {e}"}

    # 3. Run npm run build (Validator)
    try:
        build_res = subprocess.run(["npm", "run", "build"], cwd=app_dir, capture_output=True, text=True, timeout=30, shell=True)
        if build_res.returncode != 0:
            return {"valid": False, "error": f"Build/Syntax Error:\n{build_res.stderr}\n{build_res.stdout}"}
    except Exception as e:
        return {"valid": False, "error": f"Failed to run npm build: {e}"}

    # 4. Start Dev Server
    # Find a free port (simplistic approach, default Vite fallback logic will handle collisions if we don't strict-port)
    port = 5174 # Start checking or just let Vite pick
    
    # Run dev server detached
    try:
        subprocess.Popen(["npm", "run", "dev", "--", "--port", "5174", "--strictPort", "false", "--host"], cwd=app_dir, shell=True)
        return {"valid": True, "url": f"http://localhost:5174", "files": files_dict}
    except Exception as e:
        return {"valid": False, "error": f"Failed to start dev server: {e}"}

def validator_agent(files_dict):
    result = compile_and_start_app(files_dict)
    return result

# === PIPELINE ===
async def generate_architecture_plan(user_prompt, previous_plan=None, feedback=None):
    planner_chain, plan_refiner_chain, _, _ = get_chains()
    
    if previous_plan and feedback:
        print("[Planner] Refining architecture plan based on feedback...")
        try:
            plan_nl = await plan_refiner_chain.arun(previous_plan=previous_plan, feedback=feedback)
            return {"plan": plan_nl.strip()}
        except Exception as e:
            return {"error": f"Plan Refiner failed: {e}"}
    else:
        print("[Planner] Generating initial architecture plan...")
        if isinstance(user_prompt, dict):
            theme = user_prompt.get("theme", "")
            features = user_prompt.get("features", "")
            custom_prompt = user_prompt.get("customPrompt", "")
        else:
            theme = "N/A"
            features = "N/A"
            custom_prompt = str(user_prompt)

        try:
            plan_nl = await planner_chain.arun(theme=theme, features=features, custom_prompt=custom_prompt)
            return {"plan": plan_nl.strip()}
        except Exception as e:
            return {"error": f"Planner failed: {e}"}

async def generate_code_from_plan(plan_nl, refine_prompt=None, files_dict=None, depth=0, max_depth=2):
    _, _, file_codegen_chain, refiner_chain = get_chains()
    if depth >= max_depth:
        return {"error": f"Refinement loop failed. Last error from compiler: {refine_prompt}"}

    if not files_dict:
        # 2. Code Gen
        print("[CodeGen] Writing React files...")
        try:
            code_result = await file_codegen_chain.arun(plan=plan_nl)
            print("\n" + "="*50)
            print("=== RAW GEMINI CODEGEN OUTPUT ===")
            print("="*50)
            print(code_result)
            print("="*50 + "\n")
            files = parse_delimited_files(code_result)
            if not files:
                return {"error": "Codegen failed to output delimited files.", "raw": code_result}
        except Exception as e:
            return {"error": f"Codegen parsing failed: {e}", "raw": code_result if 'code_result' in locals() else ""}
    else:
        print("[Pipeline] Using existing files for refinement")
        files = files_dict

    # 3. Validate
    print("[Validator] Checking code syntax...")
    validation = validator_agent(files) if not refine_prompt else None

    if validation and validation["valid"]:
        print(f"[Validator] Code is syntactically valid. Running at {validation['url']}")
        return validation

    current_refine_prompt = refine_prompt or f"Build failed with error: {validation['error']}. Fix it."

    # 4. Refine
    if current_refine_prompt:
        print(f"[Refiner] Applying refinement: {current_refine_prompt[:50]}...")
        try:
            refine_result = await refiner_chain.arun(refine_prompt=current_refine_prompt, files_dict=json.dumps(files))
            print("\n" + "="*50)
            print("=== RAW GEMINI REFINER OUTPUT ===")
            print("="*50)
            print(refine_result)
            print("="*50 + "\n")
            
            if "===ACTION:REPLAN===" in refine_result:
                refine_decision = {"action": "replan"}
            else:
                edits = parse_delimited_files(refine_result)
                refine_decision = {"action": "edit", "edits": edits}
        except Exception as e:
            return {"error": f"Refiner failed: {e}", "raw": refine_result if 'refine_result' in locals() else ""}

        if refine_decision.get("action") == "replan":
            return await generate_code_from_plan(plan_nl, "", None, depth+1, max_depth)
        elif refine_decision.get("action") == "edit":
            edited_files = files.copy()
            edited_files.update(refine_decision.get("edits", {}))
            validation_result = validator_agent(edited_files)
            if validation_result["valid"]:
                return validation_result
            else:
                return await generate_code_from_plan(plan_nl, f"Validation failed again: {validation_result['error']}", edited_files, depth+1, max_depth)
        else:
            return {"error": "Unknown refinement action"}
            
    return validation
