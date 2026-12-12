const byId = (id) => document.getElementById(id);
const toolNames = {
  get_student_profile: '学生档案',
  get_student_learning_summary: '学生学情概览',
  get_student_homework_results: '作业成绩',
  get_student_exam_results: '考试成绩',
  get_student_wrong_questions: '错题记录',
  get_student_knowledge_mastery: '知识点掌握',
  get_student_learning_trend: '学习趋势',
  get_class_learning_summary: '班级学情概览',
};
const fieldNames = {
  grade: '年级', class_id: '班级编号', homework_count: '作业次数',
  accuracy_rate: '正确率', id: '编号', score: '分数',
  knowledge_point: '知识点', name: '名称', rate: '比例',
  period: '周期', student_count: '学生人数',
};
const parameterOptions = {
  student_id: ['学生编号', ['demo-001', 'demo-002']],
  class_id: ['班级编号', ['demo-class']],
  subject: ['学科', ['数学', '语文', '英语']],
};
let connection;
let selected;
let requestId = 0;

async function rpc(session, method, params, notification = false) {
  const headers = {
    Accept: 'application/json, text/event-stream',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.version) headers['MCP-Protocol-Version'] = session.version;
  const body = { jsonrpc: '2.0', method };
  if (!notification) body.id = ++requestId;
  if (params) body.params = params;
  const response = await fetch('/mcp', {
    method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401) throw new Error('测试令牌无效，请重新连接。');
  if (!response.ok) throw new Error(`服务请求失败（HTTP ${response.status}）。`);
  if (notification) return;
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message);
  return payload.result;
}

async function refreshHealth() {
  byId('refresh').disabled = true;
  byId('health').textContent = '检测中';
  try {
    const response = await fetch('/health', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    const healthy = response.ok && (await response.json()).status === 'ok';
    byId('health').textContent = healthy ? '运行中' : '异常';
  } catch {
    byId('health').textContent = '无法连接';
  } finally {
    byId('refresh').disabled = false;
  }
}

function clearConnection(message) {
  connection = undefined;
  selected = undefined;
  byId('count').textContent = '—';
  byId('protocol').textContent = '—';
  byId('connection-status').textContent = message;
  byId('disconnect').hidden = true;
  byId('empty-tools').hidden = false;
  byId('tool-list').replaceChildren();
  byId('call').hidden = true;
  byId('result').hidden = true;
  byId('raw').textContent = '';
  byId('visual').replaceChildren();
  byId('tool-title').textContent = '调用详情';
  byId('tool-description').textContent = '从列表选择工具以查看参数和调用结果。';
  byId('call-status').textContent = '';
}

function selectTool(tool, button) {
  selected = tool;
  for (const item of byId('tool-list').querySelectorAll('button')) {
    item.setAttribute('aria-pressed', String(item === button));
  }
  byId('tool-title').textContent = toolNames[tool.name] ?? tool.name;
  byId('tool-description').textContent = tool.description ?? tool.name;
  byId('call-status').textContent = '';
  byId('result').hidden = true;
  byId('call').hidden = false;
  const parameters = byId('parameters');
  parameters.replaceChildren();
  const schema = tool.inputSchema;
  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    const [label, options] = parameterOptions[name] ?? [name, null];
    const field = document.createElement(options ? 'select' : 'input');
    field.name = name;
    field.required = schema.required?.includes(name) ?? false;
    for (const value of options ?? []) field.add(new Option(value, value));
    if (property.default !== undefined) field.value = property.default;
    const wrapper = document.createElement('label');
    wrapper.append(label, field);
    parameters.append(wrapper);
  }
}

byId('connect').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = byId('token');
  const session = { token: input.value.trim() };
  clearConnection('正在初始化 MCP 连接…');
  input.value = '';
  input.disabled = true;
  byId('connect-button').disabled = true;
  try {
    const initialized = await rpc(session, 'initialize', {
      protocolVersion: '2025-11-25', capabilities: {},
      clientInfo: { name: 'newdata-admin', version: '0.1.0' },
    });
    session.version = initialized.protocolVersion;
    await rpc(session, 'notifications/initialized', undefined, true);
    const tools = [];
    let cursor;
    do {
      const page = await rpc(session, 'tools/list', cursor ? { cursor } : undefined);
      tools.push(...page.tools);
      cursor = page.nextCursor;
    } while (cursor);
    connection = session;
    byId('connection-status').textContent = `已连接 · ${initialized.serverInfo.name}`;
    byId('protocol').textContent = session.version;
    byId('count').textContent = tools.length;
    byId('empty-tools').hidden = tools.length > 0;
    byId('disconnect').hidden = false;
    for (const tool of tools) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = toolNames[tool.name] ?? tool.name;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => selectTool(tool, button));
      item.append(button);
      byId('tool-list').append(item);
    }
    byId('tool-list').querySelector('button')?.click();
  } catch (error) {
    clearConnection(`连接失败。 ${error.message}`);
  } finally {
    input.disabled = false;
    byId('connect-button').disabled = false;
  }
});

function renderResult(payload) {
  byId('raw').textContent = JSON.stringify(payload, null, 2);
  const visual = byId('visual');
  visual.replaceChildren();
  const records = payload.data.items ?? [payload.data];
  for (const record of records) {
    for (const [key, value] of Object.entries(record)) {
      const row = document.createElement('div');
      row.className = 'value-row';
      const label = document.createElement('span');
      label.textContent = fieldNames[key] ?? key;
      const output = document.createElement('output');
      const rate = key === 'rate' || key === 'accuracy_rate';
      output.textContent = rate ? new Intl.NumberFormat('zh-CN', { style: 'percent' }).format(value) : String(value);
      if (rate || key === 'score') {
        const bar = document.createElement('progress');
        bar.max = rate ? 1 : 100;
        bar.value = value;
        bar.setAttribute('aria-label', `${label.textContent} ${output.textContent}`);
        output.append(bar);
      }
      row.append(label, output);
      visual.append(row);
    }
  }
  byId('result').hidden = false;
}

byId('call').addEventListener('submit', async (event) => {
  event.preventDefault();
  const session = connection;
  const tool = selected;
  const argumentValues = Object.fromEntries(new FormData(event.currentTarget));
  const run = byId('run');
  run.disabled = true;
  byId('result').hidden = true;
  byId('call-status').textContent = '正在调用…';
  try {
    const reply = await rpc(session, 'tools/call', { name: tool.name, arguments: argumentValues });
    if (session !== connection || tool !== selected) return;
    if (reply.isError) throw new Error(reply.content[0]?.text ?? '工具返回错误。');
    const content = reply.structuredContent ?? JSON.parse(reply.content[0].text);
    renderResult(content.result ?? content);
    byId('call-status').textContent = '调用成功 · 模拟数据';
  } catch (error) {
    if (session === connection && tool === selected) byId('call-status').textContent = `调用失败。 ${error.message}`;
  } finally {
    run.disabled = false;
  }
});

byId('disconnect').addEventListener('click', () => clearConnection('已断开。请输入本地测试令牌。'));
byId('refresh').addEventListener('click', refreshHealth);
refreshHealth();
