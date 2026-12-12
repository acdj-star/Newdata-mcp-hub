# Newdata MCP Hub V0.1 本地测试报告

测试日期为 2026 年 12 月 12 日。服务仅监听 `127.0.0.1:8001`，测试使用项目内置模拟数据。

## 环境与代码审查

- Windows PowerShell，Python 3.13.12，Node.js 22.24.0，npm 10.9.9。Node.js 便携版安装在 `.venv` 内，压缩包 SHA-256 与官方清单一致。
- Python 环境使用 MCP SDK 1.30.0、Uvicorn 0.35.0 和 Starlette 1.10.0。依赖一致性检查和 Python 源码编译均通过。
- 审查了服务源码、依赖清单、启动文档、容器配置、连接器配置和演示技能。三个连接器 JSON 文件均能解析。容器和外部连接器属于静态审查范围，本机未运行 Docker 或连接外部平台。
- 将 SDK 从 1.12.4 更新到经本地验证的 1.30.0，验证了 Streamable HTTP 和 SDK 默认的回环 Host、Origin 校验。来源见 [Python SDK 安全公告](https://github.com/modelcontextprotocol/python-sdk/security/advisories/GHSA-9h52-p55h-vw2f)。
- 认证中间件拒绝重复的 `Authorization` 请求头，401 响应携带 `WWW-Authenticate: Bearer`。使用 32 字节随机源生成本地测试令牌，保存在 Git 忽略的 `.venv/local-test-token`。

## 协议与负向测试

| 用例 | 实测结果 |
| --- | --- |
| 无令牌访问 `/health` | HTTP 200，返回 `mode: mock` |
| 正确 Bearer 令牌初始化 | HTTP 200，协商 MCP `2025-11-25`，声明工具能力 |
| `notifications/initialized` | HTTP 202 |
| 缺失令牌、错误令牌、错误认证方案、重复认证头 | 均为 HTTP 401 |
| 已认证请求携带非本地 Origin 或 Host | 分别为 HTTP 403、421 |
| 畸形 JSON | HTTP 400，JSON-RPC 错误 `-32700` |
| 未知 JSON-RPC 方法 | HTTP 200，SDK 返回 JSON-RPC 错误 `-32602` |
| 未知工具、无效学生或班级编号、非法学科、缺少必填参数、参数类型错误 | 工具响应均为 `isError: true` |

## MCP Inspector 实测

使用 MCP Inspector 2.17.0 CLI 经 Streamable HTTP 完成连接和协议握手。`tools/list` 返回预期的 8 个工具，以下 `tools/call` 测试全部通过。逐项断言模拟数据标记、请求对象、学科及对应业务字段。来源见 [Inspector CLI 文档](https://github.com/modelcontextprotocol/inspector/blob/main/clients/cli/README.md)。

| 工具 | 参数 | 核验字段 | 结果 |
| --- | --- | --- | --- |
| `get_student_profile` | `demo-001` | 年级 | 通过 |
| `get_student_learning_summary` | `demo-002`、英语 | 作业次数 | 通过 |
| `get_student_homework_results` | `demo-001`、默认数学 | 作业列表 | 通过 |
| `get_student_exam_results` | `demo-001`、默认数学 | 成绩列表 | 通过 |
| `get_student_wrong_questions` | `demo-001`、默认数学 | 错题列表 | 通过 |
| `get_student_knowledge_mastery` | `demo-001`、默认数学 | 知识点掌握列表 | 通过 |
| `get_student_learning_trend` | `demo-001`、默认数学 | 学习趋势列表 | 通过 |
| `get_class_learning_summary` | `demo-class`、默认数学 | 学生人数 | 通过 |

本次验收使用 Windows 上的 Python 3.13。Docker 镜像中的 Python 3.12、外部连接器和 Inspector 图形界面未参与运行验证。
