import os
import asyncio
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain.prompts import PromptTemplate
from langchain.chains import LLMChain

load_dotenv()

async def test():
    llm = ChatGoogleGenerativeAI(
        model='gemini-flash-latest',
        temperature=0.1,
        google_api_key=os.getenv('GEMINI_API_KEY'),
        max_output_tokens=4000
    )
    
    file_codegen_prompt = PromptTemplate(
        input_variables=['plan'],
        template=(
            'You are a senior React developer. Given the following app description and file responsibilities make really aesthetic tailwind pages. '
            'generate the full code for ALL files described. '
            'IMPORTANT: Use ONLY tailwind v4 classnames. Do not use custom CSS unless absolutely necessary. '
            'IMPORTANT: Do NOT use external routing libraries like react-router-dom unless the plan demands it. Use simple state-based navigation. '
            'IMPORTANT: Do NOT invent new props or functions. If a prop or function is needed, ensure it is defined and passed correctly. DO NOT ADD DIRECTORIES LIKE UTILS OR COMPONENTS. Keep all files in the root directory.\n'
            'OUTPUT FORMAT: You MUST output each file wrapped exactly in these delimiters:\n'
            '===FILE:filename.jsx===\n'
            '// code here\n'
            '===END===\n\n'
            'Do NOT output JSON. Just output the files separated by the delimiters.\n'
            'App description:\n{plan}\n'
        )
    )
    chain = LLMChain(llm=llm, prompt=file_codegen_prompt)

    res = await chain.arun(plan='App.jsx containing a Hello World header')
    print('RAW OUTPUT:')
    print(res)

asyncio.run(test())
