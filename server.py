import logging
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path
from mcp.server.fastmcp import FastMCP
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Route

logging.basicConfig(level=logging.INFO)
mcp = FastMCP('niuta-learning-analytics', stateless_http=True, json_response=True)

def result(kind, student_id=None, subject='数学'):
    if student_id is not None and student_id not in ('demo-001','demo-002'):
        raise ValueError('仅支持模拟学生 demo-001、demo-002')
    if subject not in ('数学','语文','英语'):
        raise ValueError('不支持该学科')
    data = {'profile': {'grade': 5,'class_id':'demo-class'}, 'summary': {'homework_count':5,'accuracy_rate':0.82}, 'homework': {'items':[{'id':'hw-demo-1','score':82}]}, 'exam': {'items':[{'id':'exam-demo-1','score':85}]}, 'wrong': {'items':[{'id':'q-demo-1','knowledge_point':'示例知识点'}]}, 'mastery': {'items':[{'name':'示例知识点','rate':0.65}]}, 'trend': {'items':[{'period':'week-1','rate':0.75},{'period':'week-2','rate':0.82}]}, 'class': {'student_count':2,'accuracy_rate':0.81}}
    return {'data_type':'mock','student_id':student_id,'subject':subject,'data':data[kind],'generated_at':datetime.now(timezone.utc).isoformat()}

@mcp.tool()
def get_student_profile(student_id: str) -> dict:
    """查询模拟学生基本学习信息。"""
    return result('profile',student_id)
@mcp.tool()
def get_student_learning_summary(student_id: str, subject: str='数学') -> dict:
    """查询模拟学生综合学情。"""
    return result('summary',student_id,subject)
@mcp.tool()
def get_student_homework_results(student_id: str, subject: str='数学') -> dict:
    """查询模拟作业成绩。"""
    return result('homework',student_id,subject)
@mcp.tool()
def get_student_exam_results(student_id: str, subject: str='数学') -> dict:
    """查询模拟考试成绩。"""
    return result('exam',student_id,subject)
@mcp.tool()
def get_student_wrong_questions(student_id: str, subject: str='数学') -> dict:
    """查询模拟错题。"""
    return result('wrong',student_id,subject)
@mcp.tool()
def get_student_knowledge_mastery(student_id: str, subject: str='数学') -> dict:
    """查询模拟知识点掌握情况。"""
    return result('mastery',student_id,subject)
@mcp.tool()
def get_student_learning_trend(student_id: str, subject: str='数学') -> dict:
    """查询模拟学习趋势。"""
    return result('trend',student_id,subject)
@mcp.tool()
def get_class_learning_summary(class_id: str, subject: str='数学') -> dict:
    """查询模拟班级学情，仅支持 demo-class。"""
    if class_id != 'demo-class': raise ValueError('未知模拟班级')
    return {**result('class',subject=subject),'class_id':class_id}

async def health(request):
    return JSONResponse({'status': 'ok', 'mode': 'mock'})


ADMIN_FILES = {
    '/admin': 'index.html',
    '/admin/app.css': 'app.css',
    '/admin/app.js': 'app.js',
}


async def admin_page(request):
    return FileResponse(
        Path(__file__).with_name('admin') / ADMIN_FILES[request.url.path],
        headers={
            'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer',
        },
    )


class Auth:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope['type'] == 'http' and scope['path'] != '/health' and scope['path'] not in ADMIN_FILES:
            token = os.environ.get('NIUTA_API_TOKEN', '')
            headers = [value for name, value in scope['headers'] if name == b'authorization']
            if (
                not token
                or len(headers) != 1
                or not secrets.compare_digest(headers[0], b'Bearer ' + token.encode())
            ):
                response = JSONResponse(
                    {'error': 'Unauthorized'},
                    status_code=401,
                    headers={'WWW-Authenticate': 'Bearer'},
                )
                await response(scope, receive, send)
                return
        await self.app(scope, receive, send)


inner = mcp.streamable_http_app()
inner.routes.append(Route('/health', health))
for path in ADMIN_FILES:
    inner.routes.append(Route(path, admin_page))
app = Auth(inner)
