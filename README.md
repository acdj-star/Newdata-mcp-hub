# Niuta MCP Hub V0.1 — 模拟联调原型
仅使用虚构数据。禁止接入真实学生数据。尚未实现用户级授权、数据库、限流及工具级审计。

## 本地启动（Python 3.12 或 3.13）
1. `python -m venv .venv`
2. Windows PowerShell: `.\.venv\Scripts\Activate.ps1`；Mac/Linux: `source .venv/bin/activate`
3. `pip install -r requirements.txt`
4. `python -c "import secrets; print(secrets.token_urlsafe(32))"` 生成测试令牌。
5. Windows PowerShell: `$env:NIUTA_API_TOKEN='替换为令牌'`；Mac/Linux: `export NIUTA_API_TOKEN='替换为令牌'`
6. `uvicorn server:app --host 127.0.0.1 --port 8000`
7. 浏览器打开 http://127.0.0.1:8000/health
8. 使用 MCP Inspector（需 Node.js），选择 Streamable HTTP，连接到实际启动端口的 `/mcp`，并设置 `Authorization: Bearer <令牌>` 请求头。连接后列出工具，使用 `student_id=demo-001` 调用 `get_student_learning_summary`。

## 中文管理后台

本地启动后打开 `http://127.0.0.1:8000/admin`，端口以实际启动配置为准。服务概览显示健康状态。输入当前服务的测试令牌并连接后，可查看协商的 MCP 协议版本、发现已注册工具、选择模拟参数并运行调用。结果支持中文字段、分数和比例条形图，以及原始 JSON。

后台直接调用同源 `/mcp`，令牌仅保留在当前页面内存。断开或刷新后需重新输入。后台页面和静态资源可直接加载，工具列表与查询结果仍需通过 Bearer 认证。

## Docker
在项目目录创建 .env 文件，写入 NIUTA_API_TOKEN=生成的令牌。运行 `docker compose up --build -d`。端口仅绑定本机。

## 卓望联调
在授权的测试服务器配置 HTTPS 反向代理，将 /mcp 转发至本机 8000，禁用代理缓冲；不要直接暴露 8000。修改 connectors/edubuddy/mcp.json 中示例域名。token-schema 字段待卓望确认。不得提交真实凭证。公网部署前需安全评审。

## 当前限制
平台级测试令牌仅用于模拟数据。日志仅记录 HTTP 请求。真实数据接入、生产安全控制及卓望验收超出本地测试范围。
